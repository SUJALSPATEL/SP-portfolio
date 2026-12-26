import { expect, test, type Page } from '@playwright/test'
import network from '../../src/map/data/network.json' with { type: 'json' }

const phase = (page: Page) => page.locator('.work__frame').getAttribute('data-phase')
const map = (page: Page) => page.locator('.map-stage')

/** The full-screen map, with nothing open on it. */
async function explore(page: Page) {
  await openWork(page)
  await page.getByRole('button', { name: 'Explore map' }).click()
  await expect(page).toHaveURL(/\/work\/map$/)
  await page.waitForTimeout(700)
}

async function openWork(page: Page) {
  await page.getByRole('button', { name: 'Explore my work' }).click()
  await expect(page.locator('nav [aria-current]')).toHaveText('Work')
  // The opening shot pulls out to the overview.
  await expect(page.locator('.zoom-level__value')).toHaveText('1.0×', { timeout: 9000 })
}

/** Pixels of a canvas, read from a copy so the original is left as it is. */
const pixels = (page: Page, selector: string) =>
  page.locator(selector).evaluate((canvas: HTMLCanvasElement) => {
    const result = { count: 0, x: 0, y: 0 }
    if (!canvas.width) return result
    const copy = new OffscreenCanvas(canvas.width, canvas.height).getContext('2d', { willReadFrequently: true })!
    copy.drawImage(canvas, 0, 0)
    const { data } = copy.getImageData(0, 0, canvas.width, canvas.height)
    for (let i = 3; i < data.length; i += 4) {
      if (data[i]! < 60) continue
      const at = (i - 3) / 4
      result.count++
      result.x += at % canvas.width
      result.y += Math.floor(at / canvas.width)
    }
    return { count: result.count, x: result.x / result.count, y: result.y / result.count }
  })

/** GitHub's side of the conversation, so tests do not depend on it. */
const answer = {
  items: [
    {
      number: 41,
      title: 'feat(api): something brand new',
      html_url: 'https://github.com/someone/project/pull/41',
      repository_url: 'https://api.github.com/repos/someone/project',
      state: 'open',
      created_at: '2026-12-20T10:00:00Z',
      pull_request: { merged_at: null },
    },
  ],
}

test.beforeEach(async ({ page }) => {
  await page.route('https://api.github.com/**', (route) => route.fulfill({ json: answer }))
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
  await page.locator('.orb').click()
  await expect(html).toHaveAttribute('data-theme', 'light')
  await page.reload()
  await expect(html).toHaveAttribute('data-theme', 'light')
})

test('selecting a project switches to it and opens its card', async ({ page }) => {
  await openWork(page)
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await page.locator('#marker-skimroom').click()
  await expect.poll(() => phase(page), { intervals: [20] }).toBe('crossing')
  // High above the city, out of focus, with the route running out below.
  const outOfFocus = () =>
    page.locator('.map-focus').evaluateAll((layers) => Math.max(...layers.map((el) => Number((el as HTMLElement).style.opacity))))
  await expect.poll(outOfFocus, { intervals: [20] }).toBeGreaterThan(0.9)
  expect((await pixels(page, '.route')).count).toBeGreaterThan(100)

  const card = page.getByRole('dialog', { name: 'Skimroom' })
  await expect(card).toBeVisible({ timeout: 9000 })
  await expect(card).toBeFocused()
  await expect.poll(outOfFocus).toBe(0)
  await expect(card.getByRole('link', { name: 'View on GitHub' })).toHaveAttribute(
    'href',
    'https://github.com/SUJALSPATEL/Skimroom',
  )
})

