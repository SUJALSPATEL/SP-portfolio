import { ArrowIcon } from '@/components/ui/icons'
import { contactLinks, profile } from '@/content/profile'
import { hillsPath, treeline } from './roadsideArt'

/** Street level: the road out of the city, with each contact as an exit sign. */
export function ContactSection() {
  return (
    <section id="contact" className="scene contact" tabIndex={-1} aria-labelledby="contact-title">
      <div className="roadside daylight" aria-hidden>
        <svg viewBox="0 0 1600 200" preserveAspectRatio="xMidYMax slice">
          <path className="roadside__hills" d={hillsPath} />
          <path className="roadside__trees" d={treeline} />
        </svg>
        <div className="road">
          <div className="road__plane">
            <i className="road__dashes" />
          </div>
        </div>
      </div>

      <div className="contact__content">
        <h2 id="contact-title" className="display">
          Get in touch
        </h2>
        <p>
          I’m in {profile.location}. Want to talk about applied AI, a project on the map, or
          something you’re building? Pick a lane.
        </p>

        <div className="gantry">
          <svg className="gantry__beam" aria-hidden>
            <defs>
              <pattern id="truss" width="44" height="30" patternUnits="userSpaceOnUse">
                <path d="M0 2.500H44M0 27.500H44M0 27.500 22 2.500 44 27.500" />
              </pattern>
            </defs>
            <rect width="100%" height="30" fill="url(#truss)" />
          </svg>
          <ul>
            {contactLinks.map(({ id, label, detail, purpose, href }) => {
              const external = href.startsWith('http')
              return (
                <li key={id} data-sign={id}>
                  <a
                    className="road-sign"
                    href={href}
                    {...(external && { target: '_blank', rel: 'noreferrer' })}
                  >
                    <span className="road-sign__label">
                      {label}
                      <ArrowIcon />
                    </span>
                    <span className="road-sign__detail">{detail}</span>
                    <span className="road-sign__purpose">{purpose}</span>
                  </a>
                </li>
              )
            })}
          </ul>
        </div>
      </div>
    </section>
  )
}
