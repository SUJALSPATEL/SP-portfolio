/**
 * Project content. Every statement here was checked against the public
 * repositories (README and source). Keep it that way: no invented metrics.
 * The order here is the order everywhere: the list, Previous and Next.
 *
 * `nodeId` ties a project to a place on the road network. Places are listed in
 * `scripts/world/build_map.py`; re-run it after adding or moving one.
 */
export type ProjectGlyph =
  | 'compress'
  | 'document'
  | 'memory'
  | 'book'
  | 'shield'
  | 'prompt'
  | 'diff'

/** How the list is divided. Unfinished work never stands among the finished. */
export const GROUPS = [
  { id: 'main', title: 'Projects' },
  { id: 'progress', title: 'In progress' },
  { id: 'practice', title: 'Built to learn' },
] as const
export type GroupId = (typeof GROUPS)[number]['id']

export interface Project {
  id: string
  name: string
  group: GroupId
  /** The kind of engineering it is. */
  category: string
  /** One or two words on where it stands, for the list. */
  tag?: string
  /** The same in full, for its card. */
  status?: string
  /** Part of Los Angeles its marker stands in. Says nothing about the project. */
  district: string
  glyph: ProjectGlyph
  nodeId: string
  /** One line for the list. */
  blurb: string
  summary: string
  problem: string
  /** The path a request takes through the system, drawn as stops on a route. */
  pipeline: readonly string[]
  /** What was decided, and why. */
  decisions: readonly string[]
  /** How parts of it work. */
  details: readonly string[]
  stack: readonly string[]
  repo: string
  demo?: string
}

const GITHUB = 'https://github.com/SUJALSPATEL'

