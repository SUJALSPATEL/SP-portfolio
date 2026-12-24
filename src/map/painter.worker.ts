import cityUrl from './data/city.bin?url'
import { decodeCity, paintMap, type PaintOptions } from './painter'
import type { PaintedMessage, PaintRequest } from './paintMap'

/** Paints the map off the main thread, so drawing 60,000 streets never drops a frame. */
const loading = fetch(cityUrl)
  .then((response) => response.arrayBuffer())
  .then((buffer) => decodeCity(new Uint8Array(buffer)))

/** The sheet is seen at many zooms; its lines are weighted for a wide view. */
const SHEET = { weight: 0.55, shelf: true }
const OPTIONS: Record<PaintRequest['layer'], PaintOptions> = {
  draft: { ...SHEET, draft: true },
  sheet: SHEET,
  detail: {},
}
const ORDER = ['draft', 'detail', 'sheet'] as const

/** Copies of the sheet at `scale`, out of focus by `spread` map units. */
const FOCUS = [
  { layer: 'soft', scale: 0.3, spread: 4.5, brightness: 1.15 },
  { layer: 'blurred', scale: 0.15, spread: 13, brightness: 1.35 },
] as const

/**
 * Blurring once here means a trip only has to cross-fade finished pictures,
 * instead of filtering the whole map again on every frame.
 */
function defocus(sheet: OffscreenCanvas, width: number, height: number, { scale, spread, brightness }: (typeof FOCUS)[number]) {
  const canvas = new OffscreenCanvas(Math.round(width * scale), Math.round(height * scale))
  const context = canvas.getContext('2d')!
  context.imageSmoothingQuality = 'high'
  // Where canvas filters are missing, the small size alone softens it.
  if ('filter' in context) context.filter = `blur(${spread * scale}px) brightness(${brightness})`
  context.drawImage(sheet, 0, 0, canvas.width, canvas.height)
  // The blur thins out along the edges; a slightly larger copy fills them in.
  const margin = spread * scale * 3
  context.globalCompositeOperation = 'destination-over'
  context.drawImage(sheet, -margin, -margin, canvas.width + margin * 2, canvas.height + margin * 2)
  return canvas.transferToImageBitmap()
}

const queue = new Map<PaintRequest['layer'], PaintRequest>()
let busy = false

async function work() {
  if (busy) return
  busy = true
  const city = await loading
  while (queue.size) {
    // What helps soonest goes first; only the newest request per layer counts.
    const request = queue.get(ORDER.find((layer) => queue.has(layer))!)!
    queue.delete(request.layer)
    const { view, width, height, scale, aside = false } = request
    const canvas = new OffscreenCanvas(Math.round(width * scale), Math.round(height * scale))
    const context = canvas.getContext('2d', { willReadFrequently: aside })!
    paintMap(context, city, view, width, height, scale, OPTIONS[request.layer])
    const blurred = request.layer === 'detail' ? [] : FOCUS.map((focus) => ({ layer: focus.layer, bitmap: defocus(canvas, width, height, focus) }))
    for (const { layer, bitmap } of [{ layer: request.layer, bitmap: canvas.transferToImageBitmap() }, ...blurred]) {
      const message: PaintedMessage = { layer, view, bitmap }
      postMessage(message, { transfer: [bitmap] })
    }
    // Let newer requests in before starting the next one.
    await new Promise((resolve) => setTimeout(resolve))
  }
  busy = false
}

addEventListener('message', ({ data }: MessageEvent<PaintRequest>) => {
  queue.set(data.layer, data)
  void work()
})
