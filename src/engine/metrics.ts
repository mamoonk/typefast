export interface SessionCounts {
  correct: number
  incorrect: number
  extra: number
  backspaced: number
}

export function clamp(min: number, max: number, value: number): number {
  return Math.min(max, Math.max(min, value))
}

export function elapsedMinutes(elapsedMs: number): number {
  return Math.max(elapsedMs / 60000, 0)
}

export function rawWpm(totalTypedChars: number, elapsedMs: number): number {
  if (elapsedMs < 500) return 0
  return (totalTypedChars / 5) / elapsedMinutes(elapsedMs)
}

export function netWpm(charsInCorrectCommittedWords: number, elapsedMs: number): number {
  if (elapsedMs < 500) return 0
  return (charsInCorrectCommittedWords / 5) / elapsedMinutes(elapsedMs)
}

export function firstPassAccuracy(firstPassCorrect: number, firstPassTotal: number): number {
  if (firstPassTotal === 0) return 100
  return (firstPassCorrect / firstPassTotal) * 100
}

export function finalAccuracy(correctFinalChars: number, totalFinalChars: number): number {
  if (totalFinalChars === 0) return 100
  return (correctFinalChars / totalFinalChars) * 100
}

export function consistency(perSecondRawWpm: number[]): number {
  const n = perSecondRawWpm.length
  if (n < 2) return 0
  const mean = perSecondRawWpm.reduce((a, b) => a + b, 0) / n
  if (mean === 0) return 0
  const variance = perSecondRawWpm.reduce((sum, v) => sum + (v - mean) ** 2, 0) / n
  const stdDev = Math.sqrt(variance)
  return clamp(0, 100, Math.round(100 * (1 - stdDev / mean)))
}

/** Count chars in fully-correct committed words.
 * Words are committed by a separator (space/newline/tab) or end-of-prompt.
 * For committed words with a separator, include the separator char in the count.
 * The final word (no trailing separator) counts if fully correct.
 */
export function charsInCorrectCommittedWords(expected: string, typed: string): number {
  let count = 0
  let wordStart = 0
  for (let i = 0; i < expected.length; i++) {
    const ch = expected[i]
    const isSeparator = ch === ' ' || ch === '\n' || ch === '\t'
    if (isSeparator) {
      // word is [wordStart, i) and separator is i
      let correct = typed.length > i // must have typed separator position
      for (let j = wordStart; j <= i; j++) {
        if (j >= typed.length || typed[j] !== expected[j]) {
          correct = false
          break
        }
      }
      if (correct) count += (i - wordStart + 1)
      wordStart = i + 1
    }
  }
  // final word (no trailing separator)
  if (wordStart < expected.length) {
    let correct = typed.length >= expected.length
    for (let j = wordStart; j < expected.length; j++) {
      if (j >= typed.length || typed[j] !== expected[j]) {
        correct = false
        break
      }
    }
    // also ensure user didn't type extra chars beyond expected for this final word
    if (correct && typed.length === expected.length) {
      count += (expected.length - wordStart)
    } else if (correct && typed.length > expected.length) {
      // extra chars means final word not "clean" - do not count
      correct = false
    }
  }
  return count
}

export function round1(n: number): number {
  return Math.round(n * 10) / 10
}
