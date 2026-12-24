/**
 * Project content. Every statement here was checked against the public
 * repositories (README and source). Keep it that way: no invented metrics.
 *
 * `nodeId` ties a project to a junction in `src/map/roads.ts`. Move a project
 * by pointing it at a different junction.
 */
export type ProjectGlyph =
  | 'compress'
  | 'document'
  | 'memory'
  | 'book'
  | 'shield'
  | 'prompt'
  | 'diff'

export interface Project {
  id: string
  name: string
  /** Fictional neighbourhood the project sits in. */
  district: string
  glyph: ProjectGlyph
  nodeId: string
  summary: string
  problem: string
  /** The path a request takes through the system, drawn as stops on a route. */
  pipeline: readonly string[]
  details: readonly string[]
  stack: readonly string[]
  /** Optional honest note about project maturity. */
  status?: string
  repo: string
  demo?: string
}

const GITHUB = 'https://github.com/SUJALSPATEL'

export const projects: readonly Project[] = [
  {
    id: 'skimroom',
    name: 'Skimroom',
    district: 'The Narrows',
    glyph: 'compress',
    nodeId: 'skimroom',
    summary:
      'A local-first proxy that shows what AI coding agents send to a model provider, and can shrink large tool results on the way.',
    problem:
      'Coding agents push huge JSON payloads and repetitive logs into the context window, and you rarely get to see it happen.',
    pipeline: ['Agent CLI', 'Local proxy', 'Compact', 'Store original', 'Provider'],
    details: [
      'Wraps Claude Code, Codex CLI and Gemini CLI for one session without touching their config files.',
      'JSON compaction is lossless. Shortened logs keep a byte-exact original the agent can fetch back over MCP.',
      'The durable store uses content-addressed blobs, atomic writes and a cross-process lock.',
      'Observe-only by default: requests are forwarded unchanged until you opt in.',
    ],
    stack: ['TypeScript', 'Node.js', 'Model Context Protocol', 'Zod', 'Vitest'],
    status: 'Public alpha',
    repo: `${GITHUB}/Skimroom`,
  },
  {
    id: 'shade',
    name: 'Shade',
    district: 'Papermill',
    glyph: 'document',
    nodeId: 'shade',
    summary:
      'A document intelligence platform designed to turn multi-page files into Markdown, structured JSON and traceable extractions.',
    problem:
      'Document processing is slow, memory-hungry and prone to crashing. None of that should ever reach the API people depend on.',
    pipeline: ['Upload', 'API', 'Redis queue', 'Python worker', 'Artifacts'],
    details: [
      'The worker holds no database credentials. It gets its callbacks per job, which limits the damage if it is compromised.',
      'Jobs are reserved atomically and recovered on restart, so a worker dying mid-job does not lose it.',
      'Parsing reports twelve named stages back to the interface as they happen.',
      'Engines plug in behind one registry, so a new one needs no queue or runtime changes.',
    ],
    stack: ['TypeScript', 'Python', 'Next.js', 'Fastify', 'PostgreSQL', 'Redis', 'Pydantic'],
    status: 'Pipeline is real; the extraction engine is still a fixture',
    repo: `${GITHUB}/Shade`,
  },
  {
    id: 'claribb',
    name: 'Claribb',
    district: 'Observatory Hill',
    glyph: 'memory',
    nodeId: 'claribb',
    summary:
      'A multi-agent research workspace with vector memory, so what you learned in one chat is still there in the next.',
    problem:
      'Research spreads across dozens of AI conversations, and each new one starts from zero.',
    pipeline: ['Question', 'Recall', 'Explore and connect', 'Answer', 'Memory'],
    details: [
      'Recall searches stored memory first, then Explorer and Connector agents run in parallel. Critique joins in critique mode.',
      'The Explorer only goes to the web when recall confidence is low.',
      'Answers stream over server-sent events, with a live status for each agent.',
      'Concepts and relationships are extracted into an interactive knowledge graph.',
    ],
    stack: ['TypeScript', 'Next.js', 'Supabase', 'Groq', 'Cohere', 'React Flow'],
    repo: `${GITHUB}/Claribb`,
    demo: 'https://claribb-ai.vercel.app',
  },
  {
    id: 'openbooklm',
    name: 'OpenbookLM',
    district: 'Folio Quarter',
    glyph: 'book',
    nodeId: 'openbooklm',
    summary:
      'An open-source research notebook that answers only from the sources you attach, with a citation for every claim.',
    problem:
      'Chat models fill gaps with plausible text. For research, an honest “I don’t know” is worth more.',
    pipeline: ['Extract', 'Chunk', 'Embed', 'Search', 'Rerank', 'Cited answer'],
    details: [
      'Takes web pages, PDF and DOCX files, YouTube videos and pasted text.',
      'Vector search finds candidates, then a model reranks them. If reranking fails, it falls back to similarity order.',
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
    district: 'Cipher Point',
    glyph: 'shield',
    nodeId: 'lumen-ex',
    summary:
      'An offline privacy firewall for hospital data. It removes identities and keeps the clinical values.',
    problem:
      'Hospital exports mix formats and languages, and patient identities leak through names, dates and rare combinations.',
    pipeline: ['Parse', 'Detect identifiers', 'Link records', 'Pseudonymise', 'Leak scan'],
    details: [
      'Runs on a CPU with no language model and no network calls.',
      'Detects personal identifiers in English, Hindi and Hinglish.',
      'Links records only when the evidence supports a match, and abstains otherwise.',
      'Shifts dates, generalises risky fields, then scans its own output for leaks.',
    ],
    stack: ['Python', 'indic-transliteration', 'phonenumbers', 'cryptography'],
    repo: `${GITHUB}/Lumen-ex`,
  },
  {
    id: 'shell-java',
    name: 'Shell-Java',
    district: 'Pipeworks',
    glyph: 'prompt',
    nodeId: 'shell-java',
    summary: 'A Unix-style shell written from scratch in Java for the CodeCrafters shell challenge.',
    problem:
      'A shell looks simple until you have to build the quoting, pipes and background jobs yourself.',
    pipeline: ['Read line', 'Tokenise', 'Split pipes', 'Resolve PATH', 'Execute'],
    details: [
      'A hand-written tokeniser handles single and double quotes.',
      'Pipelines connect any number of stages and can mix builtins with external programs.',
      'Redirects standard output and errors, with overwrite and append.',
      'Tracks background jobs and reaps them as they finish.',
    ],
    stack: ['Java', 'Maven'],
    repo: `${GITHUB}/Shell-Java`,
  },
  {
    id: 'sarvam-ai',
    name: 'Sarvam-AI',
    district: 'Twin Piers',
    glyph: 'diff',
    nodeId: 'sarvam-ai',
    summary:
      'A playground for Sarvam’s language models that streams two of them side by side and highlights how their answers differ.',
    problem:
      'Diff tools were built for source code. On rephrased prose they produce fragments nobody can read.',
    pipeline: ['Text or voice', 'Stream', 'Assemble', 'Token diff', 'Metrics'],
    details: [
      'A custom token diff aligns phrases with sliding windows and similarity scores instead of minimal edits.',
      'Compares Sarvam’s 30B and 105B models on the same prompt.',
      'Shows live latency and tokens per second while the answer streams.',
      'Stopping a stream keeps the partial answer.',
    ],
    stack: ['TypeScript', 'React', 'Vite', 'Tailwind CSS', 'Framer Motion'],
    repo: `${GITHUB}/Sarvam-AI`,
    demo: 'https://sarvam-ai-sp.vercel.app',
  },
]
