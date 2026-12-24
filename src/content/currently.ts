/**
 * What is in progress. Like `projects.ts`, every line was checked against the
 * repositories (README, commits, npm); keep it current and keep it true.
 */
export interface CurrentProject {
  id: string
  name: string
  summary: string
  /** Where it stands right now. */
  now: string
  href: string
}

const GITHUB = 'https://github.com/SUJALSPATEL'

export const cooking: readonly CurrentProject[] = [
  {
    id: 'agent-orchestrator',
    name: 'Agent-Orchestrator',
    summary: 'Hands tasks to coding agents according to the effort and cost each one needs.',
    now: 'The Rust engine now drives Claude and Codex workers in isolated git worktrees.',
    href: `${GITHUB}/agent-orchestrator`,
  },
  {
    id: 'skimroom',
    name: 'Skimroom',
    summary: 'Shows what coding agents send to a model, and shrinks large tool results on the way.',
    now: 'In public alpha on npm, with Gemini CLI support just merged.',
    href: `${GITHUB}/Skimroom`,
  },
  {
    id: 'shade',
    name: 'Shade',
    summary: 'Turns multi-page documents into Markdown, structured JSON and traceable extractions.',
    now: 'The API and worker are in place. The extraction engine is still mocked.',
    href: `${GITHUB}/Shade`,
  },
]
