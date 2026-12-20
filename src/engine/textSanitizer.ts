export interface SanitizeResult {
  text: string
  warnings: string[]
  stats: {
    smartQuotesNormalized: number
    dashesNormalized: number
    controlCharsRemoved: number
    rtfTokensRemoved: number
    unsupportedChars: number
  }
}

const SMART_SINGLE = /[\u2018\u2019\u201A\u2032]/g
const SMART_DOUBLE = /[\u201C\u201D\u201E\u2033]/g
const DASHES = /[\u2013\u2014]/g
const NBSP = /\u00A0/g

function countMatches(text: string, re: RegExp): number {
  const m = text.match(re)
  return m ? m.length : 0
}

function stripRtf(input: string): { text: string; removed: number } {
  // Basic RTF detection: starts with {\rtf
  if (!input.trimStart().startsWith('{\\rtf')) return { text: input, removed: 0 }
  let removed = 0
  let out = input
  // Remove RTF header/groups and control words in a simple linear pass
  // Remove {\*...} destination groups
  out = out.replace(/\{\\\*[^{}]*\}/g, (_m) => { removed++; return '' })
  // Remove control words with optional numeric param like \fs24, \par, \u8217?
  out = out.replace(/\\u(-?\d+)\??/g, (_m, num) => {
    removed++
    const code = parseInt(num, 10)
    const cp = code < 0 ? code + 65536 : code
    if (cp >= 0 && cp <= 0x10ffff) return String.fromCodePoint(cp)
    return ''
  })
  out = out.replace(/\\[a-z]+-?\d* ?/gi, (m) => { removed++; return m.endsWith(' ') ? ' ' : '' })
  // Remove braces
  out = out.replace(/[{}]/g, () => { removed++; return '' })
  // Unescape escaped chars
  out = out.replace(/\\([\\{}])/g, '$1')
  return { text: out, removed }
}

export function sanitizeImportedText(input: string): SanitizeResult {
  const warnings: string[] = []
  const stats = {
    smartQuotesNormalized: 0,
    dashesNormalized: 0,
    controlCharsRemoved: 0,
    rtfTokensRemoved: 0,
    unsupportedChars: 0,
  }

  let text = input
  const rtf = stripRtf(text)
  text = rtf.text
  stats.rtfTokensRemoved = rtf.removed
  if (rtf.removed > 0) warnings.push(`Removed ${rtf.removed} RTF control tokens.`)

  stats.smartQuotesNormalized = countMatches(text, SMART_SINGLE) + countMatches(text, SMART_DOUBLE)
  text = text.replace(SMART_SINGLE, "'").replace(SMART_DOUBLE, '"')
  stats.dashesNormalized = countMatches(text, DASHES)
  text = text.replace(DASHES, '-')
  text = text.replace(NBSP, ' ')

  // Normalize line endings
  text = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n')

  // Remove non-printable control chars except \n and \t
  let cleaned = ''
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0
    if (ch === '\n' || ch === '\t') {
      cleaned += ch
      continue
    }
    if (code < 32 || code === 127) {
      stats.controlCharsRemoved++
      continue
    }
    cleaned += ch
  }
  text = cleaned

  // Collapse 3+ blank lines to 2
  text = text.replace(/\n{3,}/g, '\n\n')
  // Trim trailing spaces per line
  text = text.split('\n').map((l) => l.replace(/[ \t]+$/g, '')).join('\n')
  text = text.trim()

  if (stats.smartQuotesNormalized > 0) warnings.push(`Normalized ${stats.smartQuotesNormalized} smart quotes.`)
  if (stats.dashesNormalized > 0) warnings.push(`Normalized ${stats.dashesNormalized} em/en dashes.`)
  if (stats.controlCharsRemoved > 0) warnings.push(`Removed ${stats.controlCharsRemoved} control characters.`)

  return { text, warnings, stats }
}

export function splitIntoWordChunks(text: string, wordsPerChunk: number): string[] {
  const normalized = text.replace(/\s+/g, ' ').trim()
  if (!normalized) return []
  const words = normalized.split(' ')
  const chunks: string[] = []
  for (let i = 0; i < words.length; i += wordsPerChunk) {
    chunks.push(words.slice(i, i + wordsPerChunk).join(' '))
  }
  return chunks
}
