import { describe, expect, it } from 'vitest'
import { sanitizeImportedText, splitIntoWordChunks } from '../src/engine/textSanitizer'

describe('textSanitizer', () => {
  it('normalizes smart quotes and dashes', () => {
    const r = sanitizeImportedText('“Hello”—it’s fine')
    expect(r.text).toBe('"Hello"-it\'s fine')
    expect(r.stats.smartQuotesNormalized).toBeGreaterThan(0)
    expect(r.stats.dashesNormalized).toBeGreaterThan(0)
  })

  it('strips basic RTF control tokens', () => {
    const rtf = String.raw`{\rtf1\ansi\deff0 {\fonttbl{\f0 Arial;}}\f0\fs24 Hello \b World\b0 }`
    const r = sanitizeImportedText(rtf)
    expect(r.text).toContain('Hello')
    expect(r.text).toContain('World')
    expect(r.text).not.toContain(String.raw`\rtf`)
    expect(r.text).not.toContain('{')
    expect(r.stats.rtfTokensRemoved).toBeGreaterThan(0)
  })

  it('keeps literal script text safe as plain text content', () => {
    const r = sanitizeImportedText('<script>alert(1)</script>')
    expect(r.text).toBe('<script>alert(1)</script>')
  })

  it('normalizes line endings and collapses blank lines', () => {
    const r = sanitizeImportedText('a\r\n\r\n\r\n\r\nb')
    expect(r.text).toBe('a\n\nb')
  })

  it('removes control chars but keeps tabs/newlines', () => {
    const r = sanitizeImportedText('a\tb\nc\u0007d')
    expect(r.text).toBe('a\tb\ncd')
    expect(r.stats.controlCharsRemoved).toBe(1)
  })

  it('splits into word chunks', () => {
    const chunks = splitIntoWordChunks('one two three four five', 2)
    expect(chunks).toEqual(['one two', 'three four', 'five'])
  })
})
