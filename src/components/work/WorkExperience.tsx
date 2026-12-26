import { useCallback, useEffect, useRef, useState } from 'react'
import { ExpandIcon } from '@/components/ui/icons'
import { neighbours, projects, type Project } from '@/content/projects'
import { MAP_PATH, navigate, projectPath, sectionPath, useRoute } from '@/hooks/route'
import { MapCamera } from '@/map/camera'
import { boundsOf } from '@/map/geometry'
import { nodes, START_NODE } from '@/map/roads'
import { WORLD } from '@/map/world'
import { InteractiveMap } from './InteractiveMap'
import { wantsCalm } from './layout'
import { MapControls } from './MapControls'
import { MapLegend } from './MapLegend'
import { MapPanel } from './MapPanel'
import { PlayerMarker } from './PlayerMarker'
import { ProjectDetailCard } from './ProjectDetailCard'
import { ProjectIndex } from './ProjectIndex'
import { ProjectMarker } from './ProjectMarker'
import { Rehearsal } from './Rehearsal'
import { RouteAnimator } from './RouteAnimator'
import { useFullScreen } from './useFullScreen'
import { useJourney } from './useJourney'

/** The overview always shows every place, with room for its marker. */
const places = boundsOf(Object.values(nodes))
const CONTENT = {
  minX: places.minX - 90,
  minY: places.minY - 290,
  maxX: places.maxX + 110,
  maxY: places.maxY + 90,
}
const OPENING_ZOOM = 1.7
const START_DISTRICT = 'Culver City'

/**
 * The map lives on the page as a preview. Exploring it, or opening a project,
 * takes that same map to the full screen; the address says which is the case.
 */
