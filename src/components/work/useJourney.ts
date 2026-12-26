import { useEffect, useState } from 'react'
import type { MapCamera } from '@/map/camera'
import { Journey, type JourneyPhase } from '@/map/journey'
import { isCompactLayout, wantsCalm } from './layout'

/** Where a destination rests on screen, leaving room for its card. */
function restingOffset(camera: MapCamera) {
  const { width, height } = camera.viewport
  // On a phone the card is a sheet over the lower part, see `.place-card`.
  return isCompactLayout() ? { x: 0, y: Math.max(118, height * 0.22) * 0.68 - height / 2 } : { x: -width * 0.33, y: 0 }
}

export function useJourney(camera: MapCamera) {
  const [phase, setPhase] = useState<JourneyPhase>('idle')
  const [journey] = useState(
    () =>
      new Journey({
        camera,
        onPhase: setPhase,
        prefersReducedMotion: wantsCalm,
        // A small screen shows less of the way, so it takes less time.
        pace: () => (isCompactLayout() ? 1.25 : 1),
        restingOffset: () => restingOffset(camera),
      }),
  )

  useEffect(() => () => journey.dispose(), [journey])

  return { journey, phase }
}
