import { describe, expect, it } from 'vitest'
import snapshot from '@/content/pulls.json'
import { pullNotes } from '@/content/pullNotes'
import { plainTitle, readPulls } from '@/content/pulls'

const item = (change: object) => ({
  number: 7,
  title: 'fix(core): stop hanging',
  html_url: 'https://github.com/a/b/pull/7',
  repository_url: 'https://api.github.com/repos/a/b',
  state: 'open',
  created_at: '2026-12-01T00:00:00Z',
  pull_request: { merged_at: null },
  ...change,
})

describe('pull requests from GitHub', () => {
  it('tells open from merged and drops the ones closed without merging', () => {
    const list = readPulls({
      items: [
        item({}),
        item({ number: 8, state: 'closed', pull_request: { merged_at: '2026-12-05T00:00:00Z' } }),
        item({ number: 9, state: 'closed' }),
      ],
    })
    expect(list.map(({ number, state }) => [number, state])).toEqual([[8, 'merged'], [7, 'open']])
    expect(list[1]).toMatchObject({ repo: 'a/b', title: 'Stop hanging', date: '2026-12-01T00:00:00Z' })
  })

  it('survives an answer that is not a list', () => {
    expect(readPulls(null)).toEqual([])
    expect(readPulls({ message: 'API rate limit exceeded' })).toEqual([])
    expect(readPulls({ items: [item({ html_url: 'javascript:alert(1)' })] })).toEqual([])
  })

  it('only strips commit prefixes from titles', () => {
    expect(plainTitle('feat(data-grid)!: support sorting')).toBe('Support sorting')
    expect(plainTitle('Add a thing: part two')).toBe('Add a thing: part two')
  })

  it('only explains pull requests that exist', () => {
    const known = snapshot.pulls.map(({ repo, number }) => `${repo}#${number}`)
    expect(known).toEqual(expect.arrayContaining(Object.keys(pullNotes)))
  })

  it('ships a snapshot with both kinds', () => {
    expect(new Set(snapshot.pulls.map(({ state }) => state))).toEqual(new Set(['open', 'merged']))
  })
})