test('closing keeps the position and the next trip starts there', async ({ page }) => {
  await explore(page)
  await page.locator('.work__panel').getByRole('button', { name: 'Shade' }).click()
  await page.getByRole('button', { name: 'Skip' }).click()
  await expect(page.getByRole('dialog', { name: 'Shade' })).toBeVisible({ timeout: 1500 })
  await page.getByRole('button', { name: 'Back to map' }).click()

  await expect(page.getByRole('dialog')).toHaveCount(0)
  const shade = page.getByRole('button', { name: 'Shade (you are here)' })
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

test('on the page the wheel scrolls past the map; exploring, it zooms the map', async ({ page }) => {
  await openWork(page)
  const width = () => page.locator('.map-sheet').evaluate((sheet) => sheet.getBoundingClientRect().width)
  const box = (await map(page).boundingBox())!
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.6)
  const before = await width()
  const start = await page.evaluate(() => scrollY)
  await page.mouse.wheel(0, 300)
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(start + 100)
  expect(await width()).toBe(before)

  await page.getByRole('navigation').getByRole('link', { name: 'Work' }).click()
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(start)
  await page.getByRole('button', { name: 'Explore map' }).click()
  await expect(page.getByRole('button', { name: 'Exit map' })).toBeVisible()
  await page.waitForTimeout(700)
  const full = (await map(page).boundingBox())!
  expect([full.x, full.y, full.width, full.height]).toEqual([0, 0, 1280, 720])

  // The spot under the pointer stays under it.
  await page.mouse.move(800, 300)
  const under = () => page.locator('.map-sheet').evaluate((sheet) => {
    const { x, y, width } = sheet.getBoundingClientRect()
    return [(800 - x) / width, (300 - y) / width]
  })
  const spot = await under()
  await page.mouse.wheel(0, -400)
  await expect(page.locator('.zoom-level__value')).not.toHaveText('1.0×')
  await page.waitForTimeout(600)
  const after = await under()
  expect(Math.hypot(after[0]! - spot[0]!, after[1]! - spot[1]!)).toBeLessThan(0.001)
  expect(await page.evaluate(() => scrollY)).toBe(start)

  // Dragging pans.
  await page.mouse.down()
  await page.mouse.move(700, 260, { steps: 5 })
  await page.mouse.up()
  expect(Math.abs((await under())[0]! - after[0]!)).toBeGreaterThan(0.005)

  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/\/work$/)
  await expect(page.getByRole('button', { name: 'Explore map' })).toBeFocused()
  await expect(page.locator('[data-full]')).toHaveCount(0)
  expect(await page.evaluate(() => scrollY)).toBe(start)
  expect(await width()).toBeCloseTo(before, 0)
})

test('a project has its own address, which opens it at once and follows Back and Forward', async ({ page }) => {
  await page.goto('/work/openbooklm')
  await expect(page.getByRole('dialog', { name: 'OpenbookLM' })).toBeVisible({ timeout: 1500 })
  await page.reload()
  await expect(page.getByRole('dialog', { name: 'OpenbookLM' })).toBeVisible({ timeout: 1500 })
  await page.getByRole('button', { name: 'Back to map' }).click()
  await expect(page).toHaveURL(/\/work$/)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('[data-full]')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Work', exact: true })).toBeInViewport()

  await page.locator('#pick-claribb').click()
  await expect(page).toHaveURL(/\/work\/claribb$/)
  await expect(page.getByRole('dialog', { name: 'Claribb' })).toBeVisible({ timeout: 6000 })
  await page.goBack()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('[data-full]')).toHaveCount(0)
  await page.goForward()
  await expect(page.getByRole('dialog', { name: 'Claribb' })).toBeVisible({ timeout: 6000 })
  await expect(page).toHaveTitle(/^Claribb/)
})

