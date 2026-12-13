// npm run shots -- --view house,court --preset baseline
// npm run shots -- --view path,passage --nav walk --remove garden,pen,rear
// npm run shots -- --match 3803@215.8,3773@126.1 --width 960 --height 540
// npm run shots -- --match october
// npm run shots -- --match pen
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { chromium, type Browser } from '@playwright/test'
import { createServer } from 'vite'
import { messages, type Language } from '../src/i18n.ts'
import type { Vec3, View } from '../src/model/schema.ts'
import { trimFinishes, trimIds } from '../src/model/trim.ts'
import { yardIds, yardOptions } from '../src/model/yard.ts'
import { canonicalRemoved, MODES, NAVIGATIONS, SKIES, validDateTime } from '../src/state/url.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
const outDir = `${root}shots`
const { values } = parseArgs({
  options: {
    preset: { type: 'string' },
    trim: { type: 'string' },
    view: { type: 'string' },
    nav: { type: 'string' },
    remove: { type: 'string', multiple: true },
    time: { type: 'string' },
    mode: { type: 'string' },
    sky: { type: 'string' },
    ui: { type: 'boolean' },
    software: { type: 'boolean' },
    match: { type: 'string', multiple: true },
    width: { type: 'string' },
    height: { type: 'string' },
  },
})

function dimension(name: 'width' | 'height', fallback: number) {
  const raw = values[name]
  if (raw === undefined) return fallback
  const pixels = Number(raw)
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(pixels) || pixels < 1 || pixels > 16384) {
    throw new Error(`Expected --${name} to be an integer from 1 to 16384 pixels.`)
  }
  return pixels
}

const batch = values.match?.length === 1 ? values.match[0] : undefined
const group =
  batch === 'october' || batch === 'pen' || batch === 'house' || batch === 'summer' ? batch : undefined
const width = dimension('width', group === 'house' ? 576 : 1280)
const height = dimension(
  'height',
  group ? Math.round(width * (group === 'pen' ? 3 / 4 : group === 'house' ? 16 / 9 : 9 / 16)) : 720,
)
const time =
  values.time ??
  (group === 'pen'
    ? '2026-11-02T14:44'
    : group === 'october'
      ? '2026-10-13T14:45'
      : group
        ? '2026-11-22T15:40'
        : undefined)

function selected<T extends string>(filter: string | undefined, ids: readonly T[]) {
  if (filter === undefined) return ids
  return filter.split(',').map((value) => {
    const id = ids.find((option) => option === value.trim())
    if (id === undefined) throw new Error(`Unknown selection "${value}". Choose from ${ids.join(', ')}.`)
    return id
  })
}

const navigation = NAVIGATIONS.find((id) => id === (values.nav ?? 'orbit'))
if (!navigation) throw new Error(`Expected --nav to be one of ${NAVIGATIONS.join(', ')}.`)
const [removal, ...extra] = values.remove ?? []
if (extra.length) throw new Error('Specify one --remove list, e.g. --remove garden,pen or --remove all.')
const removed =
  removal === undefined ? [] : canonicalRemoved(removal === 'all' ? yardIds : selected(removal, yardIds))

const readJson = async (path: string) => JSON.parse(await readFile(`${root}${path}`, 'utf8'))
type Frame = { seconds: number; position: Vec3; forward: Vec3; up: Vec3 }
type Clips = Record<string, { frames: Frame[]; fovYDeg: number }>
type Reference = { clip: string; source: string; seconds?: number; camera: View }

