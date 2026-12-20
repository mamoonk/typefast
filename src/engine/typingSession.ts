import { charsInCorrectCommittedWords, consistency, finalAccuracy, firstPassAccuracy, netWpm, rawWpm } from './metrics'

export type ErrorMode = 'standard' | 'stop_on_error' | 'word_lock'
export type CharState = 'untyped' | 'correct' | 'corrected' | 'incorrect' | 'extra'

export type ReplayTuple = [number, string, string, boolean, boolean]

export interface SessionCounts {
  correct: number
  incorrect: number
  extra: number
  backspaced: number
}

export interface SessionSnapshot {
  started: boolean
  completed: boolean
  prompt: string
  typed: string[] // per position typed char (for expected positions)
  states: CharState[]
  cursor: number
  counts: SessionCounts
  firstPassCorrect: number
  firstPassTotal: number
  elapsedMs: number
  netWpm: number
  rawWpm: number
  firstPassAccuracy: number
  finalAccuracy: number
  consistency: number
  perSecondWpm: number[]
  perSecondRaw: number[]
  perSecondErrors: number[]
  replayLog: ReplayTuple[]
  weakKeys: string[]
}

interface InternalState {
  prompt: string
  errorMode: ErrorMode
  typed: (string | null)[]
  states: CharState[]
  everIncorrect: boolean[] // for corrected tracking
  firstPassEvaluated: boolean[]
  cursor: number
  startedAt: number | null
  endedAt: number | null
  pausedAccumMs: number
  pauseStartedAt: number | null
  lastKeyAt: number | null
  totalTypedChars: number
  counts: SessionCounts
  firstPassCorrect: number
  firstPassTotal: number
  replayLog: ReplayTuple[]
  perSecondBuckets: Map<number, { typed: number; correctCommittedChars: number; errors: number }>
  // For net wpm over time we approximate by recomputing at second boundaries based on typed buffer
}

export interface KeyInput {
  char: string
  nowMs: number // performance.now()
  expectedChar?: string | null // for layout emulation context; not required
}

export interface SessionOptions {
  prompt: string
  errorMode: ErrorMode
  pauseOnBlur?: boolean
}

export function createTypingSession(options: SessionOptions): TypingSessionEngine {
  return new TypingSessionEngine(options)
}

export class TypingSessionEngine {
  private s: InternalState
  private readonly pauseOnBlur: boolean

  constructor(options: SessionOptions) {
    this.pauseOnBlur = options.pauseOnBlur ?? true
    this.s = this.initialState(options.prompt, options.errorMode)
  }

  private initialState(prompt: string, errorMode: ErrorMode): InternalState {
    const n = prompt.length
    return {
      prompt,
      errorMode,
      typed: Array<string | null>(n).fill(null),
      states: Array<CharState>(n).fill('untyped'),
      everIncorrect: Array<boolean>(n).fill(false),
      firstPassEvaluated: Array<boolean>(n).fill(false),
      cursor: 0,
      startedAt: null,
      endedAt: null,
      pausedAccumMs: 0,
      pauseStartedAt: null,
      lastKeyAt: null,
      totalTypedChars: 0,
      counts: { correct: 0, incorrect: 0, extra: 0, backspaced: 0 },
      firstPassCorrect: 0,
      firstPassTotal: 0,
      replayLog: [],
      perSecondBuckets: new Map(),
    }
  }

  reset(nowMs?: number): void {
    void nowMs
    this.s = this.initialState(this.s.prompt, this.s.errorMode)
  }

  get started(): boolean { return this.s.startedAt !== null }
  get completed(): boolean { return this.s.endedAt !== null }
  get cursor(): number { return this.s.cursor }
  get prompt(): string { return this.s.prompt }

  elapsedMs(nowMs: number): number {
    if (this.s.startedAt === null) return 0
    const end = this.s.endedAt ?? nowMs
    let paused = this.s.pausedAccumMs
    if (this.s.pauseStartedAt !== null) {
      paused += Math.max(0, end - this.s.pauseStartedAt)
    }
    return Math.max(0, end - this.s.startedAt - paused)
  }

  pause(nowMs: number): void {
    if (!this.pauseOnBlur) return
    if (this.s.startedAt === null || this.s.endedAt !== null) return
    if (this.s.pauseStartedAt !== null) return
    this.s.pauseStartedAt = nowMs
  }

