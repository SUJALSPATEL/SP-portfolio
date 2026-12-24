import { useEffect, useRef } from 'react'
import type { MapCamera } from '@/map/camera'
import type { Journey } from '@/map/journey'

/** The visitor. Points in the direction of travel. */
export function PlayerMarker({ camera, journey }: { camera: MapCamera; journey: Journey }) {
  const marker = useRef<HTMLDivElement>(null)
  const arrow = useRef<SVGSVGElement>(null)

  useEffect(() => {
    const place = () => {
      const { x, y, heading } = journey.frame.player
      const at = camera.toScreen(x, y)
      marker.current!.style.transform = `translate3d(${at.x.toFixed(2)}px, ${at.y.toFixed(2)}px, 0)`
      arrow.current!.style.transform = `rotate(${(heading + 90).toFixed(1)}deg)`
    }
    const stopCamera = camera.subscribe(place, { always: true })
    const stopJourney = journey.subscribe(place)
    return () => {
      stopCamera()
      stopJourney()
    }
  }, [camera, journey])

  return (
    <div ref={marker} className="player" aria-hidden>
      <i />
      <svg ref={arrow} viewBox="0 0 40 40">
        <path d="M20 5 31 33 20 27.500 9 33Z" />
      </svg>
    </div>
  )
}
