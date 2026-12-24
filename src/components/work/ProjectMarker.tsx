import { memo, useEffect, useRef } from 'react'
import type { Project } from '@/content/projects'
import type { MapCamera, View, Viewport } from '@/map/camera'
import { nodes, type NodeId } from '@/map/roads'
import { hasSidePanel } from './layout'
import { ProjectGlyph } from './ProjectGlyph'

const EDGE = 30
const PANEL = 330

export type MarkerState = 'idle' | 'target' | 'here'

interface ProjectMarkerProps {
  project: Project
  camera: MapCamera
  state: MarkerState
  highlighted: boolean
  disabled: boolean
  onSelect?: (project: Project) => void
  /** Only there to be drawn: no id, so it cannot be mistaken for the real one. */
  decorative?: boolean
}

/**
 * A place on the map. Markers for places outside the view wait at the edge
 * nearest to them, so every project stays reachable at any zoom.
 */
export const ProjectMarker = memo(function ProjectMarker({
  project,
  camera,
  state,
  highlighted,
  disabled,
  onSelect,
  decorative,
}: ProjectMarkerProps) {
  const element = useRef<HTMLButtonElement>(null)

  /** The list of projects is only in the way between trips. */
  const besidePanel = !disabled && state !== 'target'

  useEffect(() => {
    const [x, y] = nodes[project.nodeId as NodeId]
    const place = (_: View, { width, height }: Viewport) => {
      const marker = element.current!
      const at = camera.toScreen(x, y)
      // Waiting pins stay clear of the panel that lists the projects.
      const left = besidePanel && hasSidePanel() ? PANEL : EDGE
      const sx = Math.min(width - EDGE, Math.max(left, at.x))
      const sy = Math.min(height - EDGE, Math.max(EDGE, at.y))
      const outside = Math.hypot(sx - at.x, sy - at.y) > EDGE / 2
      marker.style.transform = `translate3d(${sx.toFixed(2)}px, ${sy.toFixed(2)}px, 0)`
      marker.toggleAttribute('data-outside', outside)
      // Keep the hover label inside the frame.
      marker.dataset.side = sx > width - 130 ? 'left' : sx < 130 ? 'right' : 'top'
    }
    return camera.subscribe(place, { always: state === 'target' })
  }, [camera, project.nodeId, besidePanel, state])

  return (
    <button
      ref={element}
      type="button"
      id={decorative ? undefined : `marker-${project.id}`}
      className="marker"
      data-state={state}
      data-highlighted={highlighted || undefined}
      aria-label={`${project.name}, ${project.district}${state === 'here' ? ' (you are here)' : ''}`}
      aria-disabled={disabled || undefined}
      onClick={() => {
        if (!disabled) onSelect?.(project)
      }}
    >
      <span className="marker__pin">
        <ProjectGlyph name={project.glyph} className="marker__glyph" />
      </span>
      <span className="marker__label" aria-hidden>
        {project.name}
      </span>
    </button>
  )
})
