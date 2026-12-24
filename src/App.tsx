import { LandingPage } from '@/components/landing/LandingPage'
import { Wayfinder } from '@/components/navigation/Wayfinder'
import { NightSky } from '@/components/sky/NightSky'
import { useActiveSection } from '@/hooks/useActiveSection'
import { ThemeController } from '@/theme/ThemeController'

export function App() {
  const section = useActiveSection()

  return (
    <ThemeController>
      <NightSky section={section} />
      <main>
        <LandingPage />
        <section id="work" className="scene" tabIndex={-1} aria-label="Work" />
        <section id="contact" className="scene" tabIndex={-1} aria-label="Contact" />
      </main>
      <Wayfinder active={section} />
    </ThemeController>
  )
}
