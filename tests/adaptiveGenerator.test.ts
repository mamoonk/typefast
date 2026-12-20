import { describe, expect, it } from 'vitest'
import { buildWeaknessProfile, generateAdaptiveWords, getUnlockedChars, weaknessWeight } from '../src/engine/adaptiveGenerator'

describe('adaptiveGenerator', () => {
  it('computes weakness weight higher for low accuracy / high latency', () => {
    const strong = weaknessWeight(0.99, 200, 350)
    const weak = weaknessWeight(0.70, 700, 350)
    expect(weak).toBeGreaterThan(strong)
  })

  it('builds profile and target latency', () => {
    const samples = Array.from({ length: 20 }, (_, i) => ({
      expected: 'a',
      isCorrect: i % 5 !== 0,
      latencyMs: 250 + (i % 3) * 20,
      prevChar: 'b',
    }))
    const profile = buildWeaknessProfile(samples)
    expect(profile.keyStats['a'].attempts).toBe(20)
    expect(profile.keyStats['a'].accuracy).toBeCloseTo(0.8)
    expect(profile.targetLatencyMs).toBeGreaterThan(100)
  })

  it('generates deterministic words with seed', () => {
    const profile = buildWeaknessProfile([
      { expected: 'x', isCorrect: false, latencyMs: 600, prevChar: null },
      { expected: 'z', isCorrect: false, latencyMs: 600, prevChar: null },
    ])
    const words = ['ax', 'by', 'cz', 'dx', 'ez', 'foo', 'bar']
    const a = generateAdaptiveWords({ wordList: words, profile, count: 10, seed: 123 })
    const b = generateAdaptiveWords({ wordList: words, profile, count: 10, seed: 123 })
    expect(a).toEqual(b)
    expect(a).toHaveLength(10)
  })

  it('unlocks chars progressively', () => {
    const profile = buildWeaknessProfile([])
    const unlocked = getUnlockedChars(profile, 96)
    expect(unlocked).toContain('e')
    expect(unlocked).toContain('t')
    // without attempts, should not unlock beyond initial set
    expect(unlocked.length).toBe(6)
  })
})
