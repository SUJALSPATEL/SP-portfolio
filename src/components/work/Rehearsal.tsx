import { useEffect, useRef, useState } from 'react'
import { projects } from '@/content/projects'
import { MapCamera } from '@/map/camera'
import type { Bounds } from '@/map/geometry'
import { Journey, type JourneyPhase } from '@/map/journey'
import { WORLD } from '@/map/world'
import { MapPanel } from './MapPanel'
import { PlayerMarker } from './PlayerMarker'
import { CardBody } from './ProjectDetailCard'
import { ProjectMarker } from './ProjectMarker'
import { RouteAnimator } from './RouteAnimator'

const PACE = 2.5
const [project] = projects

/**
 * A browser compiles a graphics program the first time it draws each kind of
 * shape, and holds that frame for up to half a second. So before the first real
 * trip, this runs one at high speed with the same parts, too faint to see,
 * while the map stands still. `map.css` does the same for the focus layers.
 */
export function Rehearsal({ content, onDone }: { content: Bounds; onDone: () => void }) {
  const stage = useRef<HTMLDivElement>(null)
  const [camera] = useState(() => new MapCamera(WORLD, content))
  const [phase, setPhase] = useState<JourneyPhase>('idle')
  const [journey] = useState(
    () =>
      new Journey({
        camera,
        pace: () => PACE,
        onPhase: setPhase,
        prefersReducedMotion: () => false,
        restingOffset: () => ({ x: -camera.viewport.width * 0.33, y: 0 }),
      }),
  )

  useEffect(() => {
    const { clientWidth: width, clientHeight: height } = stage.current!
    camera.resize({ width, height })
    let ended = false
    void journey.travelTo(project!.nodeId).then(() => {
      // One more moment for the card to be drawn at full size.
      if (!ended) window.setTimeout(() => !ended && onDone(), 120)
    })
    return () => {
      ended = true
      journey.dispose()
    }
  }, [camera, journey, onDone])

  return (
    <div ref={stage} className="rehearsal" data-phase={phase} inert aria-hidden>
      <RouteAnimator camera={camera} journey={journey} />
      <ProjectMarker decorative project={project!} camera={camera} state="target" highlighted={false} disabled />
      <PlayerMarker camera={camera} journey={journey} />
      <MapPanel status={`On the way to ${project!.name}`} currentId={null} travelling open={false} />
      <div className="place-card">
        <CardBody decorative project={project!} />
      </div>
    </div>
  )
}
