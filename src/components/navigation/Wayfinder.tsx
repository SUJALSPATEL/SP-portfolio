import { goToSection } from '@/hooks/goToSection'
import { SECTIONS, type SectionId } from '@/hooks/useActiveSection'

const LABELS: Record<SectionId, string> = { about: 'About', work: 'Work', contact: 'Contact' }

/**
 * The only persistent navigation: a short stretch of road with three stops.
 * The arrow is the same marker that represents the visitor on the map.
 */
export function Wayfinder({ active }: { active: SectionId }) {
  return (
    <nav className="wayfinder" aria-label="Sections" data-active={active}>
      <svg className="wayfinder__arrow" viewBox="0 0 24 24" aria-hidden>
        <path d="M12 2.500 20 21l-8-4.200L4 21Z" />
      </svg>
      {SECTIONS.map((id) => (
        <a
          key={id}
          href={`#${id}`}
          aria-current={active === id ? 'location' : undefined}
          onClick={(event) => {
            event.preventDefault()
            goToSection(id)
          }}
        >
          <i aria-hidden />
          {LABELS[id]}
        </a>
      ))}
    </nav>
  )
}
