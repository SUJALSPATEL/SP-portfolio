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
    const { view, width, height, scale } = request
    const canvas = new OffscreenCanvas(Math.round(width * scale), Math.round(height * scale))
    const context = canvas.getContext('2d')!
    paintMap(context, city, view, width, height, scale, OPTIONS[request.layer])
    const bitmap = canvas.transferToImageBitmap()
    const message: PaintedMessage = { layer: request.layer, view, bitmap }
    postMessage(message, { transfer: [bitmap] })
    // Let newer requests in before starting the next one.
    await new Promise((resolve) => setTimeout(resolve))
  }
  busy = false
}

addEventListener('message', ({ data }: MessageEvent<PaintRequest>) => {
  queue.set(data.layer, data)
  void work()
})