function reference(spec: string, clips: Clips): Reference {
  const match = /^(\d+)@(\d+(?:\.\d+)?)$/.exec(spec)
  if (!match || !Number.isFinite(Number(match[2]))) {
    throw new Error(`Invalid match "${spec}". Expected video@seconds, e.g. --match 3773@126.1`)
  }
  const video = `raw/IMG_${match[1]}.MOV`
  const clip = clips[video]
  if (!clip?.frames.length) throw new Error(`No estimated cameras for ${video}`)
  const time = Number(match[2])
  const frames: Frame[] = clip.frames
  const nearest = frames.reduce((a, b) =>
    Math.abs(a.seconds - time) <= Math.abs(b.seconds - time) ? a : b,
  )
  if (Math.abs(time - nearest.seconds) > 1) {
    throw new Error(`No pose within one second of ${spec}. Nearest pose at ${nearest.seconds}s.`)
  }
  const { seconds, position, up, forward } = nearest
  const id = `frame-${match[1]}-${seconds}`
  const target = position.map((n, i) => n + forward[i]) as Vec3
  return {
    clip: match[1],
    source: `${root}capture/${video}`,
    seconds,
    camera: { id, position, up, target, fov: clip.fovYDeg, label: { en: id, uk: id } },
  }
}

// Landmarks with usable poses, following each exterior walk in filming order.
const walks = [
  [3773, [0.1, 10.8, 13.2], 'Gate and bench', 'Ворота й лавка'],
  [3773, [24, 34.9], 'East pickets', 'Східний штахетник'],
  [3773, [45.5, 53.9], 'Old timber shed', 'Старий дерев’яний сарай'],
  [3773, [66.7], 'Mesh at the east corner', 'Сітка на східному розі'],
  [3773, [82.1, 91.8], 'Lane and wicket', 'Вулиця та хвіртка'],
  [3773, [109.1, 117.4, 123.5, 126.1], 'Gate path', 'Доріжка від воріт'],
  [3773, [138.1], 'Veranda', 'Веранда'],
  [3773, [145, 150], 'Well and cellar', 'Криниця та погріб'],
  [3773, [168.9, 176], 'Summer kitchen', 'Літня кухня'],
  [3773, [202], 'Rear gate', 'Хвіртка в сад'],
  [3803, [10.1, 20.6], 'Back passage', 'Прохід у сад'],
  [3803, [32.1, 50.9], 'Behind the house', 'За будинком'],
  [3803, [66, 77.8, 105.2, 121.4, 135.6], 'Vegetable beds', 'Грядки'],
  [3803, [160.7, 174.5, 187.8], 'Orchard edge', 'Край саду'],
  [3803, [206.5, 215.8], 'Field corner', 'На розі поля'],
  [3803, [225.1, 238.8], 'From the orchard', 'Із саду'],
  [3803, [264.8], 'Return to the yard', 'Повернення на подвір’я'],
] as const
const landmarks = new Map<string, Record<Language, string>>(
  walks.flatMap(([clip, times, en, uk]) => times.map((t) => [`${clip}@${t}`, { en, uk }] as const)),
)

const cameras: View[] = await readJson('src/model/data/views.json')
function savedView(id: string) {
  const camera = cameras.find((view) => view.id === id)
  if (!camera) throw new Error(`Missing saved view "${id}" for --match ${group}`)
  return camera
}

