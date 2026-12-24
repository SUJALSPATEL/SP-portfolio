import { useEffect, useState } from 'react'

export const SECTIONS = ['about', 'work', 'currently', 'contact'] as const
export type SectionId = (typeof SECTIONS)[number]

/** Tracks which full-screen section currently owns the middle of the viewport. */
export function useActiveSection(): SectionId {
  const [active, setActive] = useState<SectionId>('about')

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(entry.target.id as SectionId)
        }
      },
      // A one-pixel band across the middle: exactly one section can match.
      { rootMargin: '-50% 0px -50% 0px' },
    )
    for (const id of SECTIONS) {
      const element = document.getElementById(id)
      if (element) observer.observe(element)
    }
    return () => observer.disconnect()
  }, [])

  return active
}
