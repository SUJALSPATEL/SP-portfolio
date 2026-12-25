import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef } from 'react'
import { ArrowIcon, CloseIcon } from '@/components/ui/icons'
import type { Project } from '@/content/projects'
import { ProjectGlyph } from './ProjectGlyph'

interface ProjectDetailCardProps {
  project: Project | null
  onClose: () => void
}

/** Shown on arrival, as the camera comes to rest and the map into focus. */
export function ProjectDetailCard({ project, onClose }: ProjectDetailCardProps) {
  const calm = useReducedMotion()

  return (
    <AnimatePresence>
      {project && (
        <motion.div
          key={project.id}
          className="place-card"
          initial={calm ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 22 }}
          animate={calm ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
          exit={calm ? { opacity: 0 } : { opacity: 0, scale: 0.98, transition: { duration: 0.22 } }}
          transition={{ duration: calm ? 0.2 : 0.6, ease: [0.16, 1, 0.3, 1] }}
        >
          <CardBody project={project} onClose={onClose} />
        </motion.div>
      )}
    </AnimatePresence>
  )
}

interface CardBodyProps {
  project: Project
  onClose?: () => void
  /** Only there to be drawn: takes no focus and is not a dialog. */
  decorative?: boolean
}

export function CardBody({ project, onClose, decorative = false }: CardBodyProps) {
  const card = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!decorative) card.current?.focus({ preventScroll: true })
  }, [decorative])

  return (
    <article
      ref={card}
      className="place-card__sheet"
      data-lenis-prevent-wheel
      {...(!decorative && { role: 'dialog', 'aria-labelledby': 'place-name' })}
      tabIndex={-1}
    >
      <button type="button" className="place-card__close" onClick={onClose}>
        <CloseIcon />
        Back to map
      </button>

      <header className="place-card__head">
        <span className="place-card__glyph">
          <ProjectGlyph name={project.glyph} />
        </span>
        <div>
          <h3 id={decorative ? undefined : 'place-name'}>{project.name}</h3>
          <p>
            {project.district}
            {project.status && <span className="place-card__status">{project.status}</span>}
          </p>
        </div>
      </header>

      <p className="place-card__summary">{project.summary}</p>

      <ol className="pipeline" aria-label="How a request moves through it">
        {project.pipeline.map((stop) => (
          <li key={stop}>{stop}</li>
        ))}
      </ol>

      <div className="place-card__columns">
        <section>
          <h4>The problem</h4>
          <p>{project.problem}</p>
          <h4>Built with</h4>
          <p>{project.stack.join(', ')}</p>
        </section>
        <section>
          <h4>How it works</h4>
          <ul>
            {project.details.map((detail) => (
              <li key={detail}>{detail}</li>
            ))}
          </ul>
        </section>
      </div>

      <footer className="place-card__links">
        {project.demo && (
          <a className="action" href={project.demo} target="_blank" rel="noreferrer">
            Open live demo
            <ArrowIcon />
          </a>
        )}
        <a
          className={project.demo ? 'action action--quiet' : 'action'}
          href={project.repo}
          target="_blank"
          rel="noreferrer"
        >
          View on GitHub
          <ArrowIcon />
        </a>
      </footer>
    </article>
  )
}
