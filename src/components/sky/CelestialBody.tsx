import moon from '@/assets/scenery/moon.webp'
import { useTheme } from '@/theme/ThemeController'

/**
 * The moon is the theme toggle. Its position, light and glow are all functions
 * of `--day`: it sets behind the city, and the sun rises from the same place.
 */
export function CelestialBody() {
  const { theme, toggleTheme } = useTheme()

  return (
    <button type="button" className="orb" onClick={toggleTheme} aria-label={theme === 'dark' ? 'Switch to day' : 'Switch to night'}>
      <span className="orb__glow" aria-hidden />
      <span className="orb__disc" aria-hidden>
        <img className="orb__moon" src={moon} width="640" height="640" alt="" />
        <span className="orb__sun" />
      </span>
    </button>
  )
}