  resume(nowMs: number): void {
    if (this.s.pauseStartedAt === null) return
    this.s.pausedAccumMs += Math.max(0, nowMs - this.s.pauseStartedAt)
    this.s.pauseStartedAt = null
    // next keystroke should have null latency; mark by clearing lastKeyAt
    this.s.lastKeyAt = null
  }

  private ensureStarted(nowMs: number): void {
    if (this.s.startedAt === null) this.s.startedAt = nowMs
  }

  private recordBucket(nowMs: number, typedDelta: number, errorDelta: number): void {
    if (this.s.startedAt === null) return
    const sec = Math.floor(this.elapsedMs(nowMs) / 1000)
    const b = this.s.perSecondBuckets.get(sec) ?? { typed: 0, correctCommittedChars: 0, errors: 0 }
    b.typed += typedDelta
    b.errors += errorDelta
    // recompute correct committed chars snapshot for this second
    b.correctCommittedChars = charsInCorrectCommittedWords(this.s.prompt, this.typedString())
    this.s.perSecondBuckets.set(sec, b)
  }

  private typedString(): string {
    let out = ''
    for (let i = 0; i < this.s.typed.length; i++) {
      const v = this.s.typed[i]
      if (v === null) break
      out += v
    }
    return out
  }

  private currentWordHasError(): boolean {
    // find word boundaries around cursor
    let start = this.s.cursor
    while (start > 0 && !this.isSeparator(this.s.prompt[start - 1])) start--
    let end = start
    while (end < this.s.prompt.length && !this.isSeparator(this.s.prompt[end])) end++
    for (let i = start; i < Math.min(end, this.s.cursor); i++) {
      if (this.s.states[i] === 'incorrect' || this.s.states[i] === 'extra') return true
      if (this.s.typed[i] !== null && this.s.typed[i] !== this.s.prompt[i]) return true
    }
    // also if cursor is inside word and current pos is wrong
    if (this.s.cursor < end && this.s.states[this.s.cursor] === 'incorrect') return true
    return false
  }

  private isSeparator(ch: string | undefined): boolean {
    return ch === ' ' || ch === '\n' || ch === '\t'
  }

  handleBackspace(nowMs: number): boolean {
    if (this.s.endedAt !== null) return false
    if (this.s.startedAt === null) return false
    if (this.s.cursor <= 0) return false
    this.ensureStarted(nowMs)
    const prev = this.s.cursor - 1
    this.s.cursor = prev
    this.s.typed[prev] = null
    this.s.states[prev] = 'untyped'
    this.s.counts.backspaced += 1
    this.s.lastKeyAt = nowMs
    this.recordBucket(nowMs, 0, 0)
    this.pushReplay(nowMs, this.s.prompt[prev] ?? '', '', true, false)
    return true
  }

  private pushReplay(nowMs: number, expected: string, actual: string, isBackspace: boolean, isCorrect: boolean): void {
    const offset = this.s.startedAt === null ? 0 : Math.max(0, Math.round(nowMs - this.s.startedAt - this.s.pausedAccumMs))
    this.s.replayLog.push([offset, expected, actual, isBackspace, isCorrect])
    if (this.s.replayLog.length > 10000) {
      this.s.replayLog = this.s.replayLog.slice(-10000)
    }
  }

