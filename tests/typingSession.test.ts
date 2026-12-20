import { describe, expect, it } from 'vitest'
import { createTypingSession } from '../src/engine/typingSession'

describe('typingSession', () => {
  it('tracks first-pass accuracy separately from final accuracy when backspacing', () => {
    const s = createTypingSession({ prompt: 'ab', errorMode: 'standard' })
    s.handleChar('x', 1000) // wrong
    s.handleBackspace(1100)
    s.handleChar('a', 1200) // corrected
    s.handleChar('b', 1300)
    const snap = s.snapshot(1400)
    expect(snap.firstPassAccuracy).toBeCloseTo(50) // a was wrong first pass, b correct
    expect(snap.finalAccuracy).toBeCloseTo(100)
    expect(snap.states[0]).toBe('corrected')
    expect(snap.states[1]).toBe('correct')
  })

  it('stop-on-error does not advance cursor but counts first-pass miss', () => {
    const s = createTypingSession({ prompt: 'abc', errorMode: 'stop_on_error' })
    s.handleChar('a', 1000)
    const ok = s.handleChar('x', 1100) // wrong, blocked
    expect(ok).toBe(false)
    expect(s.cursor).toBe(1)
    s.handleChar('b', 1200) // accepted, but first-pass for position 1 was already evaluated as wrong
    s.handleChar('c', 1300)
    const snap = s.snapshot(1400)
    expect(snap.firstPassTotal).toBe(3) // once per prompt position
    expect(snap.firstPassCorrect).toBe(2) // 'a' and 'c' correct on first evaluation; 'b' position missed first
    expect(snap.finalAccuracy).toBeCloseTo(100)
    expect(snap.completed).toBe(true)
  })

  it('word-lock blocks space when current word has unresolved error', () => {
    const s = createTypingSession({ prompt: 'hi go', errorMode: 'word_lock' })
    s.handleChar('h', 1000)
    s.handleChar('x', 1100) // wrong i
    const spaceOk = s.handleChar(' ', 1200) // blocked
    expect(spaceOk).toBe(false)
    expect(s.cursor).toBe(2)
    // fix
    s.handleBackspace(1300)
    s.handleChar('i', 1400)
    const spaceOk2 = s.handleChar(' ', 1500)
    expect(spaceOk2).toBe(true)
    expect(s.cursor).toBe(3)
  })

  it('pause/resume excludes paused time and nulls next latency context', () => {
    const s = createTypingSession({ prompt: 'abcd', errorMode: 'standard', pauseOnBlur: true })
    s.handleChar('a', 1000)
    s.pause(2000)
    s.resume(12000) // 10s pause
    s.handleChar('b', 12100)
    const snap = s.snapshot(12200)
    // elapsed should be ~ (2000-1000) + (12200-12000) = 1200ms, not 11200ms
    expect(snap.elapsedMs).toBeLessThan(2000)
    expect(snap.elapsedMs).toBeGreaterThan(900)
  })

  it('computes net wpm for final word without trailing space', () => {
    const s = createTypingSession({ prompt: 'hello world', errorMode: 'standard' })
    let t = 1000
    for (const ch of 'hello world') {
      s.handleChar(ch, t)
      t += 200
    }
    const snap = s.snapshot(t)
    expect(snap.completed).toBe(true)
    expect(snap.netWpm).toBeGreaterThan(0)
    expect(snap.rawWpm).toBeGreaterThan(0)
    expect(snap.netWpm).toBeLessThanOrEqual(snap.rawWpm + 0.001)
  })

  it('ignores backspace when nothing typed', () => {
    const s = createTypingSession({ prompt: 'abc', errorMode: 'standard' })
    expect(s.handleBackspace(1000)).toBe(false)
  })
})
