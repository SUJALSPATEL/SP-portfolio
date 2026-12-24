import { describe, expect, it } from 'vitest'
import { driveDuration, driveProgress } from '@/map/journey'

describe('drive pacing', () => {
  it('starts at zero, ends at one and never goes backwards', () => {
    expect(driveProgress(0)).toBe(0)
    expect(driveProgress(1)).toBe(1)
    let previous = 0
    for (let t = 0; t <= 1; t += 0.005) {
      const value = driveProgress(t)
      expect(value).toBeGreaterThanOrEqual(previous)
      expect(value - previous).toBeLessThan(0.02)
      previous = value
    }
  })

  it('arrives in slow motion', () => {
    const cruise = driveProgress(0.5) - driveProgress(0.45)
    const arrival = driveProgress(1) - driveProgress(0.95)
    expect(arrival).toBeLessThan(cruise / 10)
  })

  it('keeps every trip between about three and five seconds', () => {
    expect(driveDuration(100)).toBe(2800)
    expect(driveDuration(9000)).toBe(5200)
  })
})
