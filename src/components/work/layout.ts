import type { Covered } from '@/map/camera'

/** The same conditions the stylesheets use to switch layouts. */
const compact = window.matchMedia('(max-width: 899px) and (min-height: 501px)')
const short = window.matchMedia('(max-height: 500px)')
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')

export const isCompactLayout = () => compact.matches
export const wantsCalm = () => reduced.matches

/** The corner of the full-screen map that holds the list of projects. */
const LIST: Covered = { left: 0, right: 285, top: 0, bottom: 490 }
export const coveredByList = () => (compact.matches || short.matches ? null : LIST)
