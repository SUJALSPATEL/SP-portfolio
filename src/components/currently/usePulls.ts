import { useEffect, useState } from 'react'
import snapshot from '@/content/pulls.json'
import { PULLS_API, readPulls, type PullList } from '@/content/pulls'

const STORAGE_KEY = 'sp-pulls'
const FRESH_FOR = 15 * 60_000

function remembered(): PullList | null {
  try {
    const list = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null') as PullList | null
    return list && Date.now() - Date.parse(list.checked) < FRESH_FOR ? list : null
  } catch {
    return null
  }
}

/** Starts with the snapshot and swaps in GitHub's own answer once `wanted`. */
export function usePulls(wanted: boolean): PullList {
  const [list, setList] = useState<PullList>(() => remembered() ?? (snapshot as PullList))

  useEffect(() => {
    if (!wanted || remembered()) return
    const request = new AbortController()
    fetch(PULLS_API, { signal: request.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((answer) => {
        const pulls = readPulls(answer)
        if (!pulls.length) return
        const fresh = { checked: new Date().toISOString(), pulls }
        setList(fresh)
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(fresh))
      })
      // Offline or rate limited: the snapshot is still a true account.
      .catch(() => {})
    return () => request.abort()
  }, [wanted])

  return list
}
