import type { CSSProperties } from 'react'
import { goToSection } from '@/hooks/goToSection'
import { sectionPath } from '@/hooks/route'
import { SECTIONS, type SectionId } from '@/hooks/useActiveSection'

const LABELS: Record<SectionId, string> = {
  about: 'About',
  work: 'Work',
  currently: 'Currently',
  contact: 'Contact',
}

/**
 * The only persistent navigation: a line with a stop per section. The arrow is the
 * same marker that represents the visitor on the map.
 */
export function Wayfinder({ active }: { active: SectionId }) {
  return (
    <nav className="wayfinder" aria-label="Sections" data-active={active} style={{ '--stop': SECTIONS.indexOf(active) } as CSSProperties}>
      <svg className="wayfinder__arrow" viewBox="0 0 24 24" aria-hidden>
        <path d="M12 3 19 20l-7-3.600L5 20Z" />
      </svg>
      {SECTIONS.map((id) => (
        <a
          key={id}
          href={sectionPath(id)}
          aria-current={active === id ? 'location' : undefined}
          onClick={(event) => {
            if (event.ctrlKey || event.metaKey || event.shiftKey) return
            event.preventDefault()
            goToSection(id)
          }}
        >
          <span>{LABELS[id]}</span>
          <i aria-hidden />
        </a>
      ))}
    </nav>
  )
}
