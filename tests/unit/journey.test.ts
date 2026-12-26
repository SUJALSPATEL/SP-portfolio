import { describe, expect, it } from 'vitest'
import type { View } from '@/map/camera'
import { blend, planTrip, tripZooms } from '@/map/trip'

const SHEET = { width: 4000, height: 3000 }

/** Trips on a phone, a laptop and a large monitor, short and right across town. */
const cases = [
  { screen: [390, 844], minZoom: 0.36, from: [1500, 1300], to: [1610, 1350] },
  { screen: [1330, 868], minZoom: 0.36, from: [1500, 1300], to: [2300, 900] },
  { screen: [1330, 868], minZoom: 0.36, from: [700, 600], to: [2900, 2500] },
  { screen: [2450, 1330], minZoom: 0.62, from: [1500, 1300], to: [2900, 2500] },
] as const

function trip({ screen: [width, height], minZoom, from, to }: (typeof cases)[number]) {
  const distance = Math.hypot(to[0] - from[0], to[1] - from[1]) * 1.25
  const zooms = tripZooms(distance, minZoom, width)
  const inside = ({ x, y, k }: View): View => ({
    k,
    x: Math.min(SHEET.width - width / 2 / k, Math.max(width / 2 / k, x)),
    y: Math.min(SHEET.height - height / 2 / k, Math.max(height / 2 / k, y)),
  })
  const at = ([x, y]: readonly [number, number], k: number) => inside({ x, y, k })
  const views = {
    start: inside({ x: 2000, y: 1500, k: Math.max(minZoom, width / SHEET.width, height / SHEET.height) }),
    above: at(from, zooms.high),
    over: at(to, zooms.high),
    rest: at([to[0] + 200, to[1]], zooms.rest),
  }
  return { views, zooms, plan: planTrip(views, distance), width, height }
}

/** Speed of the picture on screen at `time`, in pixels per millisecond. */
function speed(view: (time: number) => View, time: number, width: number) {
  const a = view(time - 1)
  const b = view(time + 1)
  const zoom = (Math.abs(Math.log(b.k / a.k)) * width) / 2
  return (Math.hypot(b.x - a.x, b.y - a.y) * a.k + zoom) / 2
}

describe('a trip', () => {
  it('starts where the camera is and ends beside the destination', () => {
    for (const c of cases) {
      const { views, plan } = trip(c)
      expect(plan.view(0)).toEqual(views.start)
      for (const axis of ['x', 'y', 'k'] as const) {
        expect(plan.view(plan.duration)[axis]).toBeCloseTo(views.rest[axis], 6)
      }
    }
  })

  it('never stops, and never changes speed abruptly, on the way', () => {
    for (const c of cases) {
      const { plan, width } = trip(c)
      const speeds: number[] = []
      for (let time = 10; time < plan.duration - 10; time += 10) speeds.push(speed(plan.view, time, width))
      const top = Math.max(...speeds)
      speeds.forEach((now, i) => {
        // Over 10 ms the speed may change by a few percent of the fastest, not jump.
        if (i) expect(Math.abs(now - speeds[i - 1]!)).toBeLessThan(top * 0.12)
      })
      // From the climb to the landing the city keeps moving.
      const middle = speeds.slice(Math.ceil(plan.crossing[0] / 10), Math.floor((plan.duration - 300) / 10))
      expect(Math.min(...middle)).toBeGreaterThan(top * 0.04)
    }
  })

  it('keeps the sheet covering the screen without clamping', () => {
    for (const c of cases) {
      const { plan, width, height } = trip(c)
      for (let time = 0; time <= plan.duration; time += 20) {
        const { x, y, k } = plan.view(time)
        expect(x - width / 2 / k).toBeGreaterThan(-0.001)
        expect(y - height / 2 / k).toBeGreaterThan(-0.001)
        expect(x + width / 2 / k).toBeLessThan(SHEET.width + 0.001)
        expect(y + height / 2 / k).toBeLessThan(SHEET.height + 0.001)
      }
    }
  })

  it('is out of focus while crossing, and sharp at both ends', () => {
    for (const c of cases) {
      const { plan } = trip(c)
      expect(plan.blur(0)).toBe(0)
      expect(plan.blur((plan.crossing[0] + plan.crossing[1]) / 2)).toBeGreaterThan(1.5)
      expect(plan.blur(plan.duration)).toBe(0)
      // The card opens over a map that is coming back into focus.
      expect(plan.blur(plan.arrival)).toBeLessThan(1)
      expect(plan.drawn(plan.crossing[1])).toBe(1)
      expect(plan.travelled(plan.duration)).toBe(1)
    }
  })

  it('takes little over a second, and the card does not wait for the end', () => {
    for (const c of cases) {
      const { duration, arrival } = trip(c).plan
      expect(duration).toBeGreaterThan(1000)
      expect(duration).toBeLessThan(1500)
      expect(arrival).toBeLessThan(1000)
    }
  })
})

describe('blending two views', () => {
  it('zooms at an even rate', () => {
    const half = blend({ x: 0, y: 0, k: 0.5 }, { x: 100, y: 40, k: 2 }, 0.5)
    expect(half.k).toBeCloseTo(1)
    expect(half.x).toBeGreaterThan(50)
  })
})
