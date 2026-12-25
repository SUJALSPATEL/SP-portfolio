import { useEffect } from 'react'
import { ContactSection } from '@/components/contact/ContactSection'
import { CurrentlySection } from '@/components/currently/CurrentlySection'
import { LandingPage } from '@/components/landing/LandingPage'
import { Wayfinder } from '@/components/navigation/Wayfinder'
import { NightSky } from '@/components/sky/NightSky'
import { SkyTouch } from '@/components/sky/SkyTouch'
import { WorkExperience } from '@/components/work/WorkExperience'
import { openLinkedSection } from '@/hooks/goToSection'
import { startSmoothScroll } from '@/hooks/smoothScroll'
import { useActiveSection } from '@/hooks/useActiveSection'
import { ThemeController } from '@/theme/ThemeController'

export function App() {
  const section = useActiveSection()
  useEffect(openLinkedSection, [])
  useEffect(startSmoothScroll, [])

  return (
    <ThemeController>
      <NightSky section={section} />
      <main>
        <LandingPage />
        <WorkExperience active={section === 'work'} />
        <CurrentlySection active={section === 'currently'} near={section !== 'about'} />
        <ContactSection />
      </main>
      <SkyTouch active={section === 'about' || section === 'contact'} />
      <Wayfinder active={section} />
    </ThemeController>
  )
}
