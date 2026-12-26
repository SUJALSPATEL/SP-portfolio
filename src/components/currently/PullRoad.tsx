import { pullNotes } from '@/content/pullNotes'
import type { Pull } from '@/content/pulls'

const RAMP = {
  // Merged: runs down into the main road. Open: on its way, not there yet.
  merged: 'M104 15H72C34 15 11 28 11 64',
  open: 'M104 15H74C48 15 36 21 31 37',
}
const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })

/**
 * Pull requests as the map would draw them: the main road is the project they
 * are for, and a merged one is a ramp that has joined it.
 */
export function PullRoad({ state, title, pulls }: { state: Pull['state']; title: string; pulls: Pull[] }) {
  if (!pulls.length) return null
  return (
    <section className="pulls" data-state={state}>
      <h3>
        {title} <span>{pulls.length}</span>
      </h3>
      <ul>
        {pulls.map(({ repo, number, title, url, date }) => (
          <li key={url}>
            {/* Edge and surface are apart, so the main road's surface can lie between them. */}
            <svg className="ramp ramp--edge" viewBox="0 0 104 64" aria-hidden>
              <path d={RAMP[state]} pathLength="1" />
            </svg>
            <svg className="ramp" viewBox="0 0 104 64" aria-hidden>
              <path d={RAMP[state]} {...(state === 'merged' && { pathLength: 1 })} />
              {state === 'open' && <path className="ramp__arrow" d="M0-9 6.600 7 0 3.600-6.600 7Z" transform="translate(28.500 45) rotate(196)" />}
            </svg>
            <a href={url} target="_blank" rel="noreferrer">
              <span className="pulls__title">{title}</span>
              {pullNotes[`${repo}#${number}`] && <span className="pulls__note">{pullNotes[`${repo}#${number}`]}</span>}
              <span className="pulls__repo">
                {repo} #{number}
              </span>
              <time dateTime={date}>{DAY.format(new Date(date))}</time>
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}
