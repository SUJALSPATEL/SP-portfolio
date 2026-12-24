import { describe, expect, it } from 'vitest'
import { projects } from '@/content/projects'
import { distance, headingAt, measure, pointAt } from '@/map/geometry'
import { findRoute, nodes, START_NODE, type NodeId } from '@/map/roads'
import { labels, project, WORLD } from '@/map/world'

const places = [START_NODE, ...projects.map((project) => project.nodeId)]

describe('road network', () => {
  it('puts every project on a real junction', () => {
    for (const { nodeId } of projects) expect(nodes).toHaveProperty(nodeId)
  })

  it('connects every place to every other with an unbroken road', () => {
    for (const from of places) {
      for (const to of places) {
        const route = findRoute(from, to)
        expect(route, `${from} to ${to}`).not.toBeNull()
        expect(route![0]).toEqual(nodes[from as NodeId])
        expect(distance(route![route!.length - 1]!, nodes[to as NodeId])).toBeLessThan(0.001)
        // The longest straight stretch of freeway is well under 5 km.
        for (let i = 1; i < route!.length; i++) {
          expect(distance(route![i - 1]!, route![i]!)).toBeLessThan(200)
        }
      }
    }
  })

  it('returns null for an unknown destination', () => {
    expect(findRoute(START_NODE, 'nowhere')).toBeNull()
  })
})

describe('measured lines', () => {
  const line = measure([[0, 0], [10, 0], [10, 30]])

  it('finds points by distance travelled and clamps at both ends', () => {
    expect(line.total).toBe(40)
    expect(pointAt(line, 5)).toEqual([5, 0])
    expect(pointAt(line, 25)).toEqual([10, 15])
    expect(pointAt(line, -5)).toEqual([0, 0])
    expect(pointAt(line, 99)).toEqual([10, 30])
  })

  it('reports the direction of travel', () => {
    expect(headingAt(line, 30, 4)).toBeCloseTo(90)
  })
})

describe('map sheet', () => {
  // Known landmarks tie the drawn sheet, the labels and the roads together.
  it('places projects where they really are', () => {
    const near = (id: NodeId, longitude: number, latitude: number) =>
      expect(distance(nodes[id], project(longitude, latitude)), id).toBeLessThan(6)
    near('sarvam-ai', -118.4955, 34.0125)
    near('shade', -118.2505, 34.051)
    near('lumen-ex', -118.189, 33.77)
  })

  it('keeps every label and route on the sheet', () => {
    const onSheet = ([x, y]: readonly [number, number]) =>
      x >= 0 && y >= 0 && x <= WORLD.width && y <= WORLD.height
    for (const { at, text } of labels) expect(onSheet(at), text).toBe(true)
    for (const to of places) expect(findRoute(START_NODE, to)!.every(onSheet), to).toBe(true)
  })
})
