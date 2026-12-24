/** The same condition the stylesheets use to switch to the compact layout. */
const compact = window.matchMedia('(max-width: 899px) and (min-height: 501px)')

export const isCompactLayout = () => compact.matches
