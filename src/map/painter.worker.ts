import cityUrl from './data/city.bin?url'
import reliefUrl from '@/assets/map/relief.webp'
import { decodeCity, paintMap } from './painter'
import type { PaintedMessage, PaintRequest } from './paintMap'

/** Paints the map off the main thread, so drawing 60,000 streets never drops a frame. */
const assets = Promise.all([
  fetch(cityUrl)
    .then((response) => response.arrayBuffer())
    .then((buffer) => decodeCity(new Uint8Array(buffer))),
  fetch(reliefUrl)
    .then((response) => response.blob())
    .then((blob) => createImageBitmap(blob)),
])

const queue = new Map<PaintRequest['layer'], PaintRequest>()
let busy = false

async function work() {
  if (busy) return
  busy = true
  const [city, relief] = await assets
  while (queue.size) {
    // The visible close-up goes first; only the newest request per layer counts.
    const request = queue.get('detail') ?? queue.get('sheet')!
    queue.delete(request.layer)
    const { view, width, height, scale } = request
    const canvas = new OffscreenCanvas(Math.round(width * scale), Math.round(height * scale))
    const context = canvas.getContext('2d', { alpha: false, willReadFrequently: true })!
    paintMap(context, city, relief, view, width, height, scale)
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
