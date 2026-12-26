import { ArrowIcon } from '@/components/ui/icons'
import { GROUPS, projects, type Project } from '@/content/projects'
import { ProjectGlyph } from './ProjectGlyph'

interface ProjectIndexProps {
  currentId: string | null
  onSelect: (project: Project) => void
  onHighlight: (id: string | null) => void
}

/** Every project with what it is, beside the map: read here, or go there. */
export function ProjectIndex({ currentId, onSelect, onHighlight }: ProjectIndexProps) {
  return (
    <>
      {GROUPS.map((group) => (
        <section key={group.id} className="index-group" aria-labelledby={`group-${group.id}`}>
          <h3 id={`group-${group.id}`} className={group.id === 'main' ? 'sr-only' : undefined}>
            {group.title}
          </h3>
          <ul>
            {projects
              .filter((project) => project.group === group.id)
              .map((project) => (
                <li
                  key={project.id}
                  className="index-row"
                  onPointerEnter={() => onHighlight(project.id)}
                  onPointerLeave={() => onHighlight(null)}
                >
                  {/* Its area is the whole row; the links below lie on top of it. */}
                  <button
                    type="button"
                    id={`pick-${project.id}`}
                    aria-current={currentId === project.id ? 'location' : undefined}
                    aria-describedby={`about-${project.id}`}
                    onClick={() => onSelect(project)}
                    onFocus={() => onHighlight(project.id)}
                    onBlur={() => onHighlight(null)}
                  >
                    <ProjectGlyph name={project.glyph} />
                    {project.name}
                  </button>
                  {project.tag && <span className="tag">{project.tag}</span>}
                  <p id={`about-${project.id}`}>
                    <b>{project.category}.</b> {project.blurb}
                  </p>
                  <div className="index-row__links">
                    <a href={project.repo} target="_blank" rel="noreferrer" aria-label={`${project.name} on GitHub`}>
                      GitHub
                      <ArrowIcon />
                    </a>
                    {project.demo && (
                      <a href={project.demo} target="_blank" rel="noreferrer" aria-label={`${project.name} demo`}>
                        Demo
                        <ArrowIcon />
                      </a>
                    )}
                  </div>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </>
  )
}
