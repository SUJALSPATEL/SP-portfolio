import { WORLD } from './world'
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

/** Printed-map colours. They stay the same by day and night. */
const INK = {
  sea: '#61737d',
  shelf: '#6c7e87',
  shore: '#4d5b62',
  park: 'rgb(103 113 78 / 0.55)',
  beach: '#b9ae93',
  airport: '#8d8c88',
  runway: '#63645f',
  rail: '#5f605e',
  local: '#86847d',
  tertiary: '#6b6a66',
  secondary: '#5a5a58',
  arterial: '#47494a',
  motorway: '#292c2f',
  median: '#8b8a84',
}

type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

/** Draws the sheet for one camera view. `scale` is device pixels per CSS pixel. */
export function paintMap(
  context: Context,
  city: City,
  relief: CanvasImageSource,
  { x, y, k }: View,
  width: number,
  height: number,
  scale: number,
) {
  const left = x - width / 2 / k
  const top = y - height / 2 / k
  const right = left + width / k
  const bottom = top + height / k

  context.setTransform(1, 0, 0, 1, 0, 0)
  context.fillStyle = INK.sea
  context.fillRect(0, 0, width * scale, height * scale)
  context.setTransform(k * scale, 0, 0, k * scale, -left * k * scale, -top * k * scale)
  context.lineJoin = 'round'
  context.lineCap = 'round'

  const each = (layer: Layer, draw: (path: Path2D) => void) => {
    for (const chunk of city[layer]) {
      if (chunk.maxX > left && chunk.minX < right && chunk.maxY > top && chunk.minY < bottom) draw(chunk.path)
    }
  }
  /** Widths are in screen pixels at overview and swell gently with zoom. */
  const swell = (k / 0.42) ** 0.72
  const stroke = (layer: Layer, colour: string, pixels: number) => {
    context.strokeStyle = colour
    context.lineWidth = (pixels * swell) / k
    each(layer, (path) => context.stroke(path))
  }
  const fill = (layer: Layer, colour: string) => {
    context.fillStyle = colour
    each(layer, (path) => context.fill(path))
  }

  const land = city.land[0]!.path
  context.strokeStyle = INK.shelf
  context.globalAlpha = 0.5
  for (const reach of [58, 26]) {
    context.lineWidth = reach
    context.stroke(land)
  }
  context.globalAlpha = 1

  context.save()
  context.clip(land)
  context.imageSmoothingQuality = 'high'
  context.drawImage(relief, 0, 0, WORLD.width, WORLD.height)
  fill('park', INK.park)
  fill('airport', INK.airport)
  context.restore()
  fill('beach', INK.beach)
  fill('water', INK.sea)
  context.strokeStyle = INK.shore
  context.lineWidth = (0.9 * swell ** 0.5) / k
  context.stroke(land)

  stroke('runway', INK.runway, 1.5)
  stroke('local', INK.local, 0.42)
  stroke('rail', INK.rail, 0.5)
  stroke('tertiary', INK.tertiary, 0.62)
  stroke('secondary', INK.secondary, 0.85)
  stroke('ramp', INK.motorway, 0.6)
  stroke('arterial', INK.arterial, 1.15)
  stroke('motorway', INK.motorway, 2.3)
  if (k > 0.9) stroke('motorway', INK.median, 0.22)
}
