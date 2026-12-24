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

/**
 * Three layers, back to front:
 *  1. The whole sheet as one bitmap, scaled by the compositor. It carries all
 *     motion.
 *  2. The current viewport painted at screen resolution. It is repainted when
 *     the camera settles and rides along until the view has changed too much.
 *  3. Place names, which stay the same size on screen.
 */
interface MapLayersProps {
  camera: MapCamera
  journey: Journey
  active: boolean
}

export function MapLayers({ camera, journey, active }: MapLayersProps) {
  const layers = useRef<HTMLDivElement>(null)
  const haze = useRef<HTMLDivElement>(null)
  const sheet = useRef<HTMLCanvasElement>(null)
  const detail = useRef<HTMLCanvasElement>(null)
  const prepare = useRef(() => {})

  useEffect(() => {
    let painter: ReturnType<typeof createPainter> | undefined
    let drawn: View | null = null
    let requested = ''
    let settle = 0
    const wide = window.matchMedia('(min-width: 900px)').matches
    const sheetScale = wide ? 1.1 : 0.8

    const paintDetail = (view: View) => {
      if (!painter) return
      const { width, height } = camera.viewport
      const scale = Math.min(2, window.devicePixelRatio || 1)
      // After a trip this view is already there; painting it again would only cost a frame.
      const wanted = [view.x, view.y, view.k, width, height, scale].map((n) => n.toFixed(3)).join()
      if (wanted === requested) return
      requested = wanted
      painter.paint({ layer: 'detail', view, width, height, scale })
    }
    const repaint = () => paintDetail(camera.view)

    prepare.current = () => {
      if (painter) return
      painter = createPainter(({ layer, view, bitmap }) => {
        const canvas = layer === 'detail' ? detail.current : sheet.current
        if (!canvas) return bitmap.close()
        canvas.width = bitmap.width
        canvas.height = bitmap.height
        canvas.getContext('bitmaprenderer')!.transferFromImageBitmap(bitmap)
        canvas.dataset.ready = ''
        if (layer === 'detail') {
          drawn = view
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
      sheet.current!.style.transform = `translate3d(${width / 2 - x * k}px, ${height / 2 - y * k}px, 0) scale(${k})`
      if (!drawn) return
      const canvas = detail.current!
      const ratio = k / drawn.k
      const dx = width / 2 - x * k - (width / 2 - drawn.x * drawn.k) * ratio
      const dy = height / 2 - y * k - (height / 2 - drawn.y * drawn.k) * ratio
      canvas.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${ratio})`
      canvas.toggleAttribute('data-stale', ratio < 0.8 || ratio > 1.6)
    }

    const unsubscribe = camera.subscribe(() => {
      place()
      window.clearTimeout(settle)
      settle = window.setTimeout(repaint, SETTLE_DELAY)
    })
    // A trip announces its destination, so the close-up is ready on landing.
    const stopExpecting = camera.onExpect(paintDetail)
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
    let shown = 0
    return journey.subscribe(({ blur }) => {
      const next = Math.round(blur * 2) / 2
      if (next === shown) return
      shown = next
      // Blurring thin lines dims them; brightening makes up for it, like haze.
      const brightness = (1 + next * 0.07).toFixed(2)
      layers.current!.style.filter = next ? `blur(${next}px) brightness(${brightness})` : ''
      haze.current!.style.opacity = Math.min(1, next / 8).toFixed(3)
    })
  }, [journey])

  return (
    <>
    <div ref={layers} className="map-layers">
      <canvas
        ref={sheet}
        className="map-sheet"
        width={0}
        height={0}
        style={{ width: WORLD.width, height: WORLD.height }}
      />
      <canvas ref={detail} className="map-detail" width={0} height={0} />
      <MapLabels camera={camera} />
    </div>
    <div ref={haze} className="map-haze" />
    </>
  )
}
