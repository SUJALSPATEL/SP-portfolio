import type { SectionId } from '@/hooks/useActiveSection'
import { useTheme } from '@/theme/ThemeController'
import { CelestialBody } from './CelestialBody'
import { Clouds } from './Clouds'
import { ShootingStars } from './ShootingStars'
import { Stars } from './Stars'

/** Fixed sky behind the whole page. It rests while other sections cover it. */
export function NightSky({ section }: { section: SectionId }) {
  const { theme } = useTheme()
  const visible = section === 'about' || section === 'contact'

  return (
    <div className="sky daylight" data-stage={section} data-paused={!visible || undefined}>
      <div className="sky__night" />
      <div className="sky__day" />
      <div className="sky__twilight" />
      <Stars />
      <ShootingStars active={visible && theme === 'dark'} />
      <CelestialBody />
      <Clouds />
    </div>
  )
}
