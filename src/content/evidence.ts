import claribb from '@/assets/projects/claribb.webp'
import openbooklm from '@/assets/projects/openbooklm.webp'
import sarvam from '@/assets/projects/sarvam-ai.webp'
import skimroom from '@/assets/projects/skimroom.webp'

/**
 * What a visitor can see for themselves: pictures of the running software, and
 * output it really produced. Nothing here is mocked up. Where there is nothing
 * to show yet, `missing` says so.
 */
export interface Evidence {
  image?: { src: string; width: number; height: number; alt: string; caption: string }
  /** How to run it, ready to copy. */
  commands?: { text: string; does: string }[]
  /** Sizes before and after, in bytes. */
  sizes?: { rows: { what: string; before: number; after: number }[]; note: string }
  /** The same record going in and coming out. */
  record?: { before: string[]; after: string[]; note: string }
  /** Something typed at a prompt, and the answers. */
  session?: { typed: string; answer?: string }[]
  sessionNote?: string
  /** Works with, and on what terms. */
  integrations?: { name: string; terms: string }[]
  links?: { label: string; href: string }[]
  /** What stands between a visitor and the demo. */
  access?: string
  missing?: string
}

export const evidence: Readonly<Record<string, Evidence>> = {
  skimroom: {
    image: {
      src: skimroom,
      width: 1280,
      height: 747,
      alt: 'Skimroom’s local dashboard: a table of requests, each marked optimized, skipped or observed, with its size and the bytes saved.',
      caption:
        'The local dashboard after 23 test requests, sent through the proxy to a stand-in provider. Requests that would not get smaller are left alone.',
    },
    commands: [
      { text: 'npm install -g skimroom@alpha', does: 'Install it (Node 22 or 24)' },
      { text: 'skimroom wrap claude', does: 'Watch one Claude Code session, changing nothing' },
      { text: 'skimroom wrap claude --optimize-tool-results', does: 'Shrink large tool results as well' },
    ],
    sizes: {
      rows: [
        { what: 'JSON, one large array', before: 48263, after: 34331 },
        { what: 'JSON, repeated records', before: 18015, after: 11662 },
        { what: 'Log that repeats itself', before: 326735, after: 1868 },
        { what: 'Stack traces', before: 40083, after: 40083 },
      ],
      note: 'Four of the 23 synthetic samples in the project’s own benchmark, run with version 0.1.0-alpha.1 on Node 24. Every original came back intact. Real sessions will differ.',
    },
    integrations: [
      { name: 'Claude Code', terms: 'with an API key or token' },
      { name: 'Codex CLI', terms: 'with an API key' },
      { name: 'Gemini CLI', terms: 'with an API key, so far tested against a stand-in' },
    ],
    links: [
      { label: 'npm package', href: 'https://www.npmjs.com/package/skimroom' },
      { label: 'Benchmarks', href: 'https://github.com/SUJALSPATEL/Skimroom/blob/main/docs/benchmarks.md' },
    ],
  },
  openbooklm: {
    image: {
      src: openbooklm,
      width: 1280,
      height: 606,
      alt: 'OpenbookLM: sources on the left, an answer with numbered citations in the middle, and the Studio tools on the right.',
      caption: 'An answer from one attached source. Each number opens the passage it came from.',
    },
    links: [
      { label: 'Watch the recording', href: 'https://drive.google.com/file/d/1gl5ohXWI2rl6GlSDiScaxr31QZqCS5V_/view' },
    ],
    access: 'The demo asks you to sign in with Google or email. The recording shows it without an account.',
  },
  'lumen-ex': {
    record: {
      before: [
        'Patient Name: Fatima Bano    Age/Sex: 52 Yrs/F',
        'UHID: SNJ/26/064508    IPD No: IPD-2026-00461',
        'Mobile: +91 84631 22585',
        'Diagnosis: Urinary tract infection, site not specified (N39.0)',
        'BP 128/85 mmHg, Pulse 64/min, SpO2 97%',
        'Fatima amma ki condition ab stable hai.',
      ],
      after: [
        'Patient Name: [REDACTED]    Age/Sex: 52 Yrs/F',
        'UHID: [REDACTED]    IPD No: [REDACTED]',
        'Mobile: [REDACTED]',
        'Diagnosis: Urinary tract infection, site not specified (N39.0)',
        'BP 128/85 mmHg, Pulse 64/min, SpO2 97%',
        '[REDACTED] ki condition ab stable hai.',
      ],
      note: 'Lines from one discharge note, before and after a real run. The patient does not exist: the whole data set is generated. In that run 140 of 200 files were released and the rest held back. It errs towards redacting too much.',
    },
    commands: [{ text: 'python main.py --input dev/input --output my_output', does: 'Run it on the practice data (set RAKSHA_SECRET first)' }],
    access: 'It is a command-line tool, so there is no demo to open.',
  },
  claribb: {
    image: {
      src: claribb,
      width: 1280,
      height: 607,
      alt: 'Claribb’s dashboard: counts of memories and sessions above a synthesis that lists connections found and research gaps.',
      caption: 'A digest across past sessions: connections it found, and gaps it noticed.',
    },
    access: 'The demo asks you to sign in first.',
  },
  'sarvam-ai': {
    image: {
      src: sarvam,
      width: 1016,
      height: 436,
      alt: 'One prompt answered by two models side by side, with added, removed and similar words in different colours and timings above.',
      caption: 'One prompt, two models. Colours mark what only one of them said.',
    },
  },
  shade: {
    missing:
      'No screenshots yet. With the engine still mocked, they would show sample output that could pass for the real thing.',
  },
  'shell-java': {
    session: [
      { typed: "echo 'single  quotes keep   spaces'", answer: 'single  quotes keep   spaces' },
      { typed: 'type echo', answer: 'echo is a shell builtin' },
      { typed: 'echo one two three | cat | wc', answer: '      1       3      15' },
      { typed: 'echo saved > note.txt' },
      { typed: 'type nosuchthing', answer: 'nosuchthing: not found' },
    ],
    sessionNote: 'A real session, typed at the compiled shell.',
  },
}
