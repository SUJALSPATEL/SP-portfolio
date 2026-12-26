import { projects, type Project } from '@/content/projects'
import { ProjectGlyph } from './ProjectGlyph'

interface DestinationListProps {
  currentId: string | null
  disabled: boolean
  onSelect: (project: Project) => void
  onHighlight: (id: string | null) => void
}

/** Every project by name, on the full-screen map: the quick route for keyboard and touch. */
export function DestinationList({ currentId, disabled, onSelect, onHighlight }: DestinationListProps) {
  return (
    <ul className="destinations" aria-label="Projects">
      {projects.map((project) => (
        <li key={project.id}>
          <button
            type="button"
            aria-current={currentId === project.id ? 'location' : undefined}
            aria-disabled={disabled || undefined}
            onClick={() => {
              if (!disabled) onSelect(project)
            }}
            onPointerEnter={() => onHighlight(project.id)}
            onPointerLeave={() => onHighlight(null)}
            onFocus={() => onHighlight(project.id)}
            onBlur={() => onHighlight(null)}
          >
            <ProjectGlyph name={project.glyph} />
            <span>{project.name}</span>
            <small aria-hidden>{project.district}</small>
          </button>
        </li>
      ))}
    </ul>
  )
}
