import { useEffect, useState } from 'react'
import { ArrowIcon } from '@/components/ui/icons'
import { cooking } from '@/content/currently'
import { PULLS_PAGE } from '@/content/pulls'
import { PullRoad } from './PullRoad'
import { usePulls } from './usePulls'

const CHECKED = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

/** What is on the go: projects in progress, and pull requests elsewhere. */
export function CurrentlySection({ active, near }: { active: boolean; near: boolean }) {
  const { pulls, checked } = usePulls(near)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    if (active) setSeen(true)
  }, [active])

  return (
    <section
      id="currently"
      className="scene currently"
      data-seen={seen || undefined}
      tabIndex={-1}
      aria-labelledby="currently-title"
    >
      <div className="currently__cooking">
        <h2 id="currently-title" className="display">
          Currently
        </h2>
        <p className="currently__lead">What I’m cooking, and the pull requests I’ve sent to other people’s projects.</p>
        <ul className="cooking">
          {cooking.map(({ id, name, summary, now, href }) => (
            <li key={id}>
              <a href={href} target="_blank" rel="noreferrer">
                <span className="cooking__name">{name}</span>
                <ArrowIcon />
                <span className="cooking__summary">{summary}</span>
                <span className="cooking__now">{now}</span>
              </a>
            </li>
          ))}
        </ul>
      </div>

      <div className="road">
        <PullRoad state="open" title="Open pull requests" pulls={pulls.filter(({ state }) => state === 'open')} />
        <PullRoad state="merged" title="Merged" pulls={pulls.filter(({ state }) => state === 'merged').slice(0, 8)} />
        <p className="road__source">
          <a href={PULLS_PAGE} target="_blank" rel="noreferrer">
            All pull requests on GitHub
          </a>
          <span>Checked {CHECKED.format(new Date(checked))}</span>
        </p>
      </div>
    </section>
  )
}