test('Next and Previous travel on from project to project, in the order of the list', async ({ page }) => {
  await page.goto('/work/skimroom')
  const order = ['Skimroom', 'OpenbookLM', 'Lumen-ex', 'Claribb', 'Sarvam-AI', 'Shade', 'Shell-Java']
  await expect(page.locator('.index-row > button')).toHaveText(order)
  const player = () => page.locator('.map-stage .player').first().evaluate((element) => {
    const sheet = document.querySelector('.map-sheet')!.getBoundingClientRect()
    const { x, y } = element.getBoundingClientRect()
    return [(x - sheet.x) / sheet.width, (y - sheet.y) / sheet.width].map((n) => n.toFixed(3)).join()
  })
  const start = await player()
  await page.getByRole('button', { name: /^Next project/ }).click()
  await expect(page).toHaveURL(/openbooklm$/)
  await expect(page.getByRole('dialog', { name: 'OpenbookLM' })).toBeVisible({ timeout: 4000 })
  await expect.poll(player).not.toBe(start)
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('dialog', { name: 'Lumen-ex' })).toBeVisible({ timeout: 4000 })
  await page.keyboard.press('ArrowLeft')
  await expect(page.getByRole('dialog', { name: 'OpenbookLM' })).toBeVisible({ timeout: 4000 })
  await page.getByRole('button', { name: /^Previous project/ }).click()
  await expect(page.getByRole('dialog', { name: 'Skimroom' })).toBeVisible({ timeout: 4000 })
  await expect.poll(player).toBe(start)
  await expect(page.getByRole('button', { name: /^Previous project/ })).toBeDisabled()
})

