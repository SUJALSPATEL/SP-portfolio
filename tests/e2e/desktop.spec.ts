import { expect, test, type Page } from '@playwright/test'

const phase = (page: Page) => page.locator('.work__frame').getAttribute('data-phase')
const map = (page: Page) => page.locator('.map-stage')

async function openWork(page: Page) {
  await page.getByRole('button', { name: 'Explore my work' }).click()
  await expect(page.locator('nav [aria-current]')).toHaveText('Work')
  // The opening shot pulls out to the overview.
  await expect(page.locator('.zoom-level__value')).toHaveText('1.0×')
}

test.beforeEach(async ({ page }) => {
  const problems: string[] = []
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) problems.push(message.text())
  })
  page.on('pageerror', (error) => problems.push(error.message))
  await page.goto('/')
  ;(page as Page & { problems?: string[] }).problems = problems
})

test.afterEach(async ({ page }) => {
  expect((page as Page & { problems?: string[] }).problems).toEqual([])
})

test('the moon switches the theme and the choice survives a reload', async ({ page }) => {
  const html = page.locator('html')
  await expect(html).toHaveAttribute('data-theme', 'dark')
  await page.getByRole('button', { name: 'Bring the day' }).click()
  await expect(html).toHaveAttribute('data-theme', 'light')
  await page.reload()
  await expect(html).toHaveAttribute('data-theme', 'light')
})

test('selecting a project drives there and opens its card', async ({ page }) => {
  await openWork(page)
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await page.getByRole('button', { name: 'Skimroom, The Narrows' }).click()
  await expect.poll(() => phase(page)).toBe('driving')
  const before = await page.locator('.route__line').evaluate((el) => parseFloat(el.style.strokeDasharray))
  await page.waitForTimeout(700)
  const after = await page.locator('.route__line').evaluate((el) => parseFloat(el.style.strokeDasharray))
  expect(after).toBeLessThan(before)

  const card = page.getByRole('dialog', { name: 'Skimroom' })
  await expect(card).toBeVisible({ timeout: 9000 })
  await expect(card).toBeFocused()
  await expect(card.getByRole('link', { name: 'View on GitHub' })).toHaveAttribute(
    'href',
    'https://github.com/SUJALSPATEL/Skimroom',
  )
})

test('closing keeps the position and the next trip starts there', async ({ page }) => {
  await openWork(page)
  await page.getByRole('button', { name: 'Shade', exact: true }).click()
  await page.getByRole('button', { name: 'Skip the drive' }).click()
  // Skipping plotting continues into the drive, which can be skipped as well.
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'Shade' })).toBeVisible({ timeout: 9000 })
  await page.getByRole('button', { name: 'Back to map' }).click()

  await expect(page.getByRole('dialog')).toHaveCount(0)
  const shade = page.getByRole('button', { name: 'Shade, Papermill (you are here)' })
  await expect(shade).toBeFocused()

  await expect(page.locator('.zoom-level__value')).toHaveText('1.0×')
  const near = await page.evaluate(() => {
    const at = (selector: string) => new DOMMatrix(getComputedStyle(document.querySelector(selector)!).transform)
    const player = at('.player')
    const marker = at('#marker-shade')
    return Math.hypot(player.e - marker.e, player.f - marker.f)
  })
  expect(near).toBeLessThan(1)
})

test('the wheel zooms the map without scrolling, and scrolls outside it', async ({ page }) => {
  await openWork(page)
  await expect
    .poll(() => page.evaluate(() => Math.abs(document.getElementById('work')!.getBoundingClientRect().top)))
    .toBeLessThan(2)
  const start = await page.evaluate(() => scrollY)
  const box = (await map(page).boundingBox())!
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5)
  await page.mouse.wheel(0, -400)
  await expect(page.locator('.zoom-level__value')).not.toHaveText('1.0×')
  expect(await page.evaluate(() => scrollY)).toBe(start)

  await page.mouse.move(box.x + box.width + 40, box.y + 60)
  await page.mouse.wheel(0, 500)
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(start + 100)
})

test('markers stay on their streets through zooming and panning', async ({ page }) => {
  await openWork(page)
  await map(page).focus()
  await page.keyboard.press('+')
  await page.keyboard.press('+')
  await page.keyboard.press('ArrowRight')
  await page.waitForTimeout(900)
  const drift = await page.evaluate(() => {
    // The player starts exactly on the Midtown roundabout, drawn at 1600,1080.
    const art = document.querySelector<SVGGElement>('.map-detail > g')!
    const point = new DOMPoint(1600, 1080).matrixTransform(art.getScreenCTM()!)
    const player = document.querySelector('.player')!.getBoundingClientRect()
    return Math.hypot(point.x - player.x, point.y - player.y)
  })
  expect(drift).toBeLessThan(1)
  await page.keyboard.press('0')
  await expect(page.locator('.zoom-level__value')).toHaveText('1.0×')
})

test('a theme chosen elsewhere is on the map when it comes into view', async ({ page }) => {
  await page.getByRole('button', { name: 'Bring the day' }).click()
  await openWork(page)
  // Settled means the live artwork is showing over exactly one bitmap.
  await expect(page.locator('.map-detail:not([data-stale])')).toHaveCount(1)
  await expect
    .poll(() =>
      page.locator('.map-bitmap').evaluateAll(
        (all) => all.filter((canvas) => (canvas as HTMLCanvasElement).width > 0).length,
      ),
    )
    .toBe(1)
})

test('contact links point at the configured profiles', async ({ page }) => {
  await page.getByRole('navigation').getByRole('link', { name: 'Contact' }).click()
  await expect(page.getByRole('heading', { name: 'Get in touch' })).toBeInViewport()
  await expect(page.getByRole('link', { name: /GitHub/ })).toHaveAttribute('href', 'https://github.com/SUJALSPATEL')
  await expect(page.getByRole('link', { name: /LinkedIn/ })).toHaveAttribute('href', 'https://www.linkedin.com/in/thatsmesp')
  await expect(page.getByRole('link', { name: /Gmail/ })).toHaveAttribute('href', /^mailto:/)
})

test('reduced motion skips the drive but still arrives', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#work')
  await page.getByRole('button', { name: 'Lumen-ex, Cipher Point' }).click()
  await expect(page.getByRole('dialog', { name: 'Lumen-ex' })).toBeVisible({ timeout: 2500 })
})
