import type { SectionId } from './useActiveSection'

/** Scrolls to a section, keeps the URL shareable and moves focus with the view. */
export function goToSection(id: SectionId) {
  const section = document.getElementById(id)
  if (!section) return
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  section.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' })
  section.focus({ preventScroll: true })
  history.replaceState(null, '', `#${id}`)
}
