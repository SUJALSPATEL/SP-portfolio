import { useEffect, useState } from 'react'
import type { MapCamera } from '@/map/camera'
import { Journey, type JourneyPhase } from '@/map/journey'
import { isCompactLayout } from './layout'

/** Where a destination rests on screen, leaving room for its card. */
function restingOffset(camera: MapCamera) {
  const { width, height } = camera.viewport
  return isCompactLayout() ? { x: 0, y: 92 - height / 2 } : { x: -width * 0.33, y: 0 }
}

export function useJourney(camera: MapCamera) {
  const [phase, setPhase] = useState<JourneyPhase>('idle')
  const [journey] = useState(
    () =>
      new Journey({
        camera,
        onPhase: setPhase,
        prefersReducedMotion: () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        restingOffset: () => restingOffset(camera),
      }),
  )

  useEffect(() => () => journey.dispose(), [journey])

  return { journey, phase }
}
