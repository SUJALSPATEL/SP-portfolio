import { useEffect, useRef } from 'react'
import type { MapCamera } from '@/map/camera'
import { stretchOf } from '@/map/geometry'
import type { Journey } from '@/map/journey'

/** Edge and surface. Widths are screen pixels, so the route reads the same at every zoom. */
const STROKES = [
  { width: 8, colour: '#0b0b0a' },
  { width: 4.5, colour: '#efb65f' },
]

/**
 * Draws the planned route on top of the streets. It grows out from the
 * visitor as the camera rises and is used up behind them on the way.
 */
export function RouteAnimator({ camera, journey }: { camera: MapCamera; journey: Journey }) {
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const surface = canvas.current!
    const context = surface.getContext('2d')!
    let empty = true
    let due = false

    const draw = () => {
      due = false
      const { route } = journey.frame
      const visible = route && route.end - route.start > 1
      if (!visible && empty) return
      const { width, height } = camera.viewport
      const scale = Math.min(2, window.devicePixelRatio || 1)
      const [w, h] = [Math.round(width * scale), Math.round(height * scale)]
      if (surface.width !== w || surface.height !== h) {
        surface.width = w
        surface.height = h
      }
      context.setTransform(scale, 0, 0, scale, 0, 0)
      context.clearRect(0, 0, width, height)
      empty = !visible
      if (!visible) return

      context.beginPath()
      let last = { x: Infinity, y: Infinity }
      const points = stretchOf(route.line, route.start, route.end)
      points.forEach(([x, y], index) => {
        const at = camera.toScreen(x, y)
        // Bends smaller than a pixel only cost time.
        if (index && index < points.length - 1 && Math.hypot(at.x - last.x, at.y - last.y) < 1.2) return
        if (index) context.lineTo(at.x, at.y)
        else context.moveTo(at.x, at.y)
        last = at
      })
      context.lineCap = 'round'
      context.lineJoin = 'round'
      for (const { width: thickness, colour } of STROKES) {
        context.lineWidth = thickness
        context.strokeStyle = colour
        context.stroke()
      }
    }
    // The visitor and the camera both move in one frame; draw once for both.
    const schedule = () => {
      if (due) return
      due = true
      queueMicrotask(draw)
    }

    const stopJourney = journey.subscribe(schedule)
    const stopCamera = camera.subscribe(schedule, { always: true })
    return () => {
      stopJourney()
      stopCamera()
    }
  }, [camera, journey])

  return <canvas ref={canvas} className="route" width={0} height={0} aria-hidden />
}
