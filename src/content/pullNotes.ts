/**
 * What each pull request changes, in a line, from its own description on
 * GitHub. One that is not listed here simply shows its title.
 */
export const pullNotes: Readonly<Record<string, string>> = {
  'google-gemini/gemini-cli#30929': 'Cancelling a streaming command ends it, even when a child process keeps its output open.',
  'google-gemini/gemini-cli#30927': 'Each background run gets its own log file, so a reused process ID cannot show old output.',
  'arc53/DocsGPT#3456': 'Lets you redirect an agent while it runs, or line up what it should do next.',
  'apache/beam#42002': 'Joins two event streams by time interval in native Python, and from Beam YAML.',
  'TabularisDB/tabularis#1843': 'A trailing SQL comment no longer swallows the sort and limit added after it.',
  'TabularisDB/tabularis#1764': 'Shift and click sorts the data grid by several columns.',
  'TabularisDB/tabularis#1746': 'Moves the estimator into a shared utility with its own tests.',
  'TabularisDB/tabularis#1651': 'Shows count, sum, average, minimum and maximum for the selected cells.',
  'wavefnd/Wave#1283': 'Fixes how the compiler turns a boolean into a floating-point number.',
  'arc53/DocsGPT#2961': 'Connects Supabase to DocsGPT from a ready-made preset.',
  'arc53/DocsGPT#3056': 'Connects Neon to DocsGPT from a ready-made preset.',
}
