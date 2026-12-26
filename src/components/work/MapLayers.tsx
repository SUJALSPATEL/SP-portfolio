import { useEffect, useRef } from 'react'
import type { MapCamera, View } from '@/map/camera'
import type { Journey } from '@/map/journey'
import { createPainter } from '@/map/paintMap'
import { WORLD } from '@/map/world'
import { MapLabels } from './MapLabels'

const SETTLE_DELAY = 110
/**
 * The sheet takes a couple of seconds to load and paint. That happens in a
 * worker, so it can start as soon as the landing page is on screen.
 */
const PREPARE_AFTER = 250

const clamp = (value: number) => Math.min(1, Math.max(0, value))

/**
 * Back to front:
 *  1. The whole sheet as one bitmap, scaled by the compositor. It carries all
 *     motion.
 *  2. The current viewport painted at screen resolution. It is repainted when
 *     the camera settles and rides along until the view has changed too much.
 *  3. The sheet out of focus, twice: a little and a lot. A trip fades them in
 *     and out; nothing is blurred live.
 *  4. Place names, which stay the same size on screen.
 */
interface MapLayersProps {
  camera: MapCamera
  journey: Journey
  active: boolean
}

export function MapLayers({ camera, journey, active }: MapLayersProps) {
  const sharp = useRef<HTMLDivElement>(null)
  const haze = useRef<HTMLDivElement>(null)
  const sheet = useRef<HTMLCanvasElement>(null)
  const detail = useRef<HTMLCanvasElement>(null)
  const soft = useRef<HTMLCanvasElement>(null)
  const blurred = useRef<HTMLCanvasElement>(null)
  const prepare = useRef(() => {})

  useEffect(() => {
    let painter: ReturnType<typeof createPainter> | undefined
    let drawn: (View & { width: number; height: number }) | null = null
    const pixelRatio = () => Math.min(2, window.devicePixelRatio || 1)
    let requested = ''
    let settle = 0
    const wide = window.matchMedia('(min-width: 900px)').matches
    const sheetScale = wide ? 1.1 : 0.8

    const paintDetail = (view: View, aside = false) => {
      if (!painter) return
      const { width, height } = camera.viewport
      const scale = pixelRatio()
      // After a trip this view is already there; painting it again would only cost a frame.
      const wanted = [view.x, view.y, view.k, width, height, scale].map((n) => n.toFixed(3)).join()
      if (wanted === requested) return
      requested = wanted
      painter.paint({ layer: 'detail', view, width, height, scale, aside })
    }
    const repaint = () => paintDetail(camera.view)

    prepare.current = () => {
      if (painter) return
      painter = createPainter(({ layer, view, bitmap }) => {
        const canvas = { detail, soft, blurred, draft: sheet, sheet }[layer].current
        if (!canvas) return bitmap.close()
        canvas.width = bitmap.width
        canvas.height = bitmap.height
        canvas.getContext('bitmaprenderer')!.transferFromImageBitmap(bitmap)
        canvas.dataset.ready = ''
        if (layer === 'detail') {
          // It keeps the size it was painted for, even once the frame has another.
          drawn = { ...view, width: canvas.width / pixelRatio(), height: canvas.height / pixelRatio() }
          canvas.style.width = `${drawn.width}px`
          canvas.style.height = `${drawn.height}px`
          place()
        }
      })
      const whole = { ...WORLD, view: { x: WORLD.width / 2, y: WORLD.height / 2, k: 1 } }
      painter.paint({ ...whole, layer: 'draft', scale: 0.5 })
      repaint()
      painter.paint({ ...whole, layer: 'sheet', scale: sheetScale })
    }

    /** Lines the painted viewport up with wherever the camera is now. */
    const place = () => {
      const { x, y, k } = camera.view
      const { width, height } = camera.viewport
      const whole = `translate3d(${width / 2 - x * k}px, ${height / 2 - y * k}px, 0) scale(${k})`
      for (const layer of [sheet, soft, blurred]) layer.current!.style.transform = whole
      if (!drawn) return
      const canvas = detail.current!
      const ratio = k / drawn.k
      const dx = width / 2 - x * k - (drawn.width / 2 - drawn.x * drawn.k) * ratio
      const dy = height / 2 - y * k - (drawn.height / 2 - drawn.y * drawn.k) * ratio
      canvas.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${ratio})`
      if (ratio > 1.6) canvas.dataset.stale = 'near'
      else canvas.toggleAttribute('data-stale', ratio < 0.8)
    }

    const unsubscribe = camera.subscribe(() => {
      place()
      window.clearTimeout(settle)
      settle = window.setTimeout(repaint, SETTLE_DELAY)
    }, { always: true })
    // A trip announces its destination, so the close-up is ready on landing.
    const stopExpecting = camera.onExpect((view) => paintDetail(view, true))
    const later = window.setTimeout(() => prepare.current(), PREPARE_AFTER)
    return () => {
      unsubscribe()
      stopExpecting()
      window.clearTimeout(settle)
      window.clearTimeout(later)
      painter?.dispose()
    }
  }, [camera])

  useEffect(() => {
    if (active) prepare.current()
  }, [active])

  useEffect(() => {
    let shown = -1
    return journey.subscribe(({ blur }) => {
      if (blur === shown) return
      shown = blur
      const show = (element: HTMLElement | null, opacity: number) => {
        element!.style.opacity = opacity.toFixed(3)
      }
      show(soft.current, blur > 1.99 ? 0 : clamp(blur))
      show(blurred.current, clamp(blur - 1))
      // Once covered, the sharp map leaves, or its coastline would show through.
      const covered = blurred.current!.width > 0
      show(sharp.current, covered ? 1 - clamp((blur - 1) * 2.5) : 1)
      show(haze.current, clamp(blur / 2))
    })
  }, [journey])

  const size = { style: { width: WORLD.width, height: WORLD.height }, width: 0, height: 0 }
  return (
    <>
      <div className="map-layers">
        <div ref={sharp} className="map-sharp">
          <canvas ref={sheet} className="map-sheet" {...size} />
          <canvas ref={detail} className="map-detail" width={0} height={0} />
        </div>
        <canvas ref={soft} className="map-focus" {...size} />
        <canvas ref={blurred} className="map-focus" {...size} />
        <MapLabels camera={camera} />
      </div>
      <div ref={haze} className="map-haze" />
    </>
  )
}