const refs = new Map<string, Reference>()
const older = `${root}capture/raw/older-footage-added-dec-13`
if (values.match && values.view !== undefined) throw new Error('Choose either --view or --match.')
if (group === 'october') {
  const source = `${older}/20261013_143753.mp4`
  for (const [id, seconds] of Object.entries({ verge: 442, east: 450, west: 458, entrance: 542 })) {
    refs.set(id, { source, clip: '20261013', seconds, camera: savedView(id) })
  }
} else if (group === 'house' || group === 'summer') {
  const clip = group === 'house' ? '3720' : '3773'
  const source = root + 'capture/raw/IMG_' + clip + '.MOV'
  const shots: Record<string, number> =
    group === 'house'
      ? { veranda: 1, entry: 26, pantry: 44, blue: 75, hall: 100, bedroom: 113, living: 137 }
      : { summer: 183 }
  for (const [id, seconds] of Object.entries(shots)) {
    const view = savedView(id)
    // The portrait walkthrough covers a wider vertical angle than the desktop views.
    const camera = group === 'house' ? { ...view, fov: 87 } : view
    refs.set(id, { source, clip, seconds, camera })
  }
} else if (group === 'pen') {
  function photo(time: string, camera: View) {
    const clip = `20261102_${time}.jpg`
    refs.set(camera.id, { source: `${older}/${clip}`, clip, camera })
  }
  photo('144520', savedView('pen'))
  // Approximate cameras for the wider yard and shed door details.
  photo('144510', {
    id: 'pen-wide',
    label: { en: 'Poultry yard from the fence', uk: 'Пташиний двір від паркану' },
    position: [14.94, 1.49, -13.7],
    target: [16.46, -0.4, -0.7],
    fov: 57.6,
  })
  photo('144412', {
    id: 'pen-door',
    label: { en: 'Shed doors', uk: 'Двері сараю' },
    position: [17.7, 1.49, -4.87],
    target: [17.37, 0.82, -0.7],
    fov: 55.8,
  })
} else if (values.match) {
  const { videos } = await readJson('capture/camera-poses.json')
  const specs = values.match.flatMap((list) =>
    list === 'walks' ? [...landmarks.keys()] : list.split(',').map((spec) => spec.trim()),
  )
  for (const spec of specs) {
    const ref = reference(spec, videos)
    // Nearby timestamps can resolve to the same pose and output file.
    refs.set(ref.camera.id, ref)
  }
}
const presets = selected(
  values.preset ?? (refs.size ? 'baseline' : undefined),
  Object.keys(await readJson('src/model/data/presets.json')),
)
const views = refs.size
  ? [...refs.keys()]
  : selected(
      values.view,
      cameras.map(({ id }) => id),
    )
const trims = selected(values.trim ?? 'blue', trimIds)
const skies = selected(values.sky ?? (group && group !== 'october' ? 'overcast' : 'sunny'), SKIES)
const modes = selected(values.mode ?? 'realistic', MODES)
function* selections() {
  for (const preset of presets)
    for (const view of views)
      for (const trim of trims)
        for (const sky of skies) for (const mode of modes) yield { preset, view, trim, sky, mode }
}

if (time !== undefined && !validDateTime(time)) {
  throw new Error('Expected a local date and time, e.g. --time 2026-10-24T15:06')
}

