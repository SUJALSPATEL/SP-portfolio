import { useCallback, useEffect, useRef, useState } from 'react'
import { projects, type Project } from '@/content/projects'
import { MapCamera } from '@/map/camera'
import { boundsOf } from '@/map/geometry'
import { nodes, START_NODE } from '@/map/roads'
import { WORLD } from '@/map/world'
import { DestinationList } from './DestinationList'
import { InteractiveMap } from './InteractiveMap'
import { MapControls } from './MapControls'
import { MapLegend } from './MapLegend'
import { PlayerMarker } from './PlayerMarker'
import { ProjectDetailCard } from './ProjectDetailCard'
import { ProjectMarker } from './ProjectMarker'
import { Rehearsal } from './Rehearsal'
import { RouteAnimator } from './RouteAnimator'
import { useJourney } from './useJourney'

/** The overview always shows every place, with room for its marker. */
const places = boundsOf(Object.values(nodes))
const CONTENT = {
  minX: places.minX - 90,
  minY: places.minY - 190,
  maxX: places.maxX + 110,
  maxY: places.maxY + 90,
}
const OPENING_ZOOM = 1.7
const START_DISTRICT = 'Culver City'

export function WorkExperience({ active }: { active: boolean }) {
  const [camera] = useState(() => new MapCamera(WORLD, CONTENT))
  const { journey, phase } = useJourney(camera)
  const [selected, setSelected] = useState<Project | null>(null)
  const [currentId, setCurrentId] = useState<string | null>(null)
  const [highlightedId, setHighlightedId] = useState<string | null>(null)
  const stage = useRef<HTMLDivElement>(null)
  const travelling = phase === 'lifting' || phase === 'crossing' || phase === 'dropping'
  const open = phase === 'open'
  const here = projects.find(({ id }) => id === currentId)

  // Opening shot: start close on the visitor, pull out to the whole city.
  const opened = useRef(false)
  useEffect(() => {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (opened.current || calm) return
    const [x, y] = nodes[START_NODE]
    camera.set({ x, y, k: OPENING_ZOOM })
  }, [camera])
  // Once the page has stopped scrolling here: rehearse, then pull out.
  const [rehearsing, setRehearsing] = useState(false)
  useEffect(() => {
    if (!active || opened.current) return
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let settled = 0
    const settle = () => {
      window.clearTimeout(settled)
      settled = window.setTimeout(() => {
        window.removeEventListener('scroll', settle)
        opened.current = true
        if (calm) camera.set(camera.overview())
        else setRehearsing(true)
      }, 90)
    }
    settle()
    window.addEventListener('scroll', settle, { passive: true })
    return () => {
      window.removeEventListener('scroll', settle)
      window.clearTimeout(settled)
    }
  }, [active, camera])
  const pullOut = useCallback(() => {
    setRehearsing(false)
    if (camera.view.k > camera.minZoom * 1.05) void camera.flyTo(camera.overview(), 1900)
  }, [camera])

  const showOverview = useCallback(() => void camera.flyTo(camera.overview(), 900), [camera])
  const goToPlayer = useCallback(() => {
    const { x, y } = journey.frame.player
    void camera.flyTo({ x, y, k: Math.max(camera.view.k, 1) }, 900)
  }, [camera, journey])
  const releaseCamera = useCallback(() => journey.releaseCamera(), [journey])

  const select = useCallback(
    (project: Project) => {
      setSelected(project)
      setHighlightedId(null)
      void journey.travelTo(project.nodeId)
    },
    [journey],
  )

  useEffect(() => {
    if (open && selected) setCurrentId(selected.id)
  }, [open, selected])

  const close = useCallback(() => {
    const marker = selected && document.getElementById(`marker-${selected.id}`)
    journey.close()
    setSelected(null)
    showOverview()
    // The map is inert until this render commits.
    requestAnimationFrame(() => marker?.focus({ preventScroll: true }))
  }, [journey, selected, showOverview])

  useEffect(() => {
    if (!travelling && !open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (open) close()
      else journey.skip()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [travelling, open, close, journey])

  return (
    <section id="work" className="scene work" tabIndex={-1} aria-labelledby="work-title">
      <div className="work__frame" data-phase={phase} data-rehearsing={rehearsing || undefined}>
        <div className="work__map" inert={open}>
          <InteractiveMap
            active={active}
            camera={camera}
            journey={journey}
            stageRef={stage}
            onUserMove={releaseCamera}
            onReset={showOverview}
          >
            <RouteAnimator camera={camera} journey={journey} />
            {projects.map((project) => (
              <ProjectMarker
                key={project.id}
                project={project}
                camera={camera}
                state={
                  selected?.id === project.id ? 'target' : currentId === project.id ? 'here' : 'idle'
                }
                highlighted={highlightedId === project.id}
                disabled={travelling}
                onSelect={select}
              />
            ))}
            <PlayerMarker camera={camera} journey={journey} />
          </InteractiveMap>
          <MapControls camera={camera} onReset={showOverview} onLocate={goToPlayer} />
          <MapLegend camera={camera} place={here?.district ?? START_DISTRICT} />
          <p className="map-credit">
            <span>Los Angeles, map data </span>
            <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
              © OpenStreetMap contributors
            </a>
          </p>
        </div>
        {rehearsing && <Rehearsal content={CONTENT} onDone={pullOut} />}
        <ProjectDetailCard project={open ? selected : null} onClose={close} />
      </div>

      <div className="work__panel" data-phase={phase}>
        <header className="work__header">
          <h2 id="work-title">Work</h2>
          <p aria-live="polite">
            {travelling && selected
              ? `On the way to ${selected.name}`
              : open && selected
                ? `You’re at ${selected.name}`
                : 'Pick a place and I’ll take you there.'}
          </p>
          {travelling && (
            <button type="button" className="text-link" onClick={() => journey.skip()}>
              Skip ahead
            </button>
          )}
        </header>
        <div className="work__places" data-lenis-prevent-horizontal inert={open}>
          <DestinationList
            currentId={currentId}
            disabled={travelling}
            onSelect={select}
            onHighlight={setHighlightedId}
          />
        </div>
      </div>
    </section>
  )
}
