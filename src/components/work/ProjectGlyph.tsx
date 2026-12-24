import type { ReactNode } from 'react'
import type { ProjectGlyph as GlyphName } from '@/content/projects'

const GLYPHS: Record<GlyphName, ReactNode> = {
  // Two arrows squeezing a line
  compress: <path d="M12 3v5.500M9 6l3 3 3-3M12 21v-5.500M9 18l3-3 3 3M4 12h16" />,
  // Page with a scanned region
  document: <path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h3.500" />,
  // Linked nodes
  memory: (
    <>
      <circle cx="12" cy="5.500" r="2.500" />
      <circle cx="5.500" cy="17.500" r="2.500" />
      <circle cx="18.500" cy="17.500" r="2.500" />
      <path d="m10.800 7.800-4 7.300M13.200 7.800l4 7.300M8 17.500h8" />
    </>
  ),
  book: <path d="M12 6.500C10 5 7 4.500 3.500 4.800v13.400C7 18 10 18.500 12 20c2-1.500 5-2 8.500-1.800V4.800C17 4.500 14 5 12 6.500ZM12 6.500V20" />,
  shield: <path d="M12 3 4.500 5.800v5.700c0 4.500 3 7.800 7.500 9.500 4.500-1.700 7.500-5 7.500-9.500V5.800zM9 11.800l2.200 2.200L15.200 10" />,
  prompt: <path d="m5 6 6 6-6 6M13 18h6.500" />,
  // Two columns that differ by one row
  diff: <path d="M9.500 4H4v16h5.500zM20 4h-5.500v16H20zM4 9.500h5.500M14.500 14.500H20" />,
}

export function ProjectGlyph({ name, className }: { name: GlyphName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {GLYPHS[name]}
    </svg>
  )
}
