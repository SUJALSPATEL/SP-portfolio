import { memo, useEffect, useRef } from 'react'
import type { Project } from '@/content/projects'
import type { MapCamera } from '@/map/camera'
import { nodes, type NodeId } from '@/map/roads'
import { isCompactLayout } from './layout'
import { ProjectGlyph } from './ProjectGlyph'

const EDGE = 30

export type MarkerState = 'idle' | 'target' | 'here'

interface ProjectMarkerProps {
  project: Project
  camera: MapCamera
  state: MarkerState
  highlighted: boolean
  disabled: boolean
  onSelect: (project: Project) => void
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
}: ProjectMarkerProps) {
  const element = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const [x, y] = nodes[project.nodeId as NodeId]
    return camera.subscribe((_, { width, height }) => {
      const marker = element.current!
      const at = camera.toScreen(x, y)
      const sx = Math.min(width - EDGE, Math.max(EDGE, at.x))
      let sy = Math.min(height - EDGE, Math.max(EDGE, at.y))
      const outside = Math.hypot(sx - at.x, sy - at.y) > EDGE
      if (outside && !isCompactLayout()) {
        // Waiting pins stay clear of the title and the list of projects.
        if (sx < 340) sy = Math.max(sy, 150)
        if (sx < 800) sy = Math.min(sy, height - 104)
      }
      marker.style.transform = `translate3d(${sx.toFixed(2)}px, ${sy.toFixed(2)}px, 0)`
      marker.toggleAttribute('data-outside', outside)
      // Keep the hover label inside the frame.
      marker.dataset.side = sx > width - 130 ? 'left' : sx < 130 ? 'right' : 'top'
    })
  }, [camera, project.nodeId])

  return (
    <button
      ref={element}
      type="button"
      id={`marker-${project.id}`}
      className="marker"
      data-state={state}
      data-highlighted={highlighted || undefined}
      aria-label={`${project.name}, ${project.district}${state === 'here' ? ' (you are here)' : ''}`}
      aria-disabled={disabled || undefined}
      onClick={() => {
        if (!disabled) onSelect(project)
      }}
    >
      <span className="marker__pin">
        <svg viewBox="0 0 44 54" aria-hidden>
          <path d="M22 2c11 0 19 8 19 18.500C41 34 27 41 22 52 17 41 3 34 3 20.500 3 10 11 2 22 2Z" />
        </svg>
        <ProjectGlyph name={project.glyph} className="marker__glyph" />
      </span>
      <span className="marker__label" aria-hidden>
        {project.name}
      </span>
    </button>
  )
})
