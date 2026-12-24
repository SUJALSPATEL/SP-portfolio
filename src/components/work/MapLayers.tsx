import { useEffect, useLayoutEffect, useRef } from 'react'
import type { MapCamera, View } from '@/map/camera'
import { WORLD } from '@/map/world'
import { useTheme } from '@/theme/ThemeController'
import { MapArtwork } from './MapArtwork'
import { MapLabels } from './MapLabels'
import { rasterizeMap } from './rasterizeMap'

const SETTLE_DELAY = 130
const FADE = 900
/** Slightly longer than the sunrise and the opening title. */
const SKY_SETTLES = 3200

/**
 * Three layers, back to front:
 *  1. A fixed-size bitmap of the city, scaled by the compositor. Cheap at any
 *     zoom, so it carries all motion.
 *  2. The live SVG, exactly viewport sized. It redraws once whenever the
 *     camera settles and rides along until the view has changed too much.
 *  3. Place names, redrawn every frame because there are only a few.
 */
export function MapLayers({ camera, active }: { camera: MapCamera; active: boolean }) {
  const { theme } = useTheme()
  const canvases = useRef<(HTMLCanvasElement | null)[]>([])
  const front = useRef(0)
  const ready = useRef(false)
  /** While colours change, the live SVG hides and the bitmaps cross-fade. */
  const fading = useRef(false)
  const detail = useRef<SVGSVGElement>(null)
  const artwork = useRef<SVGGElement>(null)
  const labels = useRef<SVGGElement>(null)
  const refreshDetail = useRef(() => {})
  const onScreen = useRef(active)
  const paintNow = useRef(() => {})

  useEffect(() => {
    onScreen.current = active
    if (active) paintNow.current()
  }, [active])

  useEffect(() => {
    const svg = detail.current!
    let drawn: View | null = null
    let settle = 0

    const toTransform = ({ x, y, k }: View) => {
      const { width, height } = camera.viewport
      return `translate(${(width / 2 - x * k).toFixed(2)} ${(height / 2 - y * k).toFixed(2)}) scale(${k.toFixed(5)})`
    }
    const redraw = () => {
      if (fading.current) return
      drawn = camera.view
      artwork.current!.setAttribute('transform', toTransform(drawn))
      svg.style.transform = 'none'
      delete svg.dataset.stale
    }
    refreshDetail.current = redraw

    const unsubscribe = camera.subscribe((view, { width, height }) => {
      const { x, y, k } = view
      const move = `translate3d(${width / 2 - x * k}px, ${height / 2 - y * k}px, 0) scale(${k})`
      for (const canvas of canvases.current) if (canvas) canvas.style.transform = move

      labels.current!.setAttribute('transform', toTransform(view))
      const level = k > 0.9 ? 'near' : k > 0.3 ? 'mid' : 'far'
      if (labels.current!.dataset.detail !== level) labels.current!.dataset.detail = level

      if (!drawn || !ready.current) {
        redraw()
        return
      }
      const ratio = k / drawn.k
      if (fading.current) return
      if (ratio > 0.72 && ratio < 1.3) {
        const dx = width / 2 - x * k - (width / 2 - drawn.x * drawn.k) * ratio
        const dy = height / 2 - y * k - (height / 2 - drawn.y * drawn.k) * ratio
        svg.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${ratio})`
      } else {
        svg.dataset.stale = ''
      }
      window.clearTimeout(settle)
      settle = window.setTimeout(redraw, SETTLE_DELAY)
    })
    return () => {
      unsubscribe()
      window.clearTimeout(settle)
    }
  }, [camera])

  // Paint the back canvas in the new colours, then cross-fade to it.
  // A layout effect hides the live SVG before it can show the new palette.
  useLayoutEffect(() => {
    let current = true
    let fade: Animation | undefined
    let wait = 0
    const next = ready.current ? 1 - front.current : front.current
    const canvas = canvases.current[next]!
    const previous = canvases.current[1 - next]!

    if (ready.current) {
      fading.current = true
      detail.current!.dataset.stale = ''
    }

    // Painting the bitmap holds up a few frames. Off screen it waits its turn,
    // so the sky's own transition stays smooth.
    const turn = new Promise<void>((resolve) => {
      if (onScreen.current) return resolve()
      paintNow.current = resolve
      wait = window.setTimeout(resolve, SKY_SETTLES)
    })

    const paint = async () => {
      await turn
      if (!current) return
      const drawn = await rasterizeMap(artwork.current!, canvas, theme, () => current)
      if (!current) return
      if (!drawn) {
        fading.current = false
        refreshDetail.current()
        return
      }
      canvas.style.zIndex = '1'
      previous.style.zIndex = '0'
      if (ready.current) {
        fade = canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE, easing: 'ease' })
        await fade.finished.catch(() => {})
        if (!current) return
      }
      front.current = next
      ready.current = true
      fading.current = false
      // Release the old bitmap; only one is kept between theme changes.
      previous.width = previous.height = 0
      refreshDetail.current()
    }
    void paint()

    return () => {
      current = false
      window.clearTimeout(wait)
      fade?.cancel()
    }
  }, [theme])

  return (
    <div className="map-layers">
      <div className="map-bitmaps">
        {[0, 1].map((index) => (
          <canvas
            key={index}
            ref={(element) => {
              canvases.current[index] = element
            }}
            className="map-bitmap"
            width={0}
            height={0}
            style={{ width: WORLD.width, height: WORLD.height }}
          />
        ))}
      </div>
      <svg ref={detail} className="map-detail" aria-hidden>
        <g ref={artwork}>
          <MapArtwork />
        </g>
      </svg>
      <svg className="map-labels" aria-hidden>
        <g ref={labels}>
          <MapLabels />
        </g>
      </svg>
    </div>
  )
}
