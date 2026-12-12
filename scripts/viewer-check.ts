// node scripts/viewer-check.ts [--software]
import { fileURLToPath } from 'node:url'
import { chromium, expect, type Browser, type Page } from '@playwright/test'
import { createServer } from 'vite'
import { languages, messages } from '../src/i18n.ts'
import { yardOptions } from '../src/model/yard.ts'

async function checkControls(page: Page) {
  // Check the exposed controls with all sheets closed, including translated labels.
  await page.getByRole('button').evaluateAll((buttons) => {
    const boxes = buttons.map((button) => button.getBoundingClientRect())
    const label = (i: number) => buttons[i].getAttribute('aria-label') || buttons[i].textContent
    boxes.forEach((box, i) => {
      if (box.left < 0 || box.top < 0 || box.right > innerWidth || box.bottom > innerHeight)
        throw new Error(`${label(i)} outside ${innerWidth}×${innerHeight}`)
      for (let j = 0; j < i; j++) {
        const other = boxes[j]
        if (
          box.left < other.right &&
          box.right > other.left &&
          box.top < other.bottom &&
          box.bottom > other.top
        )
          throw new Error(`${label(i)} overlaps ${label(j)} at ${innerWidth}×${innerHeight}`)
      }
    })
  })
}

async function checkViewer(page: Page) {
  const { en, uk } = messages
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const state = () =>
    page.evaluate(async () => {
      const path = '/src/state/store.ts'
      const { useStore, effectiveDesign } = await import(path)
      const current = useStore.getState()
      const { view, viewNonce, navigation, sky, comparing } = current
      return { view, viewNonce, navigation, sky, comparing, design: effectiveDesign(current) }
    })
  const position = () =>
    page.evaluate(async () => {
      const path = '/src/scene/mapCamera.ts'
      return (await import(path)).cameraPosition().toArray() as number[]
    })
  await page.waitForFunction(() => window.__sceneReady, null, { timeout: 60_000 })
  await checkControls(page)
  const start = await position()
  // The centre of the timber divider in the saved 1280 x 720 front garden view.
  await page.mouse.move(640, 530)
  await expect(page.locator('.pick-hint')).toContainText(yardOptions.garden.label.en)
  await page.mouse.click(640, 530)
  await button(en.remove).click()
  expect((await state()).design.removed).toEqual(['garden'])
  await button(en.restore).click()
  await page.keyboard.press('Escape')
  await page.mouse.move(640, 530)
  await page.mouse.down()
  await page.mouse.move(720, 510, { steps: 4 })
  await page.mouse.up()
  await expect.poll(position).not.toEqual(start)
  await expect(page.locator('.picked-item')).toHaveCount(0)
  await page.keyboard.press('r')
  await expect.poll(position).toEqual(start)
  for (const navigation of ['walk', 'fly', 'orbit'] as const) {
    await button(en[navigation]).click()
    expect((await state()).navigation).toBe(navigation)
  }
  const before = await state()
  await button(en.returnView + ' (R)').click()
  expect(await state()).toMatchObject({ view: before.view, viewNonce: before.viewNonce + 1 })

  await page.locator('[data-menu="browse"]').click()
  await page.locator('[data-view="path"]').click()
  expect((await state()).view).toBe('path')
  await button(en.light).click()
  await button(en.overcast).click()
  expect((await state()).sky).toBe('overcast')
  await button(en.close).click()

  await button(en.design).click()
  await button(en.remove + ' · ' + yardOptions.garden.label.en).click()
  expect((await state()).design.removed).toEqual(['garden'])
  const framing = await position()
  const compare = page.getByRole('dialog').getByRole('button', { name: en.compare })
  await compare.hover()
  await page.mouse.down()
  expect(await state()).toMatchObject({
    comparing: true,
    design: { removed: [] },
    view: 'path',
    sky: 'overcast',
  })
  expect(await position()).toEqual(framing)
  await page.mouse.up()
  expect(await state()).toMatchObject({ comparing: false, design: { removed: ['garden'] } })
  await button(en.close).click()
  await checkControls(page)

  await page.setViewportSize({ width: 390, height: 844 })
  await checkControls(page)
  await button(languages.uk).tap()
  await expect(button(uk.design)).toBeVisible()
  await checkControls(page)
  await page.setViewportSize({ width: 660, height: 325 })
  await checkControls(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await button(uk.design).tap()
  await button(uk.restore + ' · ' + yardOptions.garden.label.uk).tap()
  expect((await state()).design.removed).toEqual([])
  await button(uk.close).tap()
  await button(languages.en).tap()
  await expect(button(en.design)).toBeVisible()
}

const server = await createServer({
  root: fileURLToPath(new URL('..', import.meta.url)),
  logLevel: 'error',
  server: { host: '127.0.0.1', port: 5198, hmr: false },
})
let browser: Browser | undefined
try {
  await server.listen()
  const origin = server.resolvedUrls?.local[0]
  if (!origin) throw new Error('Vite did not provide a local server URL')
  browser = await chromium.launch({
    args:
      process.platform === 'darwin' && !process.argv.includes('--software')
        ? ['--use-angle=metal', '--enable-gpu']
        : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  })
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
    hasTouch: true,
    reducedMotion: 'reduce',
  })
  const failed = new Promise<never>((_, reject) => {
    page.on('pageerror', reject)
    page.on('crash', () => reject(new Error('Chromium renderer crashed')))
    page.on('console', (message) => {
      if (message.type() === 'error') reject(new Error(message.text()))
    })
  })
  await Promise.race([failed, page.goto(origin).then(() => checkViewer(page))])
  console.log('Viewer checks passed')
} finally {
  await browser?.close()
  await server.close()
}
