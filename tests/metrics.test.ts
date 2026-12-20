import { describe, expect, it } from 'vitest'
import { charsInCorrectCommittedWords, consistency, elapsedMinutes, finalAccuracy, firstPassAccuracy, netWpm, rawWpm } from '../src/engine/metrics'

describe('metrics', () => {
  it('guards WPM for elapsed < 500ms', () => {
    expect(rawWpm(25, 0)).toBe(0)
    expect(rawWpm(25, 499)).toBe(0)
    expect(netWpm(25, 100)).toBe(0)
  })

  it('computes raw and net WPM', () => {
    // 250 chars in 1 minute => 50 raw wpm
    expect(rawWpm(250, 60000)).toBeCloseTo(50, 5)
    // 200 correct committed chars in 1 minute => 40 net wpm
    expect(netWpm(200, 60000)).toBeCloseTo(40, 5)
  })

  it('netWpm <= rawWpm for normal input', () => {
    const raw = rawWpm(300, 60000)
    const net = netWpm(250, 60000)
    expect(net).toBeLessThanOrEqual(raw)
  })

  it('counts final word without trailing space', () => {
    const expected = 'hello world'
    const typed = 'hello world'
    expect(charsInCorrectCommittedWords(expected, typed)).toBe(11) // "hello world" length
  })

  it('counts correct words including trailing separators', () => {
    const expected = 'hi my'
    const typed = 'hi my'
    // "hi " is 3 chars committed, "my" final 2 chars
    expect(charsInCorrectCommittedWords(expected, typed)).toBe(5)
  })

  it('does not count incorrect words', () => {
    const expected = 'hi my'
    const typed = 'hx my'
    // first word wrong, final word correct => 2
    expect(charsInCorrectCommittedWords(expected, typed)).toBe(2)
  })

  it('computes first-pass accuracy', () => {
    expect(firstPassAccuracy(0, 0)).toBe(100)
    expect(firstPassAccuracy(9, 10)).toBeCloseTo(90)
  })

  it('computes final accuracy', () => {
    expect(finalAccuracy(0, 0)).toBe(100)
    expect(finalAccuracy(45, 50)).toBeCloseTo(90)
  })

  it('computes consistency', () => {
    expect(consistency([])).toBe(0)
    expect(consistency([50])).toBe(0)
    expect(consistency([60, 60, 60])).toBe(100)
    const c = consistency([40, 60, 80])
    expect(c).toBeGreaterThan(0)
    expect(c).toBeLessThan(100)
  })

  it('elapsedMinutes clamps negative to 0', () => {
    expect(elapsedMinutes(-1000)).toBe(0)
  })
})
