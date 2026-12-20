import Dexie, { type Table } from 'dexie'
import type { LayoutId, FingerId } from '../data/layouts'
import type { ErrorMode, ReplayTuple } from '../engine/typingSession'

export type SessionMode = 'adaptive' | 'words' | 'timed' | 'bigrams' | 'numbers' | 'code' | 'lesson' | 'custom'

export interface TypingSessionRecord {
  id?: number
  createdAt: number
  mode: SessionMode
  subMode?: string
  layoutId: LayoutId
  errorMode: ErrorMode
  netWpm: number
  rawWpm: number
  firstPassAccuracy: number
  finalAccuracy: number
  consistency: number
  durationMs: number
  counts: { correct: number; incorrect: number; extra: number; backspaced: number }
  perSecondWpm: number[]
  perSecondRaw: number[]
  perSecondErrors: number[]
  weakKeys: string[]
  replayLog: ReplayTuple[]
  replayTruncated?: boolean
}

export interface KeyAttemptRecord {
  id?: number
  sessionId: number
  layoutId: LayoutId
  expected: string
  actual: string
  prevChar: string | null
  isCorrect: boolean
  latencyMs: number | null
  createdAt: number
}

export interface LessonProgressRecord {
  id?: number
  lessonId: string
  layoutId: LayoutId
  completed: boolean
  stars: 0 | 1 | 2 | 3
  bestNetWpm: number
  bestAccuracy: number
  attempts: number
  updatedAt: number
}

export interface CustomTextRecord {
  id?: number
  title: string
  content: string
  chunkSize: number
  currentChunk: number
  totalChunks: number
  createdAt: number
  updatedAt: number
}

export interface SettingsRecord {
  key: string
  value: unknown
}

export class KeyflowDB extends Dexie {
  sessions!: Table<TypingSessionRecord, number>
  keyAttempts!: Table<KeyAttemptRecord, number>
  lessonProgress!: Table<LessonProgressRecord, number>
  customTexts!: Table<CustomTextRecord, number>
  settings!: Table<SettingsRecord, string>

  constructor() {
    super('keyflow')
    this.version(1).stores({
      sessions: '++id, createdAt, mode, layoutId',
      keyAttempts: '++id, sessionId, [layoutId+expected], [layoutId+prevChar+expected], createdAt',
      lessonProgress: '++id, [lessonId+layoutId], layoutId',
      customTexts: '++id, updatedAt',
      settings: 'key',
    })
  }
}

export const db = new KeyflowDB()
export type { FingerId }
