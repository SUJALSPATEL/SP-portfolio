/** Refreshes the pull request snapshot. Usage: npm run pulls */
import { writeFile } from 'node:fs/promises'
import { PULLS_API, readPulls } from '../src/content/pulls.ts'

const response = await fetch(PULLS_API, { headers: { accept: 'application/vnd.github+json' } })
if (!response.ok) throw new Error(`GitHub answered ${response.status}`)
const pulls = readPulls(await response.json())
if (!pulls.length) throw new Error('GitHub returned no pull requests; keeping the old snapshot')
const list = { checked: new Date().toISOString(), pulls }
await writeFile(new URL('../src/content/pulls.json', import.meta.url), `${JSON.stringify(list, null, 2)}\n`)
console.log(`${pulls.length} pull requests saved`)
