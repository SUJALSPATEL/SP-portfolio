import { navigate, readRoute, sectionPath } from './route'
import { glideTo } from './smoothScroll'
import type { SectionId } from './useActiveSection'

/** Scrolls to a section, keeps the URL shareable and moves focus with the view. */
export function goToSection(id: SectionId) {
  const section = document.getElementById(id)
  if (!section) return
  if (!glideTo(section)) {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    section.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' })
  }
  section.focus({ preventScroll: true })
  navigate(sectionPath(id), { replace: true })
}

/** Honours links like /work, which load before the sections exist. */
export function openLinkedSection() {
  const { section } = readRoute(location)
  if (section !== 'about') document.getElementById(section)?.scrollIntoView({ behavior: 'instant' })
  if (location.hash === `#${section}`) navigate(sectionPath(section), { replace: true })
}
