import { useEffect, useRef } from 'react'
import type { MapCamera } from '@/map/camera'
import { toPath, type MeasuredLine } from '@/map/geometry'
import type { Journey } from '@/map/journey'

/** Line widths in screen pixels, so the route reads the same at every zoom. */
const WIDTHS = [15, 9, 2.6]

/**
 * Draws the planned route on top of the streets. It grows out from the
 * visitor while plotting and is used up behind them while driving.
 */
export function RouteAnimator({ camera, journey }: { camera: MapCamera; journey: Journey }) {
  const group = useRef<SVGGElement>(null)

  useEffect(() => {
    const element = group.current!
    const paths = [...element.children] as SVGPathElement[]
    let drawn: MeasuredLine | null = null

    const stopJourney = journey.subscribe(({ route }) => {
      element.style.display = route && route.end - route.start > 1 ? '' : 'none'
      if (!route) return
      if (route.line !== drawn) {
        drawn = route.line
        const d = toPath(route.line.points)
        for (const path of paths) path.setAttribute('d', d)
      }
      const dash = `${(route.end - route.start).toFixed(1)} ${(route.line.total * 2).toFixed(1)}`
      for (const path of paths) {
        path.style.strokeDasharray = dash
        path.style.strokeDashoffset = (-route.start).toFixed(1)
      }
    })
    const stopCamera = camera.subscribe(({ x, y, k }, { width, height }) => {
      element.setAttribute(
        'transform',
        `translate(${(width / 2 - x * k).toFixed(2)} ${(height / 2 - y * k).toFixed(2)}) scale(${k.toFixed(5)})`,
      )
      paths.forEach((path, index) => {
        path.style.strokeWidth = (WIDTHS[index]! / k).toFixed(2)
      })
    })
    return () => {
      stopJourney()
      stopCamera()
    }
  }, [camera, journey])

  return (
    <svg className="route" aria-hidden>
      <g ref={group}>
        <path className="route__casing" />
        <path className="route__line" />
        <path className="route__shine" />
      </g>
    </svg>
  )
}
