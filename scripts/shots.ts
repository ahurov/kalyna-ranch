// npm run shots renders every preset and view to shots/<preset>__<view>.png.
import { mkdir, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { createServer } from 'vite'

const root = fileURLToPath(new URL('..', import.meta.url))
const outDir = `${root}shots`

const readJson = async (path: string) => JSON.parse(await readFile(`${root}${path}`, 'utf8'))
const presets = Object.keys(await readJson('src/model/data/presets.json'))
const views: { id: string }[] = await readJson('src/model/data/views.json')

const server = await createServer({
  root,
  logLevel: 'error',
  server: { host: '127.0.0.1', port: 5199 },
})
await server.listen()
const origin = server.resolvedUrls?.local[0]
if (!origin) throw new Error('Vite did not provide a local server URL')

// Use SwiftShader for consistent headless WebGL rendering without a hardware GPU.
const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
})

const errors: string[] = []
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })

  await mkdir(outDir, { recursive: true })
  for (const preset of presets) {
    for (const view of views) {
      await page.goto(`${origin}?preset=${preset}&view=${view.id}`)
      await page.addStyleTag({ content: '.panel { display: none }' })
      await page.waitForFunction(() => (window.__frames ?? 0) >= 5, null, { timeout: 30_000 })
      const file = `${outDir}/${preset}__${view.id}.png`
      await page.screenshot({ path: file })
      console.log(file.slice(root.length))
    }
  }
} finally {
  await browser.close()
  await server.close()
}

if (errors.length > 0) {
  console.error(`Browser errors\n${[...new Set(errors)].join('\n')}`)
  process.exit(1)
}

declare global {
  interface Window {
    __frames?: number
  }
}
