import { traceContours } from './contours'
import {
  boundsOf,
  createMask,
  createProximityGrid,
  insidePolygon,
  measure,
  pointAt,
  smoothCurve,
  toPath,
  type Point,
  type Polyline,
} from './geometry'
import { createRandom, type Random } from './random'
import { roadCurves, type RoadKind } from './roads'
import {
  airfield,
  cipherPoint,
  coastline,
  districts,
  islets,
  lake,
  parkPond,
  parks,
  peaks,
  railway,
  railYard,
  reservoir,
  rivers,
  type District,
  WORLD,
} from './world'

/**
 * Turns the authored geography into drawable paths. Everything of one kind is
 * merged into a single path, so thousands of buildings cost only a few nodes.
 */
const ROAD_HALF_WIDTH: Record<RoadKind, number> = { freeway: 13, avenue: 8.5, scenic: 6 }

const mainland = smoothCurve(coastline, true, 16)
const island = smoothCurve(cipherPoint, true, 16)
const isletShapes = islets.map((islet) => smoothCurve(islet, true, 14))
const lakes = [lake, reservoir, parkPond].map((shape) => smoothCurve(shape, true, 10))
const riverLines = rivers.map(({ points, width }) => ({ width, points: smoothCurve(points, false, 10) }))
const parkShapes = parks.map((park) => ({ ...park, outline: smoothCurve(park.area, true, 18) }))
const railLine = smoothCurve(railway, false, 12)

const water = createProximityGrid(60)
for (const { points, width } of riverLines) water.add(points, width / 2)

const shore = createProximityGrid(60)
shore.add(mainland, 0)
shore.add(island, 0)

const roads = createProximityGrid(60)
for (const { points, kind } of roadCurves) roads.add(points, ROAD_HALF_WIDTH[kind])
const rails = createProximityGrid(60)
rails.add(railLine, 6)

const maskOf = (shapes: readonly Polyline[]) => createMask(shapes, WORLD.width, WORLD.height)
const onLand = maskOf([mainland, island])
const inLake = maskOf(lakes)
const inPark = maskOf(parkShapes.map(({ outline }) => outline))
const inAirfield = maskOf([airfield.area])

/** Reserved for hand-drawn landmarks, so generated buildings keep clear. */
const LANDMARK_CLEARINGS: readonly { at: Point; radius: number }[] = [
  { at: [1600, 1080], radius: 44 },
  { at: [2508, 540], radius: 58 },
  { at: [2350, 1030], radius: 58 },
  { at: [1560, 1735], radius: 62 },
  { at: [2660, 1772], radius: 78 },
  { at: [740, 850], radius: 62 },
  { at: [655, 1640], radius: 60 },
  { at: [1395, 1335], radius: 66 },
]
const inClearing = (x: number, y: number, margin: number) =>
  LANDMARK_CLEARINGS.some(({ at, radius }) => Math.hypot(at[0] - x, at[1] - y) < radius + margin)

const isBuildable = (x: number, y: number, margin: number) =>
  onLand(x, y) &&
  !shore.touches(x, y, 12) &&
  !water.touches(x, y, 9) &&
  !roads.touches(x, y, margin) &&
  !rails.touches(x, y, 4) &&
  !inLake(x, y) &&
  !inPark(x, y) &&
  !inAirfield(x, y) &&
  !inClearing(x, y, 0)

type Quad = [Point, Point, Point, Point]
type DistrictPaths = ReturnType<typeof buildDistricts>

/** Convex hull, used to sweep a footprint into the shadow it casts. */
function hull(points: Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const cross = (o: Point, a: Point, b: Point) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const half = (list: Point[]) => {
    const chain: Point[] = []
    for (const point of list) {
      while (chain.length > 1 && cross(chain[chain.length - 2]!, chain[chain.length - 1]!, point) <= 0)
        chain.pop()
      chain.push(point)
    }
    chain.pop()
    return chain
  }
  return [...half(sorted), ...half(sorted.reverse())]
}

function buildDistricts() {
  const paths = { streets: '', blocks: '', shadows: '', low: '', mid: '', high: '', roofs: '', trees: '', crops: '', meadow: '', furrows: '' }

  const addBuilding = (quad: Quad, height: number, tone: 'low' | 'mid' | 'high') => {
    const shift: Point = [height * 0.55, height * 0.42]
    const cast = quad.map(([x, y]) => [x + shift[0], y + shift[1]] as const)
    paths.shadows += toPath(hull([...quad, ...cast]), true)
    paths[tone] += toPath(quad, true)
  }

  districts.forEach((district, index) => {
    const random = createRandom(900 + index * 31)
    fillDistrict(district, random, paths, addBuilding)
  })
  return paths
}