  handleChar(char: string, nowMs: number): boolean {
    if (this.s.endedAt !== null) return false
    if (char.length !== 1) return false
    if (this.s.cursor >= this.s.prompt.length) return false

    // Resume from pause implicitly on keypress
    if (this.s.pauseStartedAt !== null) {
      this.resume(nowMs)
    }
    this.ensureStarted(nowMs)

    const expected = this.s.prompt[this.s.cursor]

    // Word-lock: block space when current word has unresolved error
    if (this.s.errorMode === 'word_lock' && this.isSeparator(char) && char === ' ' && this.currentWordHasError()) {
      // Count as evaluated attempt? It's a blocked separator; record as incorrect attempt for first-pass on that position
      this.evaluateFirstPass(this.s.cursor, false)
      this.s.counts.incorrect += 1
      this.s.totalTypedChars += 1
      this.recordBucket(nowMs, 1, 1)
      this.pushReplay(nowMs, expected, char, false, false)
      this.s.lastKeyAt = nowMs
      return false
    }

    const isCorrect = char === expected

    // First-pass evaluation (once per position)
    this.evaluateFirstPass(this.s.cursor, isCorrect)

    if (!isCorrect && this.s.errorMode === 'stop_on_error') {
      this.s.everIncorrect[this.s.cursor] = true
      this.s.counts.incorrect += 1
      this.s.totalTypedChars += 1
      this.recordBucket(nowMs, 1, 1)
      this.pushReplay(nowMs, expected, char, false, false)
      this.s.lastKeyAt = nowMs
      return false
    }

    // Accept char (standard, or correct in any mode, or incorrect in word_lock/standard)
    this.s.typed[this.s.cursor] = char
    if (isCorrect) {
      this.s.states[this.s.cursor] = this.s.everIncorrect[this.s.cursor] ? 'corrected' : 'correct'
      this.s.counts.correct += 1
    } else {
      this.s.states[this.s.cursor] = 'incorrect'
      this.s.everIncorrect[this.s.cursor] = true
      this.s.counts.incorrect += 1
    }
    this.s.cursor += 1
    this.s.totalTypedChars += 1
    this.s.lastKeyAt = nowMs
    this.recordBucket(nowMs, 1, isCorrect ? 0 : 1)
    this.pushReplay(nowMs, expected, char, false, isCorrect)

    if (this.s.cursor >= this.s.prompt.length) {
      this.s.endedAt = nowMs
    }
    return true
  }

  private evaluateFirstPass(index: number, isCorrect: boolean): void {
    if (index < 0 || index >= this.s.prompt.length) return
    if (this.s.firstPassEvaluated[index]) return
    this.s.firstPassEvaluated[index] = true
    this.s.firstPassTotal += 1
    if (isCorrect) this.s.firstPassCorrect += 1
  }

  snapshot(nowMs: number): SessionSnapshot {
    const elapsed = this.elapsedMs(nowMs)
    const typedStr = this.typedString()
    const correctCommitted = charsInCorrectCommittedWords(this.s.prompt, typedStr)
    const totalTyped = this.s.totalTypedChars
    const perSecondWpm: number[] = []
    const perSecondRaw: number[] = []
    const perSecondErrors: number[] = []
    const maxSec = Math.max(0, Math.floor(elapsed / 1000))
    for (let sec = 0; sec <= maxSec; sec++) {
      const b = this.s.perSecondBuckets.get(sec)
      const typed = b?.typed ?? 0
      const errors = b?.errors ?? 0
      // raw wpm for this second: (typed/5) / (1/60)
      const raw = (typed / 5) * 60
      // net wpm approximation: use cumulative correct committed chars delta is complex; use raw-error penalty is wrong.
      // Better: compute cumulative at second end.
      perSecondRaw.push(Math.round(raw))
      // net for the bucket: approximate using correct chars proportion
      const net = typed > 0 ? Math.max(0, ((typed - errors) / 5) * 60) : 0
      perSecondWpm.push(Math.round(net))
      perSecondErrors.push(errors)
    }

    // final accuracy: compare final committed typed chars to prompt for positions typed
    let correctFinal = 0
    let totalFinal = 0
    for (let i = 0; i < this.s.prompt.length; i++) {
      const t = this.s.typed[i]
      if (t === null) continue
      totalFinal++
      if (t === this.s.prompt[i]) correctFinal++
    }
    // include extras as incorrect finals? we don't store extras separately; counted in counts.extra

    return {
      started: this.started,
      completed: this.completed,
      prompt: this.s.prompt,
      typed: this.s.typed.map((c) => c ?? ''),
      states: [...this.s.states],
      cursor: this.s.cursor,
      counts: { ...this.s.counts },
      firstPassCorrect: this.s.firstPassCorrect,
      firstPassTotal: this.s.firstPassTotal,
      elapsedMs: elapsed,
      netWpm: netWpm(correctCommitted, elapsed),
      rawWpm: rawWpm(totalTyped, elapsed),
      firstPassAccuracy: firstPassAccuracy(this.s.firstPassCorrect, this.s.firstPassTotal),
      finalAccuracy: finalAccuracy(correctFinal, totalFinal + this.s.counts.extra),
      consistency: consistency(perSecondRaw),
      perSecondWpm,
      perSecondRaw,
      perSecondErrors,
      replayLog: [...this.s.replayLog],
      weakKeys: [],
    }
  }
}