export function WorkExperience({ active }: { active: boolean }) {
  const [camera] = useState(() => new MapCamera(WORLD, CONTENT))
  const { journey, phase } = useJourney(camera)
  const route = useRoute()
  const selected = projects.find(({ id }) => id === route.project) ?? null
  const full = route.map || selected !== null
  const [currentId, setCurrentId] = useState<string | null>(null)
  const [highlightedId, setHighlightedId] = useState<string | null>(null)
  const stage = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const slot = useRef<HTMLDivElement>(null)
  /** Id of what should have the focus after leaving a project or the map. */
  const returnTo = useRef<string | null>(null)
  const expanded = useFullScreen({ frame, slot, camera, full })
  const travelling = phase === 'lifting' || phase === 'crossing' || phase === 'dropping'
  // The address changes before the trip begins; until then this is not that place.
  const open = phase === 'open' && journey.node === selected?.nodeId
  const here = projects.find(({ id }) => id === currentId)

  // Opening shot: start close on the visitor, pull out to the whole city.
  const opened = useRef(full)
  useEffect(() => {
    if (opened.current || wantsCalm()) return
    const [x, y] = nodes[START_NODE]
    camera.set({ x, y, k: OPENING_ZOOM })
  }, [camera])
  // Once the page has stopped scrolling here: rehearse, then pull out.
  const [rehearsing, setRehearsing] = useState(false)
  const rehearsed = useRef(false)
  useEffect(() => {
    if (!active || rehearsed.current) return
    let settled = 0
    const settle = () => {
      window.clearTimeout(settled)
      settled = window.setTimeout(() => {
        window.removeEventListener('scroll', settle)
        rehearsed.current = true
        if (!wantsCalm()) return setRehearsing(true)
        if (!opened.current) camera.set(camera.overview())
        opened.current = true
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
    if (opened.current) return
    opened.current = true
    void camera.flyTo(camera.overview(), 1600)
  }, [camera])

  const showOverview = useCallback(() => void camera.flyTo(camera.overview(), 700), [camera])
  const goToPlayer = useCallback(() => {
    const { x, y } = journey.frame.player
    void camera.flyTo({ x, y, k: Math.max(camera.view.k, 1) }, 700)
  }, [camera, journey])
  const releaseCamera = useCallback(() => journey.releaseCamera(), [journey])

  const { map: exploring, from } = route
  const select = useCallback(
    (project: Project) => navigate(projectPath(project.id), { from: exploring ? 'map' : 'page' }),
    [exploring],
  )
  /** Previous and Next: closing still leads back to where the tour began. */
  const visit = useCallback((project: Project) => navigate(projectPath(project.id), { from }), [from])
  const explore = useCallback(() => navigate(MAP_PATH), [])
  const leave = useCallback(() => navigate(sectionPath('work')), [])
  const close = useCallback(() => (from === 'map' ? navigate(MAP_PATH) : leave()), [from, leave])

  /** What the map is showing now. It follows the address, however that changed. */
  const shown = useRef<{ project: Project | null; full: boolean } | null>(null)
  useEffect(() => {
    const before = shown.current
    shown.current = { project: selected, full }
    if (full) opened.current = true
    if (before?.full !== full) setHighlightedId(null)
    if (selected) {
      if (before?.project === selected) return
      setHighlightedId(null)
      if (before) void journey.travelTo(selected.nodeId)
      else journey.arriveAt(selected.nodeId)
      return
    }
    if (!before) return
    const last = before.project
    if (last) journey.close()
    if (full && (last || !before.full)) void camera.flyTo(camera.overview(), last ? 700 : 520)
    if (full === before.full && !last) return
    returnTo.current = full
      ? last
        ? `marker-${last.id}`
        : null
      : last
        ? `pick-${last.id}`
        : 'explore-map'
    if (full && !last) stage.current?.focus({ preventScroll: true })
  }, [selected, full, camera, journey])

  // Whatever led here takes the focus back, once it is within reach again.
  useEffect(() => {
    if (open || !returnTo.current) return
    document.getElementById(returnTo.current)?.focus({ preventScroll: true })
    returnTo.current = null
  })

  useEffect(() => {
    if (open && selected) setCurrentId(selected.id)
  }, [open, selected])

  // Behind the full-screen map, the rest of the page is out of reach.
  useEffect(() => {
    if (!full) return
    const others = document.querySelectorAll<HTMLElement>('main > :not(#work), .wayfinder')
    for (const other of others) other.inert = true
    return () => {
      for (const other of others) other.inert = false
    }
  }, [full])

  useEffect(() => {
    if (!full) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return
      if (open && selected && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
        const { previous, next } = neighbours(selected.id)
        const project = event.key === 'ArrowLeft' ? previous : next
        if (project) visit(project)
        return
      }
      if (event.key !== 'Escape') return
      if (travelling) journey.skip()
      else if (selected) close()
      else leave()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [full, travelling, open, selected, close, leave, visit, journey])

  return (
    <section id="work" className="scene work" tabIndex={-1} aria-labelledby="work-title">
      <header className="work__intro" inert={full}>
        <h2 id="work-title" className="display">
          Work
        </h2>
        <p>Each project has a place in Los Angeles. Pick one and I’ll take you there.</p>
      </header>

      <div ref={slot} className="work__slot">
        <div
          ref={frame}
          className="work__frame"
          data-phase={phase}
          data-full={expanded || undefined}
          data-leaving={(expanded && !full) || undefined}
          data-rehearsing={rehearsing || undefined}
        >
          <div className="work__map" inert={open}>
            <InteractiveMap
              active={active || full}
              full={full}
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
                  state={selected?.id === project.id ? 'target' : currentId === project.id ? 'here' : 'idle'}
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
          {!full && (
            <button id="explore-map" type="button" className="action work__explore" onClick={explore}>
              <ExpandIcon />
              Explore map
            </button>
          )}
          {expanded && (
            <MapPanel
              status={
                travelling && selected
                  ? `On the way to ${selected.name}`
                  : open && selected
                    ? `You’re at ${selected.name}`
                    : 'Pick a place and I’ll take you there.'
              }
              currentId={currentId}
              travelling={travelling}
              open={open}
              onExit={leave}
              onSkip={() => journey.skip()}
              onSelect={select}
              onHighlight={setHighlightedId}
            />
          )}
          <ProjectDetailCard project={open ? selected : null} onClose={close} onVisit={visit} />
        </div>
      </div>

      <div className="work__index" inert={full}>
        <ProjectIndex currentId={currentId} onSelect={select} onHighlight={setHighlightedId} />
      </div>
    </section>
  )
}
