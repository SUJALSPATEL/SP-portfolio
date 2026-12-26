import { useSyncExternalStore } from 'react'
import { projects } from '@/content/projects'
import { SECTIONS, type SectionId } from './useActiveSection'

/**
 * Every view has an address, and the address decides what is open:
 *   /  /work  /currently  /contact   a section of the page
 *   /work/map                        the map on the full screen
 *   /work/<project>                  a project, open on the map
 * The build writes a small HTML file for each, so they can be opened directly.
 */
export interface Route {
  section: SectionId
  /** The map fills the screen, with no project open. */
  map: boolean
  /** Id of the project that is open. */
  project: string | null
  /** Where closing the project leads: the page, or the full-screen map. */
  from: 'page' | 'map'
}

export const MAP_PATH = '/work/map'
export const sectionPath = (id: SectionId) => (id === 'about' ? '/' : `/${id}`)
export const projectPath = (id: string) => `/work/${id}`

export function readRoute({ pathname, hash }: { pathname: string; hash: string }, state?: unknown): Route {
  const [first, place] = pathname.split('/').filter(Boolean)
  const section =
    SECTIONS.find((id) => id === first) ??
    // Links from before sections had their own address, like /#work.
    SECTIONS.find((id) => `#${id}` === hash) ??
    'about'
  const inWork = section === 'work'
  return {
    section,
    map: inWork && place === 'map',
    project: (inWork && projects.find(({ id }) => id === place)?.id) || null,
    from: (state as { from?: unknown } | null)?.from === 'map' ? 'map' : 'page',
  }
}

let route: Route | undefined
const listeners = new Set<() => void>()

const current = () => (route ??= readRoute(location, history.state))
const update = () => {
  route = undefined
  for (const listener of listeners) listener()
}

export function navigate(path: string, { replace = false, from = 'page' as Route['from'] } = {}) {
  history[replace ? 'replaceState' : 'pushState']({ from }, '', path)
  update()
}

function subscribe(listener: () => void) {
  if (!listeners.size) window.addEventListener('popstate', update)
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (!listeners.size) window.removeEventListener('popstate', update)
  }
}

export const useRoute = () => useSyncExternalStore(subscribe, current)
