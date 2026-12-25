import { glideTo } from './smoothScroll'
import { SECTIONS, type SectionId } from './useActiveSection'

/** Scrolls to a section, keeps the URL shareable and moves focus with the view. */
export function goToSection(id: SectionId) {
  const section = document.getElementById(id)
  if (!section) return
  if (!glideTo(section)) {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    section.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' })
  }
  section.focus({ preventScroll: true })
  history.replaceState(null, '', `#${id}`)
}

/** Honours links like /#work, which load before the sections exist. */
export function openLinkedSection() {
  const id = SECTIONS.find((section) => location.hash === `#${section}`)
  if (id) document.getElementById(id)?.scrollIntoView({ behavior: 'instant' })
}
