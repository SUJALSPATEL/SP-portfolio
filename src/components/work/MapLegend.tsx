import { useEffect, useRef } from 'react'
import type { MapCamera } from '@/map/camera'
import { METRES_PER_UNIT } from '@/map/world'

const LENGTHS = [0.5, 1, 2, 5, 10, 20]
const MAX_WIDTH = 210

/** A scale bar, and the part of town the visitor is in. */
export function MapLegend({ camera, place }: { camera: MapCamera; place: string }) {
  const bar = useRef<HTMLDivElement>(null)
  const readout = useRef<HTMLSpanElement>(null)

  useEffect(
    () =>
      camera.subscribe(({ k }) => {
        const pixels = (kilometres: number) => ((kilometres * 1000) / METRES_PER_UNIT) * k
        const length = LENGTHS.findLast((kilometres) => pixels(kilometres) <= MAX_WIDTH) ?? LENGTHS[0]!
        bar.current!.style.width = `${pixels(length).toFixed(1)}px`
        readout.current!.textContent = `${length} km`
      }),
    [camera],
  )

  return (
    <div className="map-legend">
      <div ref={bar} className="map-legend__scale" aria-hidden>
        <span>0</span>
        <span ref={readout} />
      </div>
      <p key={place} className="map-legend__place">
        <span className="sr-only">You are in </span>
        {place}
      </p>
    </div>
  )
}
