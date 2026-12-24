import { expect, test, type Page } from '@playwright/test'
import network from '../../src/map/data/network.json' with { type: 'json' }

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

test('selecting a project switches to it and opens its card', async ({ page }) => {
  await openWork(page)
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await page.getByRole('button', { name: 'Skimroom, Pasadena' }).click()
  await expect.poll(() => phase(page)).toBe('crossing')
  // High above the city, out of focus, with the route running out below.
  expect(await page.locator('.map-layers').evaluate((el) => el.style.filter)).toContain('blur')
  const before = await page.locator('.route__line').evaluate((el) => parseFloat(el.style.strokeDasharray))
  await page.waitForTimeout(500)
  const after = await page.locator('.route__line').evaluate((el) => parseFloat(el.style.strokeDasharray))
  expect(after).toBeLessThan(before)

  const card = page.getByRole('dialog', { name: 'Skimroom' })
  await expect(card).toBeVisible({ timeout: 9000 })
  await expect(card).toBeFocused()
  await expect.poll(() => page.locator('.map-layers').evaluate((el) => el.style.filter)).toBe('')
  await expect(card.getByRole('link', { name: 'View on GitHub' })).toHaveAttribute(
    'href',
    'https://github.com/SUJALSPATEL/Skimroom',
  )
})

test('closing keeps the position and the next trip starts there', async ({ page }) => {
  await openWork(page)
  await page.getByRole('button', { name: 'Shade', exact: true }).click()
  await page.getByRole('button', { name: 'Skip ahead' }).click()
  await expect(page.getByRole('dialog', { name: 'Shade' })).toBeVisible({ timeout: 1500 })
  await page.getByRole('button', { name: 'Back to map' }).click()

  await expect(page.getByRole('dialog')).toHaveCount(0)
  const shade = page.getByRole('button', { name: 'Shade, Downtown (you are here)' })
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

test('markers, sheet and close-up stay aligned through zooming and panning', async ({ page }) => {
  await openWork(page)
  await expect(page.locator('.map-sheet[data-ready]')).toHaveCount(1)
  await map(page).focus()
  await page.keyboard.press('+')
  await page.keyboard.press('+')
  await page.keyboard.press('ArrowRight')
  await page.waitForTimeout(1200)
  const { drift, detail } = await page.evaluate((START) => {
    // The visitor starts in Culver City, at START on the 4000 unit wide sheet.
    const sheet = document.querySelector('.map-sheet')!.getBoundingClientRect()
    const unit = sheet.width / 4000
    const player = document.querySelector('.player')!.getBoundingClientRect()
    const close = document.querySelector('.map-detail')!.getBoundingClientRect()
    const frame = document.querySelector('.map-stage')!.getBoundingClientRect()
    return {
      drift: Math.hypot(sheet.x + START[0] * unit - player.x, sheet.y + START[1] * unit - player.y),
      detail: Math.hypot(close.x - frame.x, close.y - frame.y) + Math.abs(close.width - frame.width),
    }
  }, network.places.start)
  expect(drift).toBeLessThan(1)
  expect(detail).toBeLessThan(1)
  await page.keyboard.press('0')
  await expect(page.locator('.zoom-level__value')).toHaveText('1.0×')
})

test('the arrival pin stays visible beside the open card', async ({ page }) => {
  await openWork(page)
  await page.getByRole('button', { name: 'Claribb', exact: true }).click()
  const card = page.getByRole('dialog', { name: 'Claribb' })
  await expect(card).toBeVisible({ timeout: 9000 })
  await expect(page.locator('#marker-claribb')).not.toHaveAttribute('data-outside')
  const pin = (await page.locator('#marker-claribb').boundingBox())!
  expect(pin.x + pin.width).toBeLessThan((await card.boundingBox())!.x)
})

test('contact links point at the configured profiles', async ({ page }) => {
  await page.getByRole('navigation').getByRole('link', { name: 'Contact' }).click()
  await expect(page.getByRole('heading', { name: 'Get in touch' })).toBeInViewport()
  await expect(page.getByRole('link', { name: /GitHub/ })).toHaveAttribute('href', 'https://github.com/SUJALSPATEL')
  await expect(page.getByRole('link', { name: /LinkedIn/ })).toHaveAttribute('href', 'https://www.linkedin.com/in/thatsmesp')
  await expect(page.getByRole('link', { name: /Gmail/ })).toHaveAttribute('href', /^mailto:/)
})

test('reduced motion skips the camera move but still arrives', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#work')
  await page.getByRole('button', { name: 'Lumen-ex, Long Beach' }).click()
  await expect(page.getByRole('dialog', { name: 'Lumen-ex' })).toBeVisible({ timeout: 2500 })
})