function fillDistrict(
  { area, grid, style }: District,
  random: Random,
  paths: DistrictPaths,
  addBuilding: (quad: Quad, height: number, tone: 'low' | 'mid' | 'high') => void,
) {
  const angle = (grid.angle * Math.PI) / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const { minX, minY, maxX, maxY } = boundsOf(area)
  const cx = (minX + maxX) / 2
  const cy = (minY + maxY) / 2
  const reach = Math.hypot(maxX - minX, maxY - minY) / 2
  const pitchX = grid.width + grid.street
  const pitchY = grid.height + grid.street
  const columns = Math.ceil(reach / pitchX)
  const rows = Math.ceil(reach / pitchY)

  /** Local grid coordinates to world. */
  const place = (u: number, v: number): Point => [cx + u * cos - v * sin, cy + u * sin + v * cos]
  const quad = (u: number, v: number, w: number, h: number): Quad => [
    place(u, v),
    place(u + w, v),
    place(u + w, v + h),
    place(u, v + h),
  ]

  const addStreet = (from: Point, to: Point) => {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1])
    let run: Point[] = []
    const flush = () => {
      if (run.length > 4) paths.streets += toPath([run[0]!, run[run.length - 1]!])
      run = []
    }
    for (let travelled = 0; travelled <= length; travelled += 8) {
      const t = travelled / length
      const x = from[0] + (to[0] - from[0]) * t
      const y = from[1] + (to[1] - from[1]) * t
      const open =
        insidePolygon(x, y, area) &&
        onLand(x, y) &&
        !shore.touches(x, y, 6) &&
        !water.touches(x, y, 3) &&
        !inLake(x, y) &&
        !inPark(x, y) &&
        !inAirfield(x, y) &&
        !inClearing(x, y, 0)
      if (open) run.push([x, y])
      else flush()
    }
    flush()
  }

  if (style !== 'fields') {
    for (let column = -columns; column <= columns; column++) {
      const u = column * pitchX - grid.street / 2
      addStreet(place(u, -reach), place(u, reach))
    }
    for (let row = -rows; row <= rows; row++) {
      const v = row * pitchY - grid.street / 2
      addStreet(place(-reach, v), place(reach, v))
    }
  }

  for (let column = -columns; column < columns; column++) {
    for (let row = -rows; row < rows; row++) {
      const u = column * pitchX
      const v = row * pitchY
      const block = quad(u, v, grid.width, grid.height)
      const centre = place(u + grid.width / 2, v + grid.height / 2)
      const ring: Point[] = [
        ...block,
        ...block.map((corner, i) => {
          const next = block[(i + 1) % 4]!
          return [(corner[0] + next[0]) / 2, (corner[1] + next[1]) / 2] as const
        }),
      ]
      const fits =
        isBuildable(centre[0], centre[1], 8) &&
        ring.every(([x, y]) => insidePolygon(x, y, area) && isBuildable(x, y, 3))
      const usable = (x: number, y: number) => insidePolygon(x, y, area) && isBuildable(x, y, 4)
      if (!fits && !ring.some(([x, y]) => usable(x, y))) continue
      if (fits && style !== 'fields') paths.blocks += toPath(block, true)
      // A block cut by a main road or the shore keeps whichever buildings still fit.
      layOutBlock({ u, v, w: grid.width, h: grid.height }, style, random, {
        quad,
        place,
        fits: (points) => fits || points.every(([x, y]) => usable(x, y)),
        addBuilding,
        paths,
      })
    }
  }
}

