export type Point = readonly [x: number, y: number]
export type Polyline = readonly Point[]

export interface Bounds {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

export const distance = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1])

export function boundsOf(points: Polyline): Bounds {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const [x, y] of points) {
    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (y < minY) minY = y
    if (y > maxY) maxY = y
  }
  return { minX, minY, maxX, maxY }
}

/** Samples a centripetal-ish Catmull-Rom curve through the control points. */
export function smoothCurve(control: Polyline, closed = false, step = 14): Point[] {
  if (control.length < 2) return [...control]
  const count = control.length
  const at = (index: number): Point =>
    closed ? control[(index + count) % count]! : control[Math.min(count - 1, Math.max(0, index))]!
  const result: Point[] = []
  const segments = closed ? count : count - 1

  for (let i = 0; i < segments; i++) {
    const p0 = at(i - 1)
    const p1 = at(i)
    const p2 = at(i + 1)
    const p3 = at(i + 2)
    const steps = Math.max(2, Math.round(distance(p1, p2) / step))
    for (let s = 0; s < steps; s++) {
      const t = s / steps
      const t2 = t * t
      const t3 = t2 * t
      const axis = (k: 0 | 1) =>
        0.5 *
        (2 * p1[k] +
          (p2[k] - p0[k]) * t +
          (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 +
          (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t3)
      result.push([axis(0), axis(1)])
    }
  }
  if (!closed) result.push(at(count - 1))
  return result
}

const round = (value: number) => Math.round(value * 10) / 10

export function toPath(points: Polyline, closed = false): string {
  let d = ''
  points.forEach(([x, y], index) => {
    d += `${index ? 'L' : 'M'}${round(x)} ${round(y)}`
  })
  return closed ? `${d}Z` : d
}

export function insidePolygon(x: number, y: number, polygon: Polyline): boolean {
  let inside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i]!
    const [xj, yj] = polygon[j]!
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

/** Distance measurements along a polyline, for moving something down a road. */
export interface MeasuredLine {
  points: Polyline
  lengths: readonly number[]
  total: number
}

export function measure(points: Polyline): MeasuredLine {
  const lengths = [0]
  for (let i = 1; i < points.length; i++) {
    lengths.push(lengths[i - 1]! + distance(points[i - 1]!, points[i]!))
  }
  return { points, lengths, total: lengths[lengths.length - 1]! }
}

export function pointAt({ points, lengths, total }: MeasuredLine, travelled: number): Point {
  const target = Math.min(total, Math.max(0, travelled))
  let low = 0
  let high = lengths.length - 1
  while (high - low > 1) {
    const middle = (low + high) >> 1
    if (lengths[middle]! <= target) low = middle
    else high = middle
  }
  const a = points[low]!
  const b = points[high]!
  const span = lengths[high]! - lengths[low]!
  const t = span ? (target - lengths[low]!) / span : 0
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
}

/** Heading in degrees, looking a little either side so corners turn smoothly. */
export function headingAt(line: MeasuredLine, travelled: number, reach = 16): number {
  const from = pointAt(line, travelled - reach)
  const to = pointAt(line, travelled + reach)
  return (Math.atan2(to[1] - from[1], to[0] - from[0]) * 180) / Math.PI
}

/** Coarse lookup answering "how far is the nearest line?" for scenery placement. */
export function createProximityGrid(cell: number) {
  const buckets = new Map<number, { point: Point; radius: number }[]>()
  const keyOf = (column: number, row: number) => (column + 512) * 4096 + row + 512
  return {
    add(points: Polyline, radius: number) {
      for (const point of points) {
        const key = keyOf(Math.floor(point[0] / cell), Math.floor(point[1] / cell))
        const bucket = buckets.get(key)
        if (bucket) bucket.push({ point, radius })
        else buckets.set(key, [{ point, radius }])
      }
    },
    /** True when (x, y) is within `margin` of the edge of any added line. */
    touches(x: number, y: number, margin: number) {
      const cx = Math.floor(x / cell)
      const cy = Math.floor(y / cell)
      for (let gx = cx - 1; gx <= cx + 1; gx++) {
        for (let gy = cy - 1; gy <= cy + 1; gy++) {
          const bucket = buckets.get(keyOf(gx, gy))
          if (!bucket) continue
          for (const { point, radius } of bucket) {
            const reach = radius + margin
            const dx = point[0] - x
            const dy = point[1] - y
            if (dx * dx + dy * dy < reach * reach) return true
          }
        }
      }
      return false
    },
  }
}

/**
 * Rasterises polygons into a coarse grid so "is this point inside?" becomes an
 * array lookup. Scenery placement asks that question hundreds of thousands of times.
 */
export function createMask(polygons: readonly Polyline[], width: number, height: number, cell = 4) {
  const columns = Math.ceil(width / cell)
  const rows = Math.ceil(height / cell)
  const filled = new Uint8Array(columns * rows)
  for (const polygon of polygons) {
    for (let row = 0; row < rows; row++) {
      const y = (row + 0.5) * cell
      const crossings: number[] = []
      for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
        const [xi, yi] = polygon[i]!
        const [xj, yj] = polygon[j]!
        if (yi > y !== yj > y) crossings.push(((xj - xi) * (y - yi)) / (yj - yi) + xi)
      }
      crossings.sort((a, b) => a - b)
      for (let i = 0; i + 1 < crossings.length; i += 2) {
        const from = Math.max(0, Math.round(crossings[i]! / cell))
        const to = Math.min(columns, Math.round(crossings[i + 1]! / cell))
        if (to > from) filled.fill(1, row * columns + from, row * columns + to)
      }
    }
  }
  return (x: number, y: number) => {
    const column = Math.floor(x / cell)
    const row = Math.floor(y / cell)
    return column >= 0 && row >= 0 && column < columns && row < rows && filled[row * columns + column] === 1
  }
}
