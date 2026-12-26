/**
 * Everything personal on the site lives here and in `projects.ts`.
 * Edit these files to change copy or links; no component needs to be touched.
 */
export const profile = {
  name: 'Sujal Patel',
  role: 'Applied AI / Product Engineering',
  availability: 'Open to AI Engineer / Inference Engineering roles',
  location: 'Bengaluru, India',
  /** Opens in Google Docs, for anyone with the link. */
  resume: 'https://docs.google.com/document/d/18Gq7X8nqzhOTwHHWm2mTlxWsaBqSCN4qGQC_jAUL_o8/edit?usp=sharing',
  intro:
    'I build AI systems people can actually use: retrieval that cites its sources, agents that remember, and the plumbing that keeps models fed with the right context.',
} as const

export type ContactId = 'github' | 'linkedin' | 'email' | 'resume'

export interface ContactLink {
  id: ContactId
  label: string
  /** The handle or address itself. */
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
  {
    id: 'resume',
    label: 'Resume',
    detail: 'Google Docs',
    purpose: 'Opens as a document in a new tab',
    href: profile.resume,
  },
]