function layOutBlock(
  { u, v, w, h }: { u: number; v: number; w: number; h: number },
  style: District['style'],
  random: Random,
  {
    quad,
    place,
    fits,
    addBuilding,
    paths,
  }: {
    quad: (u: number, v: number, w: number, h: number) => Quad
    place: (u: number, v: number) => Point
    fits: (points: readonly Point[]) => boolean
    addBuilding: (quad: Quad, height: number, tone: 'low' | 'mid' | 'high') => void
    paths: DistrictPaths
  },
) {
  /** Adds the building if its footprint is clear; reports whether it did. */
  const build = (footprint: Quad, height: number, shade: 'low' | 'mid' | 'high') => {
    if (!fits(footprint)) return false
    addBuilding(footprint, height, shade)
    return true
  }
  const plant = (point: Point) => {
    if (fits([point])) paths.trees += `M${point[0].toFixed(1)} ${point[1].toFixed(1)}h0`
  }
  const tone = () => random.pick(['low', 'mid', 'high'] as const)

  if (style === 'fields') {
    // Split each parcel until its strips fit against roads and shore.
    const strips = 3
    const strip = w / strips
    const kind = random.chance(0.5) ? 'crops' : 'meadow'
    for (let i = 0; i < strips; i++) {
      const parcel = quad(u + i * strip, v, strip - (i === strips - 1 ? 0 : -0.5), h)
      if (!fits(parcel)) {
        if (random.chance(0.5)) plant(place(u + (i + 0.5) * strip, v + h * random.next()))
        continue
      }
      paths[kind] += toPath(parcel, true)
      if (kind === 'crops') {
        for (let line = 0.25; line < 1; line += 0.25) {
          paths.furrows += toPath([place(u + (i + line) * strip, v + 3), place(u + (i + line) * strip, v + h - 3)])
        }
      }
    }
    return
  }

  if (style === 'towers') {
    const splits = random.int(1, 3)
    const gap = 3
    const lot = (w - 8 - gap * (splits - 1)) / splits
    for (let i = 0; i < splits; i++) {
      const depth = random.chance(0.35) ? (h - 11) / 2 : h - 8
      const lotU = u + 4 + i * (lot + gap)
      const height = random.range(9, 26)
      const built = build(quad(lotU, v + 4, lot, depth), height, height > 19 ? 'high' : height > 13 ? 'mid' : 'low')
      if (built && lot > 15 && height > 13) paths.roofs += toPath(quad(lotU + 4, v + 8, lot - 8, depth - 8), true)
      if (depth < h - 8) build(quad(lotU, v + depth + 7, lot, depth), random.range(6, 14), tone())
    }
    return
  }

  if (style === 'homes') {
    const across = w > 58 ? 4 : 3
    const cell = w / across
    for (let i = 0; i < across; i++) {
      for (let j = 0; j < 2; j++) {
        if (random.chance(0.1)) {
          plant(place(u + (i + 0.5) * cell, v + (j + 0.5) * (h / 2)))
          continue
        }
        const hw = random.range(8.5, cell - 4)
        const hh = random.range(8, h / 2 - 7)
        const hu = u + i * cell + (cell - hw) / 2
        const hv = j ? v + h - 3.5 - hh : v + 3.5
        build(quad(hu, hv, hw, hh), 4, tone())
      }
    }
    return
  }

  if (style === 'works') {
    const sheds = random.int(1, 2)
    const lot = (w - 8 - (sheds - 1) * 5) / sheds
    for (let i = 0; i < sheds; i++) {
      const su = u + 4 + i * (lot + 5)
      const sh = random.range(h * 0.6, h - 8)
      if (!build(quad(su, v + 4, lot, sh), 8, tone())) continue
      // Saw-tooth roof lines.
      for (let line = 1; line * 9 < lot - 3; line++) {
        paths.roofs += toPath([place(su + line * 9, v + 4), place(su + line * 9, v + 4 + sh)])
      }
    }
    return
  }

  // Campus: wings around a planted court.
  const arm = 12
  build(quad(u + 4, v + 4, w - 8, arm), 8, tone())
  build(quad(u + 4, v + 4 + arm, arm, h - 8 - arm), 8, 'mid')
  if (random.chance(0.55)) build(quad(u + w - 4 - arm, v + 4 + arm, arm, h - 12 - arm), 8, 'mid')
  plant(place(u + w / 2, v + h * 0.65))
}

function plantTrees() {
  const random = createRandom(4242)
  const groups = ['', '', '']
  for (const { outline, trees } of parkShapes) {
    const { minX, minY, maxX, maxY } = boundsOf(outline)
    for (let planted = 0, tries = 0; planted < trees && tries < trees * 5; tries++) {
      const x = random.range(minX, maxX)
      const y = random.range(minY, maxY)
      const clear =
        insidePolygon(x, y, outline) &&
        onLand(x, y) &&
        !shore.touches(x, y, 10) &&
        !roads.touches(x, y, 8) &&
        !water.touches(x, y, 8) &&
        !inLake(x, y) &&
        !inClearing(x, y, 0) &&
        Math.hypot(x - 1478, y - 318) > 44
      if (!clear) continue
      groups[planted % 3] += `M${x.toFixed(1)} ${y.toFixed(1)}h0`
      planted++
    }
  }
  return groups
}

