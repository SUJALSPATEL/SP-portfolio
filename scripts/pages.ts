import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { Plugin } from 'vite'
import { pages, SITE, type Page } from '../src/content/pages.ts'

const escape = (text: string) =>
  text.replace(/[&<>"]/g, (sign) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[sign]!)

/** The page's own title, description and address, put into the built `index.html`. */
export function describe(html: string, { path, title, description }: Page) {
  const put = (pattern: RegExp, value: string) => {
    if (!pattern.test(html)) throw new Error(`index.html has nothing that matches ${pattern}`)
    html = html.replace(pattern, (_, before: string, after: string) => before + escape(value) + after)
  }
  put(/(<title>)[^<]*(<\/title>)/, title)
  put(/(<meta\s+name="description"\s+content=")[^"]*(")/, description)
  put(/(<meta\s+property="og:title"\s+content=")[^"]*(")/, title)
  put(/(<meta\s+property="og:description"\s+content=")[^"]*(")/, description)
  put(/(<meta\s+property="og:url"\s+content=")[^"]*(")/, SITE + path)
  put(/(<link\s+rel="canonical"\s+href=")[^"]*(")/, SITE + path)
  return html
}

/**
 * Writes one HTML file per address, so each can be opened and refreshed on a
 * plain file host, and says what it is to programs that do not run scripts.
 */
export function pagesPlugin(): Plugin {
  return {
    name: 'pages',
    apply: 'build',
    async writeBundle({ dir }) {
      const html = await readFile(join(dir!, 'index.html'), 'utf8')
      for (const page of pages) {
        const folder = join(dir!, page.path)
        await mkdir(folder, { recursive: true })
        await writeFile(join(folder, 'index.html'), describe(html, page))
      }
      // Any other address: the site itself, with the right status from the host.
      await writeFile(join(dir!, '404.html'), html.replace(/<link\s+rel="canonical"[^>]*>/, '<meta name="robots" content="noindex" />'))
    },
  }
}
