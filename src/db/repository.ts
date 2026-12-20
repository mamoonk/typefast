import { db, type TypingSessionRecord, type KeyAttemptRecord, type LessonProgressRecord, type CustomTextRecord } from './schema'
import type { LayoutId } from '../data/layouts'
import type { ReplayTuple } from '../engine/typingSession'

export function attemptsFromReplay(_sessionId: number, layoutId: LayoutId, replay: ReplayTuple[], createdAt: number): Omit<KeyAttemptRecord, 'id' | 'sessionId'>[] {
  const out: Omit<KeyAttemptRecord, 'id' | 'sessionId'>[] = []
  let prevChar: string | null = null
  let lastOffset: number | null = null
  for (const [offsetMs, expected, actual, isBackspace, isCorrect] of replay) {
    if (isBackspace) {
      lastOffset = offsetMs
      continue
    }
    let latencyMs: number | null = lastOffset === null ? null : Math.max(0, offsetMs - lastOffset)
    if (latencyMs !== null && latencyMs > 3000) latencyMs = null
    out.push({ layoutId, expected, actual, prevChar, isCorrect, latencyMs, createdAt })
    prevChar = expected
    lastOffset = offsetMs
  }
  return out
}

export async function saveSession(session: Omit<TypingSessionRecord, 'id'>, attempts: Omit<KeyAttemptRecord, 'id' | 'sessionId'>[]): Promise<number> {
  return db.transaction('rw', db.sessions, db.keyAttempts, async () => {
    const replayLog = session.replayLog.length > 10000 ? session.replayLog.slice(-10000) : session.replayLog
    const record: Omit<TypingSessionRecord, 'id'> = { ...session, replayLog, replayTruncated: session.replayLog.length > 10000 || session.replayTruncated }
    const sessionId = await db.sessions.add(record)

    const rows: Omit<KeyAttemptRecord, 'id'>[] = attempts.map((a) => ({ ...a, sessionId }))
    if (rows.length > 0) await db.keyAttempts.bulkAdd(rows)

    // prune per (layoutId, expected) to last 500
    const keys = Array.from(new Set(rows.map((r) => `${r.layoutId}|||${r.expected}`)))
    for (const k of keys) {
      const [layoutId, expected] = k.split('|||') as [LayoutId, string]
      const all = await db.keyAttempts.where('[layoutId+expected]').equals([layoutId, expected]).primaryKeys()
      if (all.length > 500) {
        const toDelete = all.slice(0, all.length - 500)
        await db.keyAttempts.bulkDelete(toDelete)
      }
    }

    return sessionId
  })
}

export async function getRecentSessions(limit = 50): Promise<TypingSessionRecord[]> {
  return db.sessions.orderBy('createdAt').reverse().limit(limit).toArray()
}

export async function getSessionsByLayout(layoutId: LayoutId, limit = 200): Promise<TypingSessionRecord[]> {
  return db.sessions.where('layoutId').equals(layoutId).reverse().sortBy('createdAt').then((r) => r.slice(0, limit))
}

export async function getKeyAttempts(layoutId: LayoutId, expected?: string, limit = 500): Promise<KeyAttemptRecord[]> {
  if (expected) {
    return db.keyAttempts.where('[layoutId+expected]').equals([layoutId, expected]).reverse().limit(limit).toArray()
  }
  // get recent for layout by scanning recent records (capped) - simple approach
  const rows = await db.keyAttempts.orderBy('createdAt').reverse().limit(limit * 10).toArray()
  return rows.filter((r) => r.layoutId === layoutId).slice(0, limit * 10)
}

export async function getLessonProgress(layoutId: LayoutId): Promise<LessonProgressRecord[]> {
  return db.lessonProgress.where('layoutId').equals(layoutId).toArray()
}

export async function upsertLessonProgress(record: Omit<LessonProgressRecord, 'id'>): Promise<void> {
  const existing = await db.lessonProgress.where('[lessonId+layoutId]').equals([record.lessonId, record.layoutId]).first()
  if (existing?.id != null) {
    await db.lessonProgress.update(existing.id, record)
  } else {
    await db.lessonProgress.add(record)
  }
}

