import { describe, expect, it } from 'vitest'
import { contactLinks } from '@/content/profile'
import { projects } from '@/content/projects'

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
})
