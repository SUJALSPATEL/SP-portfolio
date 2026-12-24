import { expect, test, type Page } from '@playwright/test'

/** The opening shot has pulled out to the whole city. */
const arrive = (page: Page) => expect(page.locator('.zoom-level__value')).toHaveText('1.0×', { timeout: 9000 })

test.beforeEach(({ page }) => page.route('https://api.github.com/**', (route) => route.fulfill({ json: {} })))

test('phone layout fits and a tap starts a trip', async ({ page }) => {
  await page.goto('/#work')
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
  await arrive(page)
  await page.getByRole('button', { name: 'Lumen-ex, Long Beach' }).tap()
  await expect(page.getByRole('dialog', { name: 'Lumen-ex' })).toBeVisible({ timeout: 9000 })
  await page.getByRole('button', { name: 'Back to map' }).tap()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('two fingers zoom the map', async ({ page }) => {
  await page.goto('/#work')
  await arrive(page)
  const client = await page.context().newCDPSession(page)
  const box = (await page.locator('.map-stage').boundingBox())!
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  const fingers = (gap: number) => [
    { x: x - gap, y, id: 1 },
    { x: x + gap, y, id: 2 },
  ]
  const scale = () =>
    page.locator('.map-sheet').evaluate((sheet) => sheet.getBoundingClientRect().width)
  const before = await scale()
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: fingers(30) })
  for (const gap of [45, 60, 80, 100]) {
    await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: fingers(gap) })
  }
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  expect(await scale()).toBeGreaterThan(before * 2)
})

test('nothing sits under the route line on a phone held sideways', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 })
  await page.goto('/')
  const covered = (selector: string) =>
    page.evaluate((target) => {
      const line = document.querySelector('.wayfinder')!.getBoundingClientRect()
      return [...document.querySelectorAll(target)].filter((element) => {
        const box = element.getBoundingClientRect()
        return box.right > line.left && box.bottom > line.top && box.top < line.bottom
      }).length
    }, selector)

  expect(await covered('.landing__copy > *')).toBe(0)
  await page.goto('/#contact')
  await expect(page.getByRole('link', { name: /LinkedIn/ })).toBeInViewport({ ratio: 1 })
  expect(await covered('.contact-links a')).toBe(0)
  await page.goto('/#currently')
  await expect(page.getByRole('heading', { name: 'Currently' })).toBeInViewport()
  expect(await covered('.cooking a, .pulls a')).toBe(0)
  await page.goto('/#work')
  await expect.poll(() => covered('.marker, .map-controls button')).toBe(0)
  // Playwright only taps what is not covered, so this also checks the controls.
  await arrive(page)
  await page.locator('#marker-skimroom').tap({ trial: true })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
})
