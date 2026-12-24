/**
 * Everything personal on the site lives here and in `projects.ts`.
 * Edit these files to change copy or links; no component needs to be touched.
 */
export const profile = {
  name: 'Sujal Patel',
  role: 'Applied AI / Product Engineering',
  location: 'Bengaluru, India',
  intro:
    'I build AI systems people can actually use: retrieval that cites its sources, agents that remember, and the plumbing that keeps models fed with the right context.',
} as const

export type ContactId = 'github' | 'linkedin' | 'email'

export interface ContactLink {
  id: ContactId
  /** Large text on the road sign. */
  label: string
  /** Small text under the label. */
  detail: string
  /** What the visitor finds there. */
  purpose: string
  href: string
}

export const contactLinks: readonly ContactLink[] = [
  {
    id: 'github',
    label: 'GitHub',
    detail: 'SUJALSPATEL',
    purpose: 'Source for everything on the map',
    href: 'https://github.com/SUJALSPATEL',
  },
  {
    id: 'email',
    label: 'Gmail',
    detail: '4434sujal@gmail.com',
    purpose: 'The quickest way to reach me',
    href: 'mailto:4434sujal@gmail.com',
  },
  {
    id: 'linkedin',
    label: 'LinkedIn',
    detail: 'in/thatsmesp',
    purpose: 'Background and messages',
    href: 'https://www.linkedin.com/in/thatsmesp',
  },
]
