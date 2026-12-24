/** The same conditions the stylesheets use to switch layouts. */
const compact = window.matchMedia('(max-width: 899px) and (min-height: 501px)')
const short = window.matchMedia('(max-height: 500px)')

export const isCompactLayout = () => compact.matches
export const hasSidePanel = () => !compact.matches && !short.matches
