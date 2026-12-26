import { memo, useEffect, useRef } from 'react'
import type { Project } from '@/content/projects'
import type { MapCamera, View, Viewport } from '@/map/camera'
import { nodes, type NodeId } from '@/map/roads'
import { ProjectGlyph } from './ProjectGlyph'

const EDGE = 30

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
      const { covered } = camera
      const left = besidePanel && covered?.left === 0 && at.y < covered.bottom ? covered.right + 50 : EDGE
      const sx = Math.min(width - EDGE, Math.max(left, at.x))
      const sy = Math.min(height - EDGE, Math.max(EDGE, at.y))
      const outside = Math.hypot(sx - at.x, sy - at.y) > EDGE / 2
      marker.style.transform = `translate3d(${sx.toFixed(2)}px, ${sy.toFixed(2)}px, 0)`
      marker.toggleAttribute('data-outside', outside)
      // The name goes above the pin, or beside it where that would leave the frame.
      const half = project.name.length * 3.6 + 10
      const beside = sy < 84 || sx > width - half || sx < half
      marker.dataset.side = !beside ? 'top' : sx > width / 2 ? 'left' : 'right'
    }
    return camera.subscribe(place, { always: state === 'target' })
  }, [camera, project, besidePanel, state])

  return (
    <button
      ref={element}
      type="button"
      id={decorative ? undefined : `marker-${project.id}`}
      className="marker"
      data-state={state}
      data-highlighted={highlighted || undefined}
      aria-label={`${project.name}${state === 'here' ? ' (you are here)' : ''}`}
      aria-description={`On the map in ${project.district}`}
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
