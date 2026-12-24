import type { Point } from './geometry'

/**
 * Marching squares over a height function. Returns joined contour lines for
 * one level; closed hills come back as closed loops that can be filled.
 */
export function traceContours(
  height: (x: number, y: number) => number,
  area: { x: number; y: number; width: number; height: number },
  cell: number,
  levels: readonly number[],
): Point[][][] {
  const columns = Math.ceil(area.width / cell)
  const rows = Math.ceil(area.height / cell)
  const samples = new Float32Array((columns + 1) * (rows + 1))
  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= columns; column++) {
      samples[row * (columns + 1) + column] = height(area.x + column * cell, area.y + row * cell)
    }
  }
  const at = (column: number, row: number) => samples[row * (columns + 1) + column]!

  return levels.map((level) => {
    // Points live on grid edges, so edge ids are exact join keys.
    const points = new Map<string, Point>()
    const neighbours = new Map<string, string[]>()

    const edgePoint = (c1: number, r1: number, c2: number, r2: number) => {
      const key = `${c1},${r1},${c2},${r2}`
      if (!points.has(key)) {
        const a = at(c1, r1)
        const b = at(c2, r2)
        const t = (level - a) / (b - a)
        points.set(key, [
          area.x + (c1 + (c2 - c1) * t) * cell,
          area.y + (r1 + (r2 - r1) * t) * cell,
        ])
      }
      return key
    }
    const connect = (a: string, b: string) => {
      neighbours.set(a, [...(neighbours.get(a) ?? []), b])
      neighbours.set(b, [...(neighbours.get(b) ?? []), a])
    }

    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const tl = at(column, row) > level
        const tr = at(column + 1, row) > level
        const br = at(column + 1, row + 1) > level
        const bl = at(column, row + 1) > level
        const crossings: string[] = []
        if (tl !== tr) crossings.push(edgePoint(column, row, column + 1, row))
        if (tr !== br) crossings.push(edgePoint(column + 1, row, column + 1, row + 1))
        if (bl !== br) crossings.push(edgePoint(column, row + 1, column + 1, row + 1))
        if (tl !== bl) crossings.push(edgePoint(column, row, column, row + 1))
        if (crossings.length === 2) connect(crossings[0]!, crossings[1]!)
        else if (crossings.length === 4) {
          connect(crossings[0]!, crossings[tl ? 1 : 3]!)
          connect(crossings[2]!, crossings[tl ? 3 : 1]!)
        }
      }
    }

    const lines: Point[][] = []
    const visited = new Set<string>()
    for (const start of neighbours.keys()) {
      if (visited.has(start)) continue
      const line: Point[] = []
      let current: string | undefined = start
      while (current) {
        visited.add(current)
        line.push(points.get(current)!)
        current = neighbours.get(current)!.find((next) => !visited.has(next))
      }
      if (line.length > 7) lines.push(line)
    }
    return lines
  })
}
