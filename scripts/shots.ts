// npm run shots -- --view house,court --preset baseline
import { mkdir, readFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import { trimIds } from '../src/model/trim.ts'
import { MODES, validDateTime } from '../src/state/url.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
const outDir = `${root}shots`
const { values } = parseArgs({
  options: {
    preset: { type: 'string' },
    trim: { type: 'string' },
    view: { type: 'string' },
    time: { type: 'string' },
    mode: { type: 'string' },
    ui: { type: 'boolean' },
    software: { type: 'boolean' },
    match: { type: 'string' },
  },
})

function selected(filter: string | undefined, ids: readonly string[]) {
  const requested = filter?.split(',') ?? ids
  for (const id of requested) {
    if (!ids.includes(id)) throw new Error(`Unknown selection "${id}". Choose from ${ids.join(', ')}.`)
  }
  return requested
}

const readJson = async (path: string) => JSON.parse(await readFile(`${root}${path}`, 'utf8'))
type Frame = { seconds: number; position: number[]; forward: number[]; up: number[] }

async function reference(spec: string) {
  const match = /^(\d+)@(\d+(?:\.\d+)?)$/.exec(spec)
  if (!match) throw new Error('Expected a video number and seconds, e.g. --match 3773@126.1')
  const video = `raw/IMG_${match[1]}.MOV`
  const catalog = await readJson('capture/camera-poses.json')
  const clip = catalog.videos[video]
  if (!clip?.frames.length) throw new Error(`No estimated cameras for ${video}`)
  const time = Number(match[2])
  const frames: Frame[] = clip.frames
  const nearest = frames.reduce((a, b) =>
    Math.abs(a.seconds - time) <= Math.abs(b.seconds - time) ? a : b,
  )
  if (Math.abs(time - nearest.seconds) > 1) {
    throw new Error(`No pose within one second of ${time}. Nearest pose at ${nearest.seconds}s.`)
  }
  const { seconds, position, up, forward } = nearest
  const id = `frame-${match[1]}-${seconds}`
  const target = position.map((n, i) => n + forward[i])
  return {
    video: `${root}capture/${video}`,
    seconds,
    camera: { id, position, up, target, fov: clip.fovYDeg, label: { en: id, uk: id } },
  }
}

if (values.match && values.view) throw new Error('Choose either a saved view or a video frame.')
const ref = values.match ? await reference(values.match) : null
const presets = selected(
  values.preset ?? (ref ? 'baseline' : undefined),
  Object.keys(await readJson('src/model/data/presets.json')),
)
const cameras: { id: string }[] = await readJson('src/model/data/views.json')
const views = ref
  ? [ref.camera.id]
  : selected(
      values.view,
      cameras.map(({ id }) => id),
    )
const trims = selected(values.trim ?? 'blue', trimIds)
const modes = selected(values.mode ?? 'realistic', MODES)
if (values.time !== undefined && !validDateTime(values.time)) {
  throw new Error('Expected a local date and time, e.g. --time 2026-10-24T15:06')
}

const server = await createServer({
  root,
  logLevel: 'error',
  server: { host: '127.0.0.1', port: 5199, hmr: false },
  // Only this local server sees the matched pose. The app never needs the capture folder.
  plugins: ref
    ? [
        {
          name: 'matched-view',
          enforce: 'pre',
          load(id) {
            if (id.endsWith('/src/model/data/views.json')) return JSON.stringify([ref.camera])
          },
        },
      ]
    : [],
})
await server.listen()
const origin = server.resolvedUrls?.local[0]
if (!origin) throw new Error('Vite did not provide a local server URL')

// Metal can render the canopy and shadow maps much faster on a local Mac.
const browser = await chromium.launch({
  args:
    process.platform === 'darwin' && !values.software
      ? ['--use-angle=metal', '--enable-gpu']
      : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
})

const errors = new Set<string>()
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  page.on('pageerror', (error) => errors.add(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.add(message.text())
  })

  await mkdir(outDir, { recursive: true })
  for (const preset of presets)
    for (const view of views)
      for (const trim of trims)
        for (const mode of modes) {
          const query = new URLSearchParams({ preset, view, mode, trim })
          if (values.time) query.set('t', values.time)
          await page.goto(`${origin}?${query}`)
          if (!values.ui) await page.addStyleTag({ content: '.panel { display: none !important }' })
          await page.waitForFunction(() => window.__sceneReady, null, { timeout: 60_000 })
          const tags = [
            preset,
            view,
            trim !== 'blue' && trim,
            mode !== 'realistic' && mode,
            values.time?.replace(':', '-'),
            values.ui && 'ui',
          ]
          const file = `${outDir}/${tags.filter(Boolean).join('__')}.png`
          await page.screenshot({ path: file, animations: 'disabled' })
          console.log(file.slice(root.length))
          if (ref) {
            const dir = `${root}capture/review`
            await mkdir(dir, { recursive: true })
            const pair = `${dir}/${tags.filter(Boolean).join('__')}.jpg`
            execFileSync('ffmpeg', [
              '-loglevel',
              'error',
              '-y',
              '-ss',
              String(ref.seconds),
              '-i',
              ref.video,
              '-i',
              file,
              '-filter_complex',
              '[0:v]scale=1280:720[ref];[ref][1:v]hstack',
              '-frames:v',
              '1',
              '-q:v',
              '2',
              pair,
            ])
            console.log(pair.slice(root.length))
          }
        }
} finally {
  await browser.close()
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
