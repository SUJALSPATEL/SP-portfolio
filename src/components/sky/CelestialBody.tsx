import moon from '@/assets/scenery/moon.webp'
import { useTheme } from '@/theme/ThemeController'

/**
 * The moon is the theme toggle. Its position, light and glow are all functions
 * of `--day`, so it becomes the sun while it crosses the sky.
 */
export function CelestialBody() {
  const { theme, toggleTheme } = useTheme()
  const action = theme === 'dark' ? 'Bring the day' : 'Bring back the night'

  return (
    <button type="button" className="orb" onClick={toggleTheme} aria-label={action}>
      <span className="orb__glow" aria-hidden />
      <span className="orb__disc" aria-hidden>
        <img className="orb__moon" src={moon} width="640" height="640" alt="" />
        <span className="orb__sun" />
      </span>
      <span className="orb__hint" aria-hidden>
        {action}
      </span>
    </button>
  )
}
