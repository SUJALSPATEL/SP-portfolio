import type { View } from './camera'

export interface PaintRequest {
  /**
   * `sheet` is the whole map once, `draft` a quick stand-in for it with only the
   * larger roads, and `detail` the current viewport.
   */
  layer: 'draft' | 'sheet' | 'detail'
  view: View
  width: number
  height: number
  scale: number
}

export interface PaintedMessage {
  layer: PaintRequest['layer']
  view: View
  bitmap: ImageBitmap
}

export function createPainter(onPainted: (message: PaintedMessage) => void) {
  const worker = new Worker(new URL('./painter.worker.ts', import.meta.url), { type: 'module' })
  worker.addEventListener('message', ({ data }: MessageEvent<PaintedMessage>) => onPainted(data))
  return {
    paint: (request: PaintRequest) => worker.postMessage(request),
    dispose: () => worker.terminate(),
  }
}