export const projects: readonly Project[] = [
  {
    id: 'skimroom',
    name: 'Skimroom',
    group: 'main',
    category: 'Developer tooling',
    tag: 'Public alpha',
    status: 'Public alpha on npm',
    district: 'Pasadena',
    glyph: 'compress',
    nodeId: 'skimroom',
    blurb: 'A local proxy that shows, and can shrink, what coding agents send to a model.',
    summary:
      'A local-first proxy that shows what AI coding agents send to a model provider, and can shrink large tool results on the way.',
    problem:
      'Coding agents push huge JSON payloads and repetitive logs into the context window, and you rarely get to see it happen.',
    pipeline: ['Agent CLI', 'Local proxy', 'Compact', 'Store original', 'Provider'],
    decisions: [
      'Observe-only by default: requests are forwarded unchanged until you opt in.',
      'A log is only shortened when its byte-exact original can be stored, so nothing is lost.',
      'It reports bytes, not tokens or money, because bytes are what it can measure exactly.',
    ],
    details: [
      'Wraps Claude Code, Codex CLI and Gemini CLI for one session without touching their config files.',
      'JSON compaction is lossless. The agent can fetch the original of a shortened log back over MCP.',
      'The durable store uses content-addressed blobs, atomic writes and a cross-process lock.',
    ],
    stack: ['TypeScript', 'Node.js', 'Model Context Protocol', 'Zod', 'Vitest'],
    repo: `${GITHUB}/Skimroom`,
  },
  {
    id: 'openbooklm',
    name: 'OpenbookLM',
    group: 'main',
    category: 'Retrieval (RAG)',
    district: 'Westwood',
    glyph: 'book',
    nodeId: 'openbooklm',
    blurb: 'A research notebook that answers only from your sources, and cites them.',
    summary:
      'An open-source research notebook that answers only from the sources you attach, with a citation for every claim.',
    problem:
      'Chat models fill gaps with plausible text. For research, an honest “I don’t know” is worth more.',
    pipeline: ['Extract', 'Chunk', 'Embed', 'Search', 'Rerank', 'Cited answer'],
    decisions: [
      'If the answer is not in the sources, it says so instead of filling the gap.',
      'Vector search finds candidates, then a model reranks them. If reranking fails, it falls back to similarity order.',
    ],
    details: [
      'Takes web pages, PDF and DOCX files, YouTube videos and pasted text.',
      'Citations open the exact source passage behind the claim.',
      'One click builds a mindmap, quiz, summary, report or fact-check from the same index.',
    ],
    stack: ['TypeScript', 'Next.js', 'Supabase', 'pgvector', 'Cohere', 'Gemini', 'LlamaParse'],
    repo: `${GITHUB}/OpenbookLM`,
    demo: 'https://openbook-lm.vercel.app/',
  },
  {
    id: 'lumen-ex',
    name: 'Lumen-ex',
    group: 'main',
    category: 'Privacy engineering',
    district: 'Long Beach',
    glyph: 'shield',
    nodeId: 'lumen-ex',
    blurb: 'An offline firewall that removes identities from hospital data.',
    summary:
      'An offline privacy firewall for hospital data. It removes identities and keeps the clinical values.',
    problem:
      'Hospital exports mix formats and languages, and patient identities leak through names, dates and rare combinations.',
    pipeline: ['Parse', 'Detect identifiers', 'Link records', 'Pseudonymise', 'Leak scan'],
    decisions: [
      'Runs on a CPU with no language model and no network calls, so patient data never leaves the machine.',
      'Links records only when the evidence supports a match, and abstains otherwise.',
      'Fails closed: a file that does not pass its leak scan is held back, not released.',
    ],
    details: [
      'Detects personal identifiers in English, Hindi and Hinglish.',
      'Shifts dates, generalises risky fields, then scans its own output for leaks.',
      'Reads CSV, JSON, FHIR and plain text, and keeps each file in its own format.',
    ],
    stack: ['Python', 'indic-transliteration', 'phonenumbers', 'cryptography'],
    repo: `${GITHUB}/Lumen-ex`,
  },
  {
    id: 'claribb',
    name: 'Claribb',
    group: 'main',
    category: 'Multi-agent systems',
    district: 'Los Feliz',
    glyph: 'memory',
    nodeId: 'claribb',
    blurb: 'A research workspace whose agents remember what you learned before.',
    summary:
      'A multi-agent research workspace with vector memory, so what you learned in one chat is still there in the next.',
    problem:
      'Research spreads across dozens of AI conversations, and each new one starts from zero.',
    pipeline: ['Question', 'Recall', 'Explore and connect', 'Answer', 'Memory'],
    decisions: [
      'The Explorer only goes to the web when recall confidence is low.',
      'Explorer and Connector run in parallel. Critique joins only when you ask for it.',
    ],
    details: [
      'Recall searches stored memory before any other agent starts.',
      'Answers stream over server-sent events, with a live status for each agent.',
      'Concepts and relationships are extracted into an interactive knowledge graph.',
    ],
    stack: ['TypeScript', 'Next.js', 'Supabase', 'Groq', 'Cohere', 'React Flow'],
    repo: `${GITHUB}/Claribb`,
    demo: 'https://claribb-ai.vercel.app',
  },
  {
    id: 'sarvam-ai',
    name: 'Sarvam-AI',
    group: 'main',
    category: 'LLM evaluation',
    tag: 'Unofficial',
    status: 'Independent project, not affiliated with Sarvam AI',
    district: 'Santa Monica',
    glyph: 'diff',
    nodeId: 'sarvam-ai',
    blurb: 'Two of Sarvam’s models answer side by side, with their differences marked.',
    summary:
      'A playground for Sarvam’s language models that streams two of them side by side and highlights how their answers differ.',
    problem:
      'Diff tools were built for source code. On rephrased prose they produce fragments nobody can read.',
    pipeline: ['Text or voice', 'Stream', 'Assemble', 'Token diff', 'Metrics'],
    decisions: [
      'A custom token diff aligns phrases with sliding windows and similarity scores instead of minimal edits.',
      'Stopping a stream keeps the partial answer.',
    ],
    details: [
      'Compares Sarvam’s 30B and 105B models on the same prompt.',
      'Shows live latency and tokens per second while the answer streams.',
    ],
    stack: ['TypeScript', 'React', 'Vite', 'Tailwind CSS', 'Framer Motion'],
    repo: `${GITHUB}/Sarvam-AI`,
    demo: 'https://sarvam-ai-sp.vercel.app',
  },
  {
    id: 'shade',
    name: 'Shade',
    group: 'progress',
    category: 'Document processing',
    tag: 'Engine mocked',
    status: 'In progress. The pipeline runs, but the extraction engine is still mocked',
    district: 'Downtown',
    glyph: 'document',
    nodeId: 'shade',
    blurb: 'Meant to turn long documents into Markdown and structured data.',
    summary:
      'A document intelligence platform, designed to turn multi-page files into Markdown, structured JSON and traceable extractions.',
    problem:
      'Document processing is slow, memory-hungry and prone to crashing. None of that should ever reach the API people depend on.',
    pipeline: ['Upload', 'API', 'Redis queue', 'Python worker', 'Artifacts'],
    decisions: [
      'The worker holds no database credentials. It gets its callbacks per job, which limits the damage if it is compromised.',
      'Engines plug in behind one registry, so a new one needs no queue or runtime changes.',
    ],
    details: [
      'Jobs are reserved atomically and recovered on restart, so a worker dying mid-job does not lose it.',
      'Parsing reports twelve named stages back to the interface as they happen.',
    ],
    stack: ['TypeScript', 'Python', 'Next.js', 'Fastify', 'PostgreSQL', 'Redis', 'Pydantic'],
    repo: `${GITHUB}/Shade`,
  },
  {
    id: 'shell-java',
    name: 'Shell-Java',
    group: 'practice',
    category: 'Systems programming',
    district: 'Torrance',
    glyph: 'prompt',
    nodeId: 'shell-java',
    blurb: 'A Unix-style shell written from scratch for a CodeCrafters challenge.',
    summary: 'A Unix-style shell written from scratch in Java for the CodeCrafters shell challenge.',
    problem:
      'A shell looks simple until you have to build the quoting, pipes and background jobs yourself.',
    pipeline: ['Read line', 'Tokenise', 'Split pipes', 'Resolve PATH', 'Execute'],
    decisions: [
      'One hand-written tokeniser handles single and double quotes, instead of splitting on spaces.',
    ],
    details: [
      'Pipelines connect any number of stages and can mix builtins with external programs.',
      'Redirects standard output and errors, with overwrite and append.',
      'Tracks background jobs and reaps them as they finish.',
    ],
    stack: ['Java', 'Maven'],
    repo: `${GITHUB}/Shell-Java`,
  },
]

/** The project before and after this one, in the order of the list. */
export function neighbours(id: string) {
  const at = projects.findIndex((project) => project.id === id)
  return { previous: projects[at - 1], next: projects[at + 1], position: at + 1 }
}
