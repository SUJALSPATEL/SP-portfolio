import { useCallback, useRef, useState } from 'react'
import { MapCamera } from '@/map/camera'
import { nodes, START_NODE } from '@/map/roads'
import { WORLD } from '@/map/world'
import { InteractiveMap } from './InteractiveMap'
import { MapControls } from './MapControls'

/** The part of the sheet the overview should always show. */
const CITY_BOUNDS = { minX: 330, minY: 110, maxX: 2930, maxY: 1990 }

export function WorkExperience() {
  const [camera] = useState(() => new MapCamera(WORLD, CITY_BOUNDS))
  const stage = useRef<HTMLDivElement>(null)

  const reset = useCallback(() => void camera.flyTo(camera.overview(), 900), [camera])
  const locate = useCallback(() => {
    const [x, y] = nodes[START_NODE]
    void camera.flyTo({ x, y, k: Math.max(camera.view.k, 0.9) }, 900)
  }, [camera])
  const noop = useCallback(() => {}, [])

  return (
    <section id="work" className="scene work" tabIndex={-1} aria-labelledby="work-title">
      <header className="work__header">
        <h2 id="work-title">Work</h2>
        <p>Drag to look around. Scroll to zoom.</p>
      </header>
      <div className="work__frame">
        <InteractiveMap camera={camera} stageRef={stage} onUserMove={noop} onReset={reset}>
          {null}
        </InteractiveMap>
        <MapControls camera={camera} onReset={reset} onLocate={locate} />
      </div>
    </section>
  )
}
