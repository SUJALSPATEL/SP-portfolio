import type { View } from './camera'

/** Layers in the order `scripts/world/build_map.py` writes them. */
const ORDER = [
  'land', 'park', 'beach', 'airport', 'water', 'runway', 'rail',
  'local', 'tertiary', 'secondary', 'ramp', 'arterial', 'motorway',
] as const
type Layer = (typeof ORDER)[number]

interface Chunk {
  path: Path2D
  minX: number
  minY: number
  maxX: number
  maxY: number
}
export type City = Record<Layer, Chunk[]>

const AREAS = new Set<Layer>(['land', 'park', 'beach', 'airport', 'water'])
/** Lines are grouped by tile, so a close-up only strokes what it shows. */
const TILE = 200

/** Decodes the packed city: varint counts and zigzag deltas in 1/8 units. */
export function decodeCity(bytes: Uint8Array): City {
  let at = 0
  const read = () => {
    let value = 0
    let shift = 0
    let byte
    do {
      byte = bytes[at++]!
      value |= (byte & 127) << shift
      shift += 7
    } while (byte & 128)
    return value
  }
  const signed = () => {
    const value = read()
    return value & 1 ? -(value + 1) / 2 : value / 2
  }

  const city = {} as City
  for (const layer of ORDER) {
    const chunks = new Map<number, Chunk>()
    const lines = read()
    for (let i = 0; i < lines; i++) {
      const count = read()
      let x = 0
      let y = 0
      let chunk: Chunk | undefined
      for (let p = 0; p < count; p++) {
        x += signed() / 8
        y += signed() / 8
        if (!chunk) {
          const key = AREAS.has(layer) ? 0 : Math.floor(x / TILE) * 1000 + Math.floor(y / TILE)
          chunk = chunks.get(key)
          if (!chunk) {
            chunk = { path: new Path2D(), minX: x, minY: y, maxX: x, maxY: y }
            chunks.set(key, chunk)
          }
          chunk.path.moveTo(x, y)
        } else chunk.path.lineTo(x, y)
        if (x < chunk.minX) chunk.minX = x
        if (x > chunk.maxX) chunk.maxX = x
        if (y < chunk.minY) chunk.minY = y
        if (y > chunk.maxY) chunk.maxY = y
      }
      if (AREAS.has(layer)) chunk?.path.closePath()
    }
    city[layer] = [...chunks.values()]
  }
  return city
}

type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

const LAND = '#1b1b1a'
const BLOCKS = '#262625'
const PARK = '#20231c'
const APRON = '#2b2b2a'
/** Dark edge that separates roads from land and from each other. */
const EDGE = '#0f0f0f'

/**
 * Roads from least to most important: width in screen pixels at the overview,
 * then the grey they have there and in a close-up. Small streets start out
 * nearly as dark as the land and only light up as you approach.
 */
const ROADS: { layer: Layer; width: number; far: number; near: number; edge: number }[] = [
  { layer: 'local', width: 0.4, far: 44, near: 90, edge: 0 },
  { layer: 'rail', width: 0.5, far: 48, near: 76, edge: 0 },
  { layer: 'tertiary', width: 0.6, far: 62, near: 126, edge: 0 },
  { layer: 'runway', width: 1.7, far: 112, near: 140, edge: 0.5 },
  { layer: 'secondary', width: 0.9, far: 86, near: 142, edge: 0.5 },
  { layer: 'ramp', width: 0.8, far: 140, near: 156, edge: 0.5 },
  { layer: 'arterial', width: 1.35, far: 126, near: 160, edge: 0.8 },
  { layer: 'motorway', width: 3.2, far: 184, near: 182, edge: 1.2 },
]

export interface PaintOptions {
  /** Zoom whose line weights to use, when it differs from the view's own. */
  weight?: number
  /** Soft shallows along the coast. Only one of two stacked layers may have them. */
  shelf?: boolean
  /** Leaves out the small streets, which take most of the time. */
  draft?: boolean
}

/**
 * Draws the sheet for one camera view. `scale` is device pixels per CSS pixel.
 * Water is left transparent: whatever lies behind the map shows through it.
 */
export function paintMap(
  context: Context,
  city: City,
  { x, y, k }: View,
  width: number,
  height: number,
  scale: number,
  { weight = k, shelf = false, draft = false }: PaintOptions = {},
) {
  const left = x - width / 2 / k
  const top = y - height / 2 / k
  const right = left + width / k
  const bottom = top + height / k

  context.setTransform(1, 0, 0, 1, 0, 0)
  context.clearRect(0, 0, width * scale, height * scale)
  context.setTransform(k * scale, 0, 0, k * scale, -left * k * scale, -top * k * scale)

  const each = (layer: Layer, draw: (path: Path2D) => void) => {
    for (const chunk of city[layer]) {
      if (chunk.maxX > left && chunk.minX < right && chunk.maxY > top && chunk.minY < bottom) draw(chunk.path)
    }
  }
  const fill = (layer: Layer, colour: string) => {
    context.fillStyle = colour
    each(layer, (path) => context.fill(path))
  }
  const stroke = (layer: Layer, colour: string, units: number) => {
    context.strokeStyle = colour
    context.lineWidth = units
    each(layer, (path) => context.stroke(path))
  }

  const land = city.land[0]!.path
  context.lineJoin = 'round'
  if (shelf) {
    context.strokeStyle = 'rgb(10 12 8 / 0.3)'
    for (const reach of [46, 20]) {
      context.lineWidth = reach
      context.stroke(land)
    }
  }
  context.fillStyle = LAND
  context.fill(land)

  // Buildings line the streets, so a wide dark band along them reads as blocks.
  context.save()
  context.clip(land)
  context.lineJoin = 'bevel'
  context.lineCap = 'butt'
  if (!draft) stroke('local', BLOCKS, 3.4)
  fill('park', PARK)
  fill('airport', APRON)
  fill('beach', '#33312a')
  // Rivers, lakes and harbours are holes in the land.
  context.globalCompositeOperation = 'destination-out'
  fill('water', '#000')
  context.restore()

  /** Widths swell gently with zoom instead of scaling with it. */
  const pixel = (weight / 0.42) ** 0.72 / weight
  const near = Math.min(1, Math.max(0, Math.log(weight / 0.4) / Math.log(4)))
  context.lineJoin = 'round'
  for (const { layer, width: pixels, far, near: close, edge } of ROADS) {
    if (draft && layer === 'local') continue
    const small = layer === 'local' || layer === 'tertiary'
    context.lineCap = small ? 'butt' : 'round'
    const grey = Math.round(far + (close - far) * near)
    if (edge) stroke(layer, EDGE, (pixels + edge * 2) * pixel)
    stroke(layer, `rgb(${grey} ${grey} ${grey - 2})`, pixels * pixel)
  }
  // The gap between carriageways, once there is room for it.
  if (weight > 0.7) stroke('motorway', EDGE, 0.44 * pixel)
}