export async function getCustomTexts(): Promise<CustomTextRecord[]> {
  return db.customTexts.orderBy('updatedAt').reverse().toArray()
}

export async function saveCustomText(record: Omit<CustomTextRecord, 'id'> & { id?: number }): Promise<number> {
  if (record.id != null) {
    await db.customTexts.update(record.id, { ...record, updatedAt: Date.now() })
    return record.id
  }
  return db.customTexts.add({ ...record, createdAt: Date.now(), updatedAt: Date.now() })
}

export async function deleteCustomText(id: number): Promise<void> {
  await db.customTexts.delete(id)
}

export async function exportAllData() {
  const [sessions, keyAttempts, lessonProgress, customTexts, settings] = await Promise.all([
    db.sessions.toArray(),
    db.keyAttempts.toArray(),
    db.lessonProgress.toArray(),
    db.customTexts.toArray(),
    db.settings.toArray(),
  ])
  return { version: 1, exportedAt: Date.now(), sessions, keyAttempts, lessonProgress, customTexts, settings }
}

export async function importAllData(payload: unknown): Promise<{ ok: boolean; error?: string }> {
  try {
    if (!payload || typeof payload !== 'object') return { ok: false, error: 'Invalid JSON payload.' }
    const p = payload as Record<string, unknown>
    if (p.version !== 1) return { ok: false, error: 'Unsupported backup version.' }
    const sessions = Array.isArray(p.sessions) ? p.sessions : null
    const keyAttempts = Array.isArray(p.keyAttempts) ? p.keyAttempts : null
    const lessonProgress = Array.isArray(p.lessonProgress) ? p.lessonProgress : null
    const customTexts = Array.isArray(p.customTexts) ? p.customTexts : null
    const settings = Array.isArray(p.settings) ? p.settings : null
    if (!sessions || !keyAttempts || !lessonProgress || !customTexts || !settings) {
      return { ok: false, error: 'Malformed backup: missing tables.' }
    }
    await db.transaction('rw', db.sessions, db.keyAttempts, db.lessonProgress, db.customTexts, db.settings, async () => {
      await Promise.all([db.sessions.clear(), db.keyAttempts.clear(), db.lessonProgress.clear(), db.customTexts.clear(), db.settings.clear()])
      await db.sessions.bulkAdd(sessions as TypingSessionRecord[])
      await db.keyAttempts.bulkAdd(keyAttempts as KeyAttemptRecord[])
      await db.lessonProgress.bulkAdd(lessonProgress as LessonProgressRecord[])
      await db.customTexts.bulkAdd(customTexts as CustomTextRecord[])
      await db.settings.bulkAdd(settings as { key: string; value: unknown }[])
    })
    return { ok: true }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Import failed.' }
  }
}

export async function resetAllData(): Promise<void> {
  await db.transaction('rw', db.sessions, db.keyAttempts, db.lessonProgress, db.customTexts, db.settings, async () => {
    await Promise.all([db.sessions.clear(), db.keyAttempts.clear(), db.lessonProgress.clear(), db.customTexts.clear(), db.settings.clear()])
  })
}

export async function exportSessionsCsv(): Promise<string> {
  const sessions = await db.sessions.orderBy('createdAt').toArray()
  const header = ['id','createdAt','mode','layoutId','netWpm','rawWpm','firstPassAccuracy','finalAccuracy','consistency','durationMs','correct','incorrect','extra','backspaced']
  const rows = sessions.map((s) => [s.id, new Date(s.createdAt).toISOString(), s.mode, s.layoutId, s.netWpm.toFixed(2), s.rawWpm.toFixed(2), s.firstPassAccuracy.toFixed(2), s.finalAccuracy.toFixed(2), s.consistency, s.durationMs, s.counts.correct, s.counts.incorrect, s.counts.extra, s.counts.backspaced].join(','))
  return [header.join(','), ...rows].join('\n')
}
