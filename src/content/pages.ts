import { profile } from './profile.ts'
import { projects } from './projects.ts'

/** Where the site lives: previews and search engines need whole addresses. */
export const SITE = 'https://sujalspatel.vercel.app'

/**
 * What each address says about itself. The site uses it for the title of the
 * tab, and the build for the small HTML file that link previews and search
 * engines read (see `scripts/pages.ts`).
 */
export interface Page {
  path: string
  title: string
  description: string
}

const HOME_TITLE = `${profile.name} · ${profile.role}`

export const pages: readonly Page[] = [
  {
    path: '/',
    title: HOME_TITLE,
    description: `${profile.name} builds applied AI products: retrieval pipelines, agent systems and LLM infrastructure. Explore the work on an interactive map of Los Angeles.`,
  },
  {
    path: '/work',
    title: `Work · ${profile.name}`,
    description: `Projects by ${profile.name}, each with a place on an interactive map of Los Angeles: ${projects.map(({ name }) => name).join(', ')}.`,
  },
  {
    path: '/work/map',
    title: `Project map · ${profile.name}`,
    description: `An interactive map of Los Angeles with every project by ${profile.name}.`,
  },
  ...projects.map(({ id, name, category, summary }) => ({
    path: `/work/${id}`,
    title: `${name}: ${category} · ${profile.name}`,
    description: summary,
  })),
  {
    path: '/currently',
    title: `Currently · ${profile.name}`,
    description: `What ${profile.name} is working on now, and pull requests to other people’s projects.`,
  },
  {
    path: '/contact',
    title: `Contact · ${profile.name}`,
    description: `Get in touch with ${profile.name}: GitHub, email and LinkedIn.`,
  },
]

export const titleOf = (path: string) => (pages.find((page) => page.path === path) ?? pages[0]!).title
