import day from '@/assets/scenery/contact-day.webp'
import glitter from '@/assets/scenery/glitter.webp'
import night from '@/assets/scenery/contact-night.webp'
import { ArrowIcon } from '@/components/ui/icons'
import { contactLinks, profile } from '@/content/profile'

/** Where the city ends: Santa Monica Bay, with the moon or sun over the water. */
export function ContactSection() {
  return (
    <section id="contact" className="scene contact" tabIndex={-1} aria-labelledby="contact-title">
      <div className="bay daylight" aria-hidden>
        <img className="bay__night" src={night} width="2560" height="900" alt="" loading="lazy" decoding="async" />
        <img className="bay__day" src={day} width="2560" height="900" alt="" loading="lazy" decoding="async" />
        <div className="bay__glitter" style={{ '--glitter': `url(${glitter})` } as React.CSSProperties}>
          <i />
          <i />
        </div>
      </div>

      <div className="contact__content">
        <h2 id="contact-title" className="display">
          Get in touch
        </h2>
        <p>
          I’m in {profile.location}. Want to talk about applied AI, a project on the map, or
          something you’re building?
        </p>

        <ul className="contact-links">
          {contactLinks.map(({ id, label, detail, purpose, href }) => (
            <li key={id}>
              <a href={href} {...(href.startsWith('http') && { target: '_blank', rel: 'noreferrer' })}>
                <span className="contact-links__label">{label}</span>
                <span className="contact-links__detail">{detail}</span>
                <span className="contact-links__purpose">{purpose}</span>
                <ArrowIcon />
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