const server = await createServer({
  root,
  logLevel: 'error',
  server: { host: '127.0.0.1', port: 5199, hmr: false },
  // Only inject camera data, keeping reference paths out of the browser.
  plugins: refs.size
    ? [
        {
          name: 'matched-view',
          enforce: 'pre',
          load(id) {
            if (id.endsWith('/src/model/data/views.json')) {
              return JSON.stringify(Array.from(refs.values(), (ref) => ref.camera))
            }
          },
        },
      ]
    : [],
})
await server.listen()
const reviewDir = `${root}capture/review`
const pairs: { file: string; clip: string; seconds?: number; label: Record<Language, string> }[] = []
const errors = new Set<string>()
let browser: Browser | undefined
try {
  const origin = server.resolvedUrls?.local[0]
  if (!origin) throw new Error('Vite did not provide a local server URL')

  // Metal can render the canopy and shadow maps much faster on a local Mac.
  browser = await chromium.launch({
    args:
      process.platform === 'darwin' && !values.software
        ? ['--use-angle=metal', '--enable-gpu']
        : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  })

  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
  const failed = new Promise<Error>((resolve) => {
    function fail(message: string) {
      errors.add(message)
      resolve(new Error(message))
    }
    page.on('pageerror', (error) => fail(error.message))
    page.on('crash', () => fail('Chromium renderer crashed'))
    page.on('console', (message) => {
      if (message.type() === 'error') fail(message.text())
    })
  })

  await mkdir(outDir, { recursive: true })
  if (refs.size) await mkdir(reviewDir, { recursive: true })
  let loaded = false
  // Mount the scene once per run. Switching through the same store as the
  // controls avoids regenerating every mesh and texture for every camera.
  for (const selection of selections()) {
    const { preset, view, mode, trim, sky } = selection
    const query = new URLSearchParams(selection)
    if (navigation !== 'orbit') query.set('nav', navigation)
    if (removed.length) query.set('remove', removed.join(','))
    if (time) query.set('t', time)
    if (!loaded) {
      await page.goto(`${origin}?${query}`)
      if (!values.ui) await page.addStyleTag({ content: '.panel { display: none !important }' })
      loaded = true
    } else {
      // The removal set stays fixed. Aerial views can switch Walk back to Orbit.
      await page.evaluate(
        async (state) => {
          const storePath = '/src/state/store.ts'
          const { useStore } = await import(storePath)
          window.__sceneReady = false
          useStore.setState({ ...state, viewNonce: useStore.getState().viewNonce + 1 })
        },
        { ...selection, navigation },
      )
    }
    const ready = await Promise.race([
      page.waitForFunction(() => window.__sceneReady, null, { timeout: 60_000 }),
      failed,
    ])
    if (ready instanceof Error) throw ready
    if (errors.size) throw new Error('Rendering failed at ' + query)
    const tags = [
      preset,
      group === 'pen' ? 'photo' : group,
      view,
      trim !== 'blue' && trim,
      mode !== 'realistic' && mode,
      sky !== 'sunny' && sky,
      navigation !== 'orbit' && navigation,
      removed.length && `remove-${removed.join('-')}`,
      time?.replace(':', '-'),
      values.ui && 'ui',
    ]
    const stem = tags.filter(Boolean).join('__')
    const file = `${outDir}/${stem}.png`
    await page.screenshot({ path: file, animations: 'disabled' })
    console.log(file.slice(root.length))
    const ref = refs.get(view)
    if (ref) {
      const name = stem + '.jpg'
      const pair = `${reviewDir}/${name}`
      execFileSync('ffmpeg', [
        '-loglevel',
        'error',
        '-y',
        ...(ref.seconds === undefined ? [] : ['-ss', String(ref.seconds)]),
        // The October phone video retained its portrait rotation after the first 2.4 s.
        ...(group === 'october' ? ['-noautorotate', '-display_rotation:v:0', '0'] : []),
        '-i',
        ref.source,
        '-i',
        file,
        '-filter_complex',
        // Match vertical FOV. Centre crop or pad for other aspect ratios.
        `[0:v]scale=-1:${height},format=yuvj444p,setsar=1,crop=min(iw\\,${width}):ih,pad=${width}:ih:(ow-iw)/2:0[ref];[ref][1:v]hstack`,
        '-frames:v',
        '1',
        '-q:v',
        '2',
        pair,
      ])
      const landmark = group ? ref.camera.label : landmarks.get(`${ref.clip}@${ref.seconds}`)
      const caption = (lang: Language) =>
        [
          landmark?.[lang],
          preset !== 'baseline' && preset.toUpperCase(),
          trim !== 'blue' && trimFinishes[trim].label[lang],
          mode !== 'realistic' && messages[lang][mode],
          skies.length > 1 && messages[lang][sky],
          navigation !== 'orbit' && messages[lang][navigation],
          removed.length &&
            `${messages[lang].removed} — ${removed.map((id) => yardOptions[id].label[lang]).join(', ')}`,
        ]
          .filter(Boolean)
          .join(' · ')
      pairs.push({
        file: name,
        clip: ref.clip,
        seconds: ref.seconds,
        label: { en: caption('en'), uk: caption('uk') },
      })
      console.log(pair.slice(root.length))
    }
  }
  if (pairs.length) {
    const template = await readFile(`${root}scripts/review.html`, 'utf8')
    const html = template.replace('/*PAIR_LIST*/', () =>
      JSON.stringify(pairs).replaceAll('<', '\\u003c'),
    )
    const gallery = group ? `comparison-${group}.html` : 'comparison.html'
    await writeFile(`${reviewDir}/${gallery}`, html)
    console.log(`capture/review/${gallery}`)
  }
} finally {
  await browser?.close()
  await server.close()
  if (errors.size) {
    console.error(`Browser errors\n${Array.from(errors).join('\n')}`)
    process.exitCode = 1
  }
}

declare global {
  interface Window {
    __sceneReady?: boolean
  }
}
