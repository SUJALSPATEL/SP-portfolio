import { ArrowIcon, PinIcon } from '@/components/ui/icons'
import { profile } from '@/content/profile'
import { goToSection } from '@/hooks/goToSection'
import { Landscape } from './Landscape'

export function LandingPage() {
  return (
    <section id="about" className="scene landing" tabIndex={-1} aria-label="About">
      <Landscape />
      <div className="landing__copy">
        <h1 className="landing__name display">{profile.name}</h1>
        <p className="landing__role">{profile.role}</p>
        <p className="landing__intro">{profile.intro}</p>
        <p className="landing__open">{profile.availability}</p>
        <div className="landing__actions">
          <button type="button" className="action" onClick={() => goToSection('work')}>
            <PinIcon className="text-[1.35em]" />
            Explore my work
          </button>
          <a className="action action--quiet" href={profile.resume} target="_blank" rel="noopener noreferrer">
            View Resume
            <ArrowIcon />
          </a>
          <button type="button" className="text-link" onClick={() => goToSection('contact')}>
            Get in touch
          </button>
        </div>
      </div>
    </section>
  )
}
