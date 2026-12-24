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

/** The points of the line between two distances along it. */
export function stretchOf(line: MeasuredLine, start: number, end: number): Point[] {
  const between = line.points.filter((_, index) => line.lengths[index]! > start && line.lengths[index]! < end)
  return [pointAt(line, start), ...between, pointAt(line, end)]
}

/** Heading in degrees, looking a little either side so corners turn smoothly. */
export function headingAt(line: MeasuredLine, travelled: number, reach = 16): number {
  const from = pointAt(line, travelled - reach)
  const to = pointAt(line, travelled + reach)
  return (Math.atan2(to[1] - from[1], to[0] - from[0]) * 180) / Math.PI
}
