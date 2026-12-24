import { describe, expect, it } from 'vitest'
import { projects } from '@/content/projects'
import { distance, headingAt, measure, pointAt } from '@/map/geometry'
import { edges, findRoute, nodes, START_NODE, type NodeId } from '@/map/roads'
import { getScenery } from '@/map/scenery'

const places = [START_NODE, ...projects.map((project) => project.nodeId)]

describe('road network', () => {
  it('puts every project on a real junction', () => {
    for (const { nodeId } of projects) expect(nodes).toHaveProperty(nodeId)
  })

  it('only uses junctions that exist', () => {
    for (const { from, to } of edges) {
      expect(nodes).toHaveProperty(from)
      expect(nodes).toHaveProperty(to)
    }
  })

  it('connects every place to every other with an unbroken road', () => {
    for (const from of places) {
      for (const to of places) {
        const route = findRoute(from, to)
        expect(route, `${from} to ${to}`).not.toBeNull()
        expect(route![0]).toEqual(nodes[from as NodeId])
        expect(distance(route![route!.length - 1]!, nodes[to as NodeId])).toBeLessThan(0.001)
        for (let i = 1; i < route!.length; i++) {
          expect(distance(route![i - 1]!, route![i]!)).toBeLessThan(40)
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

describe('scenery', () => {
  it('generates clean path data', () => {
    const text = JSON.stringify(getScenery())
    expect(text).not.toMatch(/NaN|Infinity|undefined/)
  })
})