function buildTerrain() {
  const height = (x: number, y: number) => {
    if (!onLand(x, y)) return 0
    let sum = 0
    for (const { at, radius, height: top } of peaks) {
      const d = Math.hypot(x - at[0], (y - at[1]) * 1.25)
      sum += top * Math.exp(-((d / radius) ** 2))
    }
    // A slow ripple keeps the rings from looking like perfect ellipses.
    sum *= 1 + 0.16 * Math.sin(x / 41 + y / 63) + 0.1 * Math.sin(y / 27 - x / 88)
    let toShore = Infinity
    for (let i = 0; i < mainland.length; i += 2) {
      const [mx, my] = mainland[i]!
      toShore = Math.min(toShore, (mx - x) ** 2 + (my - y) ** 2)
    }
    return sum * Math.min(1, Math.sqrt(toShore) / 80)
  }
  const levels = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1]
  const rings = traceContours(height, { x: 780, y: 140, width: 1240, height: 520 }, 14, levels)
  const paths = rings.map((lines) => lines.map((line) => toPath(line, true)).join(''))
  return {
    contours: paths.join(''),
    tints: [paths[1]!, paths[3]!, paths[5]!, paths[7]!],
  }
}

function buildRoadPaths() {
  const paths: Record<RoadKind, string> = { freeway: '', avenue: '', scenic: '' }
  const bridges: Record<RoadKind, string> = { freeway: '', avenue: '', scenic: '' }
  for (const { points, kind } of roadCurves) {
    paths[kind] += toPath(points)
    let span: Point[] = []
    const flush = () => {
      if (span.length > 1) bridges[kind] += toPath(span)
      span = []
    }
    for (const point of points) {
      const wet =
        !onLand(point[0], point[1]) || water.touches(point[0], point[1], 5) || inLake(point[0], point[1])
      if (wet) span.push(point)
      else flush()
    }
    flush()
  }
  return { paths, bridges }
}

function buildStreetLights() {
  let lights = ''
  for (const { points, kind } of roadCurves) {
    if (kind === 'scenic') continue
    const line = measure(points)
    const offset = kind === 'freeway' ? 16 : 11
    const gap = kind === 'freeway' ? 40 : 46
    for (let along = gap / 2, side = 1; along < line.total; along += gap, side *= -1) {
      const [x, y] = pointAt(line, along)
      const [nx, ny] = pointAt(line, along + 4)
      const length = Math.hypot(nx - x, ny - y) || 1
      const lx = x - ((ny - y) / length) * offset * side
      const ly = y + ((nx - x) / length) * offset * side
      lights += `M${lx.toFixed(1)} ${ly.toFixed(1)}h0`
    }
  }
  return lights
}

function buildRailway() {
  const { from, to, tracks } = railYard
  const length = Math.hypot(to[0] - from[0], to[1] - from[1])
  const normal: Point = [-(to[1] - from[1]) / length, (to[0] - from[0]) / length]
  let yard = ''
  for (let track = 1; track <= tracks; track++) {
    const shift = track * 9
    const inset = 0.05 + track * 0.05
    const at = (t: number, s: number): Point => [
      from[0] + (to[0] - from[0]) * t + normal[0] * s,
      from[1] + (to[1] - from[1]) * t + normal[1] * s,
    ]
    yard += toPath([at(inset - 0.04, shift - 9), at(inset + 0.04, shift), at(0.94 - inset, shift), at(1.02 - inset, shift - 9)])
  }
  return { line: toPath(railLine), yard }
}

const closed = (points: Polyline) => toPath(points, true)

function buildScenery() {
  return {
    land: [mainland, island, ...isletShapes].map(closed).join(''),
    lakes: lakes.map(closed).join(''),
    rivers: riverLines.map(({ points, width }) => ({ d: toPath(points), width })),
    parks: parkShapes.map(({ outline }) => closed(outline)).join(''),
    terrain: buildTerrain(),
    districts: buildDistricts(),
    trees: plantTrees(),
    roads: buildRoadPaths(),
    lights: buildStreetLights(),
    railway: buildRailway(),
  }
}

export type Scenery = ReturnType<typeof buildScenery>

let cached: Scenery | undefined

/** Built on first use, then shared. Output is deterministic. */
export function getScenery(): Scenery {
  return (cached ??= buildScenery())
}
