import { describe, expect, it } from 'vitest'
import { contactLinks } from '@/content/profile'
import { readFileSync } from 'node:fs'
import { evidence } from '@/content/evidence'
import { pages } from '@/content/pages'
import { neighbours, projects } from '@/content/projects'
import { readRoute } from '@/hooks/route'
import { describe as describePage } from '../../scripts/pages'

describe('portfolio content', () => {
  it('gives every project a unique id and place on the map', () => {
    expect(new Set(projects.map((project) => project.id)).size).toBe(projects.length)
    expect(new Set(projects.map((project) => project.nodeId)).size).toBe(projects.length)
  })

  it('only links to secure pages or email', () => {
    const links = [
      ...contactLinks.map((link) => link.href),
      ...projects.flatMap((project) => [project.repo, project.demo ?? []].flat()),
    ]
    for (const link of links) expect(link).toMatch(/^(https:\/\/|mailto:)/)
  })

  it('keeps unfinished work apart, and after the finished', () => {
    const last = projects.findLastIndex(({ group }) => group === 'main')
    expect(projects.findIndex(({ group }) => group !== 'main')).toBe(last + 1)
    expect(projects.find(({ id }) => id === 'shade')!.group).toBe('progress')
    expect(neighbours('skimroom')).toMatchObject({ previous: undefined, position: 1 })
    expect(neighbours('skimroom').next!.id).toBe('openbooklm')
  })
})

describe('addresses', () => {
  const read = (pathname: string, hash = '', state?: unknown) => readRoute({ pathname, hash }, state)

  it('names sections, the map and projects', () => {
    expect(read('/')).toEqual({ section: 'about', map: false, project: null, from: 'page' })
    expect(read('/contact').section).toBe('contact')
    expect(read('/work/map')).toMatchObject({ section: 'work', map: true, project: null })
    expect(read('/work/shade/', '', { from: 'map' })).toMatchObject({ project: 'shade', from: 'map' })
  })

  it('still understands the old hash links, and shrugs at unknown ones', () => {
    expect(read('/', '#work').section).toBe('work')
    expect(read('/work/nothing')).toMatchObject({ section: 'work', project: null })
    expect(read('/nothing/skimroom')).toMatchObject({ section: 'about', project: null })
  })

  it('gives each its own title and description', () => {
    for (const { id } of projects) expect(pages.some(({ path }) => path === `/work/${id}`)).toBe(true)
    expect(new Set(pages.map(({ title }) => title)).size).toBe(pages.length)
    const html = readFileSync('index.html', 'utf8')
    const page = describePage(html, { path: '/a', title: 'A & "B"', description: 'C <d>' })
    expect(page).toContain('<title>A &amp; &quot;B&quot;</title>')
    expect(page).toContain('og:description" content="C &lt;d&gt;"')
    expect(page).toContain('<link rel="canonical" href="https://sujalspatel.vercel.app/a"')
    expect(page).toContain('<meta property="og:url" content="https://sujalspatel.vercel.app/a"')
  })
})

describe('evidence', () => {
  it('belongs to projects, and every project shows something or says why not', () => {
    expect(Object.keys(evidence).sort()).toEqual(projects.map(({ id }) => id).sort())
    for (const { image, record, session, missing } of Object.values(evidence))
      expect(Boolean(image ?? record ?? session ?? missing)).toBe(true)
  })

  it('gives pictures their true size, so nothing moves when they load', () => {
    for (const [id, { image }] of Object.entries(evidence)) {
      if (!image) continue
      // The size in a lossy WebP header.
      const file = readFileSync(`src/assets/projects/${id}.webp`)
      expect([id, file.readUInt16LE(26) & 0x3fff, file.readUInt16LE(28) & 0x3fff]).toEqual([id, image.width, image.height])
    }
  })
})
