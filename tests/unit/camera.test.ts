import { describe, expect, it } from 'vitest'
import { MapCamera } from '@/map/camera'

function createCamera() {
  const camera = new MapCamera({ width: 3200, height: 2200 }, { minX: 300, minY: 100, maxX: 2900, maxY: 2000 })
  camera.resize({ width: 1200, height: 800 })
  return camera
}

describe('map camera', () => {
  it('starts on the overview and will not zoom out past it', () => {
    const camera = createCamera()
    expect(camera.view.k).toBeCloseTo(camera.minZoom)
    camera.zoomTo(0.01, 600, 400)
    expect(camera.view.k).toBeCloseTo(camera.minZoom)
  })

  it('keeps the point under the pointer fixed while zooming', () => {
    const camera = createCamera()
    camera.set({ x: 1600, y: 1100, k: 1 })
    const before = camera.toScreen(1700, 1000)
    camera.zoomTo(2, before.x, before.y)
    const after = camera.toScreen(1700, 1000)
    expect(after.x).toBeCloseTo(before.x)
    expect(after.y).toBeCloseTo(before.y)
  })

  it('pans by exactly the dragged distance', () => {
    const camera = createCamera()
    camera.set({ x: 1600, y: 1100, k: 1.5 })
    const before = camera.toScreen(1600, 1100)
    camera.panBy(40, -25)
    const after = camera.toScreen(1600, 1100)
    expect(after.x - before.x).toBeCloseTo(40)
    expect(after.y - before.y).toBeCloseTo(-25)
  })

  it('never leaves the sheet', () => {
    const camera = createCamera()
    camera.set({ x: 1600, y: 1100, k: 2 })
    camera.panBy(1e6, 1e6)
    expect(camera.view.x).toBeCloseTo(300)
    expect(camera.view.y).toBeCloseTo(200)
  })

  it('keeps the overview when the window is resized', () => {
    const camera = createCamera()
    camera.resize({ width: 700, height: 500 })
    expect(camera.view.k).toBeCloseTo(camera.minZoom)
  })
})
