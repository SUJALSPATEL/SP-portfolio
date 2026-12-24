import { describe, expect, it } from 'vitest'
import { planSwitch, snap } from '@/map/journey'

describe('switching places', () => {
  // Short hop and full crossing, on a phone, a laptop and a large monitor.
  const trips = [
    [120, 390, 0.36],
    [900, 1330, 0.36],
    [2400, 1330, 0.36],
    [2400, 2450, 0.62],
  ] as const

  it('rises, crosses and comes down again without passing the zoom limits', () => {
    for (const [distance, width, minZoom] of trips) {
      const { dive, lift, cross, drop } = planSwitch(distance, minZoom, width)
      const up = [dive, ...lift].map(({ k }) => k)
      const down = [cross, ...drop].map(({ k }) => k)
      expect(up).toEqual([...up].sort((a, b) => b - a))
      expect(down).toEqual([...down].sort((a, b) => a - b))
      expect(cross.k).toBeCloseTo(lift.at(-1)!.k)
      expect(cross.k).toBeGreaterThan(minZoom)
      expect(Math.max(...up, ...down)).toBeLessThan(3.4)
    }
  })

  it('is out of focus on top and ends sharp', () => {
    const { lift, cross, drop } = planSwitch(900, 0.36, 1330)
    expect(lift[0]!.blur).toBeLessThan(cross.blur)
    expect(drop.at(-1)!.blur).toBe(0)
  })

  it('keeps every trip between three and a half and five seconds', () => {
    for (const [distance, width, minZoom] of trips) {
      const { dive, lift, cross, drop } = planSwitch(distance, minZoom, width)
      const total = [dive, ...lift, cross, ...drop].reduce((sum, { duration }) => sum + duration, 0)
      expect(total).toBeGreaterThan(3500)
      expect(total).toBeLessThan(5000)
    }
  })

  it('snaps early and then drifts', () => {
    expect(snap(0)).toBe(0)
    expect(snap(1)).toBe(1)
    expect(snap(0.3)).toBeGreaterThan(0.8)
    expect(snap(0.9)).toBeLessThan(1)
  })
})