test('markers, sheet and close-up stay aligned through zooming and panning', async ({ page }) => {
  await explore(page)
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

test('a card shows the project at work, and its install command can be copied', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/work/skimroom')
  const card = page.getByRole('dialog', { name: 'Skimroom' })
  const picture = card.getByRole('img', { name: /local dashboard/ })
  await expect.poll(() => picture.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(1280)
  await expect(card.getByRole('link', { name: 'npm package' })).toHaveAttribute('href', 'https://www.npmjs.com/package/skimroom')
  await card.getByRole('button', { name: 'Copy: npm install -g skimroom@alpha' }).click()
  await expect(card.getByText('Copied to the clipboard')).toBeAttached()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('npm install -g skimroom@alpha')
})

test('the arrival pin stays visible beside the open card', async ({ page }) => {
  await openWork(page)
  await page.locator('#pick-claribb').click()
  const card = page.getByRole('dialog', { name: 'Claribb' })
  await expect(card).toBeVisible({ timeout: 9000 })
  await expect(page.locator('#marker-claribb')).not.toHaveAttribute('data-outside')
  const pin = (await page.locator('#marker-claribb').boundingBox())!
  expect(pin.x + pin.width).toBeLessThan((await card.boundingBox())!.x)
})

test('a click on the sky sets off a star by night and a bird by day', async ({ page }) => {
  const painted = () => pixels(page, '.sky-touch')

  await page.mouse.click(640, 120)
  // A shooting star: off to the right, and gently down.
  await expect.poll(async () => (await painted()).x, { intervals: [50] }).toBeGreaterThan(720)
  const star = await painted()
  expect(star.y).toBeGreaterThan(135)
  expect(star.x - 640).toBeGreaterThan(star.y - 120)
  await expect.poll(async () => (await painted()).count).toBe(0)

  await page.locator('.orb').click()
  await page.waitForTimeout(300)
  expect((await painted()).count).toBe(0)
  await page.mouse.click(640, 300)
  await expect.poll(async () => (await painted()).x, { intervals: [50] }).toBeGreaterThan(700)
  const bird = await painted()
  expect(bird.count).toBeGreaterThan(60)
  expect(bird.y).toBeLessThan(300)
})

test('only the moon itself switches the theme, not the glow around it', async ({ page }) => {
  const moon = (await page.locator('.orb').boundingBox())!
  await page.mouse.click(moon.x - 60, moon.y + moon.height / 2)
  await expect.poll(async () => (await pixels(page, '.sky-touch')).count, { intervals: [50] }).toBeGreaterThan(20)
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
})

test.describe('zoomed out', () => {
  test.use({ deviceScaleFactor: 0.75 })

  test('birds leave nothing behind at the edge of the sky', async ({ page }) => {
    await page.locator('.orb').click()
    await page.waitForTimeout(300)
    await page.mouse.click(1120, 300)
    await expect.poll(async () => (await pixels(page, '.sky-touch')).count, { intervals: [50] }).toBeGreaterThan(20)
    await expect.poll(async () => (await pixels(page, '.sky-touch')).count, { timeout: 8000 }).toBe(0)
  })
})

test('Currently lists the projects in progress and live pull requests', async ({ page }) => {
  await page.getByRole('navigation').getByRole('link', { name: 'Currently' }).click()
  const section = page.locator('#currently')
  await expect(section.getByRole('heading', { name: 'Currently' })).toBeInViewport()
  for (const name of ['agent-orchestrator', 'Skimroom', 'Shade']) {
    await expect(section.locator(`a[href="https://github.com/SUJALSPATEL/${name}"]`)).toHaveCount(1)
  }
  await expect(section.getByRole('link', { name: /Something brand new/ })).toHaveAttribute(
    'href',
    'https://github.com/someone/project/pull/41',
  )
})

test('Currently falls back to the snapshot when GitHub cannot be reached', async ({ page }) => {
  await page.route('https://api.github.com/**', (route) => route.fulfill({ json: { message: 'rate limited' } }))
  await page.getByRole('navigation').getByRole('link', { name: 'Currently' }).click()
  await expect(page.locator('.pulls[data-state="merged"] li')).not.toHaveCount(0)
  await expect(page.locator('.pulls[data-state="open"] li')).not.toHaveCount(0)
})

test('contact links point at the configured profiles', async ({ page }) => {
  await page.getByRole('navigation').getByRole('link', { name: 'Contact' }).click()
  await expect(page.getByRole('heading', { name: 'Get in touch' })).toBeInViewport()
  await expect(page.locator('#contact').getByRole('link', { name: /GitHub/ })).toHaveAttribute('href', 'https://github.com/SUJALSPATEL')
  await expect(page.getByRole('link', { name: /LinkedIn/ })).toHaveAttribute('href', 'https://www.linkedin.com/in/thatsmesp')
  await expect(page.getByRole('link', { name: /Gmail/ })).toHaveAttribute('href', /^mailto:/)
})

test('reduced motion skips the camera move but still arrives', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#work')
  await page.locator('#pick-lumen-ex').click()
  await expect(page.getByRole('dialog', { name: 'Lumen-ex' })).toBeVisible({ timeout: 2500 })
})

/** Where the page is, measured in screens. */
const screens = (page: Page) => page.evaluate(() => scrollY / innerHeight)

test('the wheel glides from section to section and settles on them', async ({ page }) => {
  await expect(page.locator('html')).toHaveClass(/lenis/)
  // Over the middle, so the map passes under the pointer on the way.
  await page.mouse.move(640, 360)
  // One notch moves the page a little, and nothing pulls it back.
  await page.mouse.wheel(0, 90)
  await expect.poll(() => screens(page)).toBe(0.125)
  for (let i = 0; i < 4; i++) {
    await page.mouse.wheel(0, 110)
    await page.waitForTimeout(60)
  }
  // Heading for the map, it comes to rest exactly on it.
  await expect.poll(() => screens(page)).toBe(1)
  await expect(page.locator('nav [aria-current]')).toHaveText('Work')
})

test('keys glide too, and a click on the route line stops exactly at its section', async ({ page }) => {
  await expect(page.locator('html')).toHaveClass(/lenis/)
  await page.keyboard.press('PageDown')
  await expect.poll(() => screens(page)).toBe(1)
  await page.getByRole('navigation').getByRole('link', { name: 'Contact' }).click()
  await expect.poll(() => page.evaluate(() => Math.abs(document.getElementById('contact')!.getBoundingClientRect().top))).toBeLessThan(1)
  await page.keyboard.press('Home')
  await expect.poll(() => screens(page)).toBe(0)
})
