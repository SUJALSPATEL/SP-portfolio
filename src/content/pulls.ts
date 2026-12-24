/**
 * Pull requests to other people's projects. `pulls.json` is a snapshot, so the
 * section is complete at once and works without GitHub; `npm run pulls`
 * refreshes it. Visitors also get a live copy, see `usePulls`.
 */
export interface Pull {
  repo: string
  number: number
  title: string
  url: string
  state: 'open' | 'merged'
  /** When it was opened, or merged, as an ISO date. */
  date: string
}

export interface PullList {
  /** When GitHub was asked. */
  checked: string
  pulls: Pull[]
}

const USER = 'SUJALSPATEL'

// The user's own repositories are left out: merging into those proves little.
export const PULLS_API = `https://api.github.com/search/issues?q=author:${USER}+type:pr+-user:${USER}&sort=updated&per_page=50`
export const PULLS_PAGE = `https://github.com/search?q=is%3Apr+author%3A${USER}&type=pullrequests`

/** "feat(data-grid): support sorting" reads better as "Support sorting". */
export function plainTitle(title: string) {
  const text = title.replace(/^\w+(\([^)]*\))?!?:\s*/, '').trim() || title
  return text[0]!.toUpperCase() + text.slice(1)
}

interface SearchItem {
  number: number
  title: string
  html_url: string
  repository_url: string
  state: string
  created_at: string
  pull_request?: { merged_at?: string | null }
}

/** Turns GitHub's answer into our list, newest first. Closed, unmerged ones are dropped. */
export function readPulls(answer: unknown): Pull[] {
  const items = (answer as { items?: SearchItem[] } | null)?.items
  if (!Array.isArray(items)) return []
  return items
    .flatMap((item): Pull[] => {
      const merged = item.pull_request?.merged_at
      if (!merged && item.state !== 'open') return []
      if (!item.html_url.startsWith('https://github.com/')) return []
      return [
        {
          repo: item.repository_url.split('/repos/')[1] ?? '',
          number: item.number,
          title: plainTitle(item.title),
          url: item.html_url,
          state: merged ? 'merged' : 'open',
          date: merged || item.created_at,
        },
      ]
    })
    .sort((a, b) => b.date.localeCompare(a.date))
}
