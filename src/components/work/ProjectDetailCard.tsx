import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef } from 'react'
import { ArrowIcon, CloseIcon } from '@/components/ui/icons'
import type { Project } from '@/content/projects'
import { ProjectGlyph } from './ProjectGlyph'

interface ProjectDetailCardProps {
  project: Project | null
  onClose: () => void
}

/** Shown on arrival. Comes into focus out of the blur the camera ends in. */
export function ProjectDetailCard({ project, onClose }: ProjectDetailCardProps) {
  const calm = useReducedMotion()

  return (
    <AnimatePresence>
      {project && (
        <motion.div
          key={project.id}
          className="place-card"
          initial={calm ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 26, filter: 'blur(16px)' }}
          animate={calm ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }}
          exit={calm ? { opacity: 0 } : { opacity: 0, scale: 0.98, transition: { duration: 0.22 } }}
          transition={{ duration: calm ? 0.2 : 0.75, ease: [0.16, 1, 0.3, 1] }}
        >
          <CardBody project={project} onClose={onClose} />
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function CardBody({ project, onClose }: { project: Project; onClose: () => void }) {
  const card = useRef<HTMLElement>(null)

  useEffect(() => card.current?.focus({ preventScroll: true }), [])

  return (
    <article
      ref={card}
      className="place-card__sheet"
      role="dialog"
      aria-labelledby="place-name"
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
          <h3 id="place-name">{project.name}</h3>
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
          <a className="sign-button" href={project.demo} target="_blank" rel="noreferrer">
            Open live demo
            <ArrowIcon />
          </a>
        )}
        <a
          className={project.demo ? 'sign-button sign-button--quiet' : 'sign-button'}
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
