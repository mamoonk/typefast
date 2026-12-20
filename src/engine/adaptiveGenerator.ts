export interface AttemptSample {
  expected: string
  isCorrect: boolean
  latencyMs: number | null
  prevChar: string | null
}

export interface KeyStats {
  attempts: number
  correct: number
  avgLatencyMs: number
  accuracy: number
}

export interface BigramStats {
  attempts: number
  correct: number
  avgLatencyMs: number
  accuracy: number
}

export interface WeaknessProfile {
  keyStats: Record<string, KeyStats>
  bigramStats: Record<string, BigramStats>
  targetLatencyMs: number
}

const DEFAULT_TARGET_LATENCY = 350
const MIN_TARGET = 120
const MAX_TARGET = 450

function clamp(min: number, max: number, v: number): number {
  return Math.min(max, Math.max(min, v))
}

export function median(values: number[]): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid]
}

export function computeTargetLatency(latenciesMs: number[]): number {
  const valid = latenciesMs.filter((v) => Number.isFinite(v) && v > 0 && v <= 3000)
  if (valid.length < 5) return DEFAULT_TARGET_LATENCY
  return clamp(MIN_TARGET, MAX_TARGET, Math.round(median(valid) * 1.35))
}

export function buildWeaknessProfile(samples: AttemptSample[]): WeaknessProfile {
  const keyAgg: Record<string, { attempts: number; correct: number; latencySum: number; latencyCount: number }> = {}
  const bigramAgg: Record<string, { attempts: number; correct: number; latencySum: number; latencyCount: number }> = {}
  const latencies: number[] = []

  for (const s of samples) {
    const key = s.expected
    const ka = keyAgg[key] ?? { attempts: 0, correct: 0, latencySum: 0, latencyCount: 0 }
    ka.attempts++
    if (s.isCorrect) ka.correct++
    if (s.latencyMs !== null && s.latencyMs > 0 && s.latencyMs <= 3000) {
      ka.latencySum += s.latencyMs
      ka.latencyCount++
      latencies.push(s.latencyMs)
    }
    keyAgg[key] = ka

    if (s.prevChar) {
      const bg = `${s.prevChar}${s.expected}`
      const ba = bigramAgg[bg] ?? { attempts: 0, correct: 0, latencySum: 0, latencyCount: 0 }
      ba.attempts++
      if (s.isCorrect) ba.correct++
      if (s.latencyMs !== null && s.latencyMs > 0 && s.latencyMs <= 3000) {
        ba.latencySum += s.latencyMs
        ba.latencyCount++
      }
      bigramAgg[bg] = ba
    }
  }

  const keyStats: Record<string, KeyStats> = {}
  for (const [k, a] of Object.entries(keyAgg)) {
    const avgLatencyMs = a.latencyCount ? a.latencySum / a.latencyCount : 0
    keyStats[k] = {
      attempts: a.attempts,
      correct: a.correct,
      avgLatencyMs,
      accuracy: a.attempts ? a.correct / a.attempts : 1,
    }
  }

  const bigramStats: Record<string, BigramStats> = {}
  for (const [k, a] of Object.entries(bigramAgg)) {
    const avgLatencyMs = a.latencyCount ? a.latencySum / a.latencyCount : 0
    bigramStats[k] = { attempts: a.attempts, correct: a.correct, avgLatencyMs, accuracy: a.attempts ? a.correct / a.attempts : 1 }
  }

  return { keyStats, bigramStats, targetLatencyMs: computeTargetLatency(latencies) }
}

export function weaknessWeight(accuracy: number, avgLatencyMs: number, targetLatencyMs: number): number {
  const clampedAccuracy = clamp(0, 1, accuracy)
  const errorPenalty = (1 - clampedAccuracy) * 4.0
  const latencyPenalty = avgLatencyMs > 0 ? Math.max(0, (avgLatencyMs / targetLatencyMs) - 1) * 1.5 : 0
  return 0.25 + errorPenalty + latencyPenalty
}

export function scoreWord(word: string, profile: WeaknessProfile): number {
  let score = 0
  for (let i = 0; i < word.length; i++) {
    const ch = word[i]
    const ks = profile.keyStats[ch]
    if (ks) score += weaknessWeight(ks.accuracy, ks.avgLatencyMs, profile.targetLatencyMs)
    if (i > 0) {
      const bg = `${word[i - 1]}${ch}`
      const bs = profile.bigramStats[bg]
      if (bs) score += weaknessWeight(bs.accuracy, bs.avgLatencyMs, profile.targetLatencyMs) * 0.75
    }
  }
  return score / Math.max(1, word.length)
}

// Deterministic PRNG (mulberry32)
export function mulberry32(seed: number): () => number {
  let t = seed >>> 0
  return () => {
    t += 0x6d2b79f5
    let r = Math.imul(t ^ (t >>> 15), t | 1)
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61)
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

export interface GenerateOptions {
  wordList: string[]
  profile: WeaknessProfile
  count: number
  seed?: number
  unlockedChars?: string[]
}

export function generateAdaptiveWords(options: GenerateOptions): string[] {
  const { wordList, profile, count, seed = 42, unlockedChars } = options
  if (wordList.length === 0 || count <= 0) return []
  const rand = mulberry32(seed)

  const filtered = unlockedChars && unlockedChars.length > 0
    ? wordList.filter((w) => [...w].every((ch) => unlockedChars.includes(ch)))
    : wordList
  const pool = filtered.length > 0 ? filtered : wordList

  const scored = pool.map((word) => ({ word, score: scoreWord(word, profile) }))
  scored.sort((a, b) => b.score - a.score || a.word.localeCompare(b.word))

  const weakPoolSize = Math.max(10, Math.floor(scored.length * 0.35))
  const weakPool = scored.slice(0, weakPoolSize)
  const anchorPool = scored.slice(Math.floor(scored.length * 0.35))

  const result: string[] = []
  for (let i = 0; i < count; i++) {
    const useWeak = rand() < 0.8 // 80% weak-targeted, 20% familiar anchors
    const source = useWeak || anchorPool.length === 0 ? weakPool : anchorPool
    const idx = Math.floor(rand() * source.length)
    result.push(source[idx].word)
  }
  return result
}

export const ADAPTIVE_UNLOCK_ORDER = [
  'e', 't', 'a', 'o', 'i', 'n', 's', 'r', 'h', 'l', 'd', 'c', 'u', 'm', 'f', 'p', 'g', 'w', 'y', 'b', 'v', 'k', 'x', 'j', 'q', 'z',
]

export function getUnlockedChars(profile: WeaknessProfile, masteryAccuracyPct = 96): string[] {
  const unlocked: string[] = ['e', 't', 'a', 'o', 'i', 'n']
  for (const ch of ADAPTIVE_UNLOCK_ORDER) {
    if (unlocked.includes(ch)) continue
    const allMastered = unlocked.every((u) => {
      const s = profile.keyStats[u]
      if (!s) return false
      return s.attempts >= 15 && (s.accuracy * 100) >= masteryAccuracyPct && (s.avgLatencyMs === 0 || s.avgLatencyMs <= profile.targetLatencyMs)
    })
    if (allMastered) unlocked.push(ch)
    else break
  }
  return unlocked
}
