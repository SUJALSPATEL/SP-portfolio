import { expect, test, type Page } from '@playwright/test'

/** The opening shot has pulled out to the whole city. */
const arrive = (page: Page) => expect(page.locator('.zoom-level__value')).toHaveText('1.0×', { timeout: 9000 })

test.beforeEach(({ page }) => page.route('https://api.github.com/**', (route) => route.fulfill({ json: {} })))

test('phone layout fits and a tap starts a trip', async ({ page }) => {
  await page.goto('/#work')
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
  await arrive(page)
  await page.locator('#marker-lumen-ex').tap()
  await expect(page.getByRole('dialog', { name: 'Lumen-ex' })).toBeVisible({ timeout: 9000 })
  await page.getByRole('button', { name: 'Back to map' }).tap()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('a finger scrolls past the map on the page, and moves it on the full screen', async ({ page }) => {
  await page.goto('/work')
  await arrive(page)
  const client = await page.context().newCDPSession(page)
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: { x: number; y: number; id: number }[]) =>
    client.send('Input.dispatchTouchEvent', { type, touchPoints })
  const swipe = async (dy: number) => {
    await touch('touchStart', [{ x: 200, y: 450, id: 1 }])
    // A hard flick: the tap on the way out, after it, must not be taken for stopping a fling.
    for (let i = 1; i <= 6; i++) await touch('touchMove', [{ x: 200, y: 450 + (dy * i) / 6, id: 1 }])
    await touch('touchEnd', [])
    await page.waitForTimeout(500)
  }
  const sheet = () =>
    page.locator('.map-sheet').evaluate((element) => {
      const { x, y, width } = element.getBoundingClientRect()
      const stage = document.querySelector('.map-stage')!.getBoundingClientRect()
      return { x: x - stage.x, y: y - stage.y, width }
    })
  const scrolled = () => page.evaluate(() => scrollY)

  // The opening shot is still creeping when it first reads 1.0×.
  let last = 0
  await expect.poll(async () => last === (last = (await sheet()).width)).toBe(true)
  const [still, top] = [await sheet(), await scrolled()]
  await swipe(-180)
  expect(await scrolled()).toBeGreaterThan(top + 80)
  expect((await sheet()).width).toBeCloseTo(still.width, 0)

  await page.getByRole('button', { name: 'Explore map' }).tap()
  await page.waitForTimeout(800)
  const held = await scrolled()
  // Two fingers zoom,
  const before = await sheet()
  const fingers = (gap: number) => [
    { x: 200 - gap, y: 400, id: 1 },
    { x: 200 + gap, y: 400, id: 2 },
  ]
  await touch('touchStart', fingers(30))
  for (const gap of [45, 60, 80, 100]) await touch('touchMove', fingers(gap))
  await touch('touchEnd', [])
  const zoomed = await sheet()
  expect(zoomed.width).toBeGreaterThan(before.width * 2)
  // one pans, and the page stays where it is.
  await swipe(-180)
  expect((await sheet()).y).toBeLessThan(zoomed.y - 100)
  expect(await scrolled()).toBe(held)

  await page.getByRole('button', { name: 'Exit map' }).tap()
  await expect(page.locator('[data-full]')).toHaveCount(0)
  expect(await scrolled()).toBe(held)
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

test('the resume is one tap away on the first screen', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('Open to AI Engineer / Inference Engineering roles')).toBeInViewport()
  const resume = page.locator('#about').getByRole('link', { name: 'View Resume' })
  await expect(resume).toBeInViewport({ ratio: 1 })
  await expect(resume).toHaveAttribute('target', '_blank')
  await expect(resume).toHaveAttribute('rel', /noopener/)
  await expect(resume).toHaveAttribute('href', /^https:\/\/docs\.google\.com\/document\//)
})
