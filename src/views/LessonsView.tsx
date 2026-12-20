import { useEffect, useMemo, useState } from 'react'
import { LESSONS } from '../data/lessons'
import { getLessonProgress, upsertLessonProgress } from '../db/repository'
import type { LessonProgressRecord } from '../db/schema'
import { getLayout, type LayoutId } from '../data/layouts'
import { useSession } from '../store/useSession'
import { TypingCanvas } from '../components/TypingCanvas'
import { VirtualKeyboard } from '../components/VirtualKeyboard'

interface Props { layoutId?: LayoutId }

const STAGES = [
  { id: 'beginner', title: 'Beginner', desc: 'Home row, posture, and accurate basics.', units: [1] },
  { id: 'intermediate', title: 'Intermediate', desc: 'Top/bottom rows, capitals, punctuation.', units: [2, 3, 4, 5] },
  { id: 'advanced', title: 'Advanced', desc: 'Numbers, symbols, and code syntax.', units: [6, 7] },
  { id: 'expert', title: 'Expert', desc: 'Real prose flow and speed/consistency.', units: [8] },
] as const

function readLastLessonId(): string | null {
  try { const v = JSON.parse(localStorage.getItem('keyflow:lastActivity') ?? 'null') as { lessonId?: string } | null; return v?.lessonId ?? null } catch { return null }
}

function readRecommendation(): { message?: string; weakKeys?: string[] } | null {
  try { return JSON.parse(localStorage.getItem('keyflow:lastRecommendation') ?? 'null') as { message?: string; weakKeys?: string[] } | null } catch { return null }
}

export function LessonsView({ layoutId = 'qwerty' }: Props) {
  const [progress, setProgress] = useState<LessonProgressRecord[]>([])
  const [activeId, setActiveId] = useState<string | null>(() => readLastLessonId())
  const [unlockAll, setUnlockAll] = useState(false)
  const layout = getLayout(layoutId)

  useEffect(() => { void getLessonProgress(layoutId).then(setProgress) }, [layoutId])

  const progById = useMemo(() => new Map(progress.map((p) => [p.lessonId, p])), [progress])
  const active = LESSONS.find((l) => l.id === activeId) ?? null
  const recommendation = readRecommendation()

  const nextIncomplete = useMemo(() => {
    return LESSONS.find((l) => !progById.get(l.id)?.completed) ?? LESSONS[LESSONS.length - 1]
  }, [progById])

  const { snap, focused, setFocused, reset } = useSession({
    prompt: active?.prompt ?? 'Select a lesson to begin.',
    layoutId,
    emulatePhysicalLayout: false,
    errorMode: 'standard',
    pauseOnBlur: true,
  })

  useEffect(() => {
    if (!active || !snap.completed) return
    const prev = progById.get(active.id)
    const passed = snap.firstPassAccuracy >= active.minAccuracy
    const stars = !passed ? 0 : snap.firstPassAccuracy >= 99 ? 3 : snap.firstPassAccuracy >= 97 ? 2 : 1
    const record: Omit<LessonProgressRecord, 'id'> = {
      lessonId: active.id,
      layoutId,
      completed: passed || (prev?.completed ?? false),
      stars: Math.max((prev?.stars ?? 0) as number, stars) as 0|1|2|3,
      bestNetWpm: Math.max(prev?.bestNetWpm ?? 0, snap.netWpm),
      bestAccuracy: Math.max(prev?.bestAccuracy ?? 0, snap.firstPassAccuracy),
      attempts: (prev?.attempts ?? 0) + 1,
      updatedAt: Date.now(),
    }
    void upsertLessonProgress(record).then(() => getLessonProgress(layoutId)).then(setProgress)

    // save recommendation from lesson
    const counts = new Map<string, { miss: number; total: number }>()
    for (const [, expected, , isBackspace, isCorrect] of snap.replayLog) {
      if (isBackspace) continue
      const v = counts.get(expected) ?? { miss: 0, total: 0 }; v.total++; if (!isCorrect) v.miss++; counts.set(expected, v)
    }
    const weak = Array.from(counts.entries()).filter(([,v])=>v.total>=2 && v.miss/v.total>=0.12).sort((a,b)=>(b[1].miss/b[1].total)-(a[1].miss/a[1].total)).slice(0,5).map(([k])=>k)
    const nextLesson = passed ? (LESSONS[LESSONS.findIndex(l=>l.id===active.id)+1]?.id ?? active.id) : active.id
    const message = weak.length > 0
      ? `Frequent misses: ${weak.map(k=>k===' '?'Space':k).join(', ')}. ${passed ? 'Lesson passed — continue to the next lesson.' : 'Repeat this lesson and slow down for accuracy.'}`
      : (passed ? 'Lesson passed cleanly. Continue to the next lesson.' : 'Accuracy below gate. Repeat this lesson slowly and deliberately.')
    localStorage.setItem('keyflow:lastRecommendation', JSON.stringify({ weakKeys: weak, message, suggestedMode: 'lesson', lessonId: nextLesson, updatedAt: Date.now() }))
  }, [snap.completed]) // eslint-disable-line react-hooks/exhaustive-deps

  const nextChar = !snap.completed ? (snap.prompt[snap.cursor] ?? null) : null

  const selectLesson = (id: string) => {
    setActiveId(id)
    localStorage.setItem('keyflow:lastActivity', JSON.stringify({ view: 'lessons', lessonId: id, updatedAt: Date.now() }))
    reset()
  }

  const stageProgress = (units: readonly number[]) => {
    const inStage = LESSONS.filter((l) => units.includes(l.unit))
    const done = inStage.filter((l) => progById.get(l.id)?.completed).length
    return { done, total: inStage.length }
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-sm font-medium uppercase tracking-[0.18em] text-text-muted">Lessons</p>
          <h1 className="text-3xl font-semibold text-text">Beginner → Expert Wizard</h1>
          <p className="mt-2 text-text-muted">Follow the guided path. KeyFlow remembers where you left off. Layout: {layout.name}.</p>
        </div>
        <div className="flex items-center gap-3">
          <button type="button" className="rounded-md bg-accent/15 px-4 py-2 text-sm font-medium text-accent hover:bg-accent/20" onClick={() => selectLesson((active?.id ?? nextIncomplete.id))}>
            {active ? 'Continue current lesson' : `Continue: ${nextIncomplete.title}`}
          </button>
          <label className="flex items-center gap-2 text-sm text-text-muted">
            <input type="checkbox" checked={unlockAll} onChange={(e) => setUnlockAll(e.target.checked)} />
            Unlock all
          </label>
        </div>
      </div>

      {recommendation?.message && (
        <div className="mb-6 rounded-xl border border-accent/20 bg-accent/5 p-4">
          <div className="text-sm font-medium text-text">What to practice next</div>
          <p className="mt-1 text-sm text-text-muted">{recommendation.message}</p>
        </div>
      )}

      <div className="mb-6 grid gap-3 md:grid-cols-4">
        {STAGES.map((stage) => {
          const p = stageProgress(stage.units)
          const activeStage = active ? (stage.units as readonly number[]).includes(active.unit) : false
          return (
            <div key={stage.id} className={`rounded-xl border p-4 ${activeStage ? 'border-accent/40 bg-accent/5' : 'border-border bg-surface'}`}>
              <div className="flex items-center justify-between gap-2">
                <div className="font-medium text-text">{stage.title}</div>
                <div className="text-xs text-text-muted tabular-nums">{p.done}/{p.total}</div>
              </div>
              <p className="mt-1 text-xs text-text-muted">{stage.desc}</p>
              <div className="mt-3 h-1.5 rounded-full bg-border/60">
                <div className="h-1.5 rounded-full bg-accent" style={{ width: `${p.total ? (p.done / p.total) * 100 : 0}%` }} />
              </div>
            </div>
          )
        })}
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {LESSONS.map((lesson, idx) => {
          const p = progById.get(lesson.id)
          const prev = idx > 0 ? progById.get(LESSONS[idx - 1].id) : undefined
          const locked = !unlockAll && idx > 0 && !prev?.completed
          const isNext = !p?.completed && !locked && (idx === 0 || prev?.completed)
          return (
            <button
              key={lesson.id}
              type="button"
              disabled={locked}
              onClick={() => selectLesson(lesson.id)}
              className={`rounded-2xl border p-5 text-left transition-colors ${activeId === lesson.id ? 'border-accent bg-surface-elevated' : 'border-border bg-surface hover:bg-surface-elevated'} ${locked ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs uppercase tracking-wider text-text-muted">Unit {lesson.unit}</span>
                <span className={`text-xs ${isNext ? 'text-accent' : 'text-text-muted'}`}>{locked ? 'Locked' : p?.completed ? 'Completed' : isNext ? 'Next up' : 'Unlocked'}</span>
              </div>
              <h3 className="mt-2 font-semibold text-text">{lesson.title}</h3>
              <p className="mt-1 text-sm text-text-muted">{lesson.description}</p>
              <div className="mt-4 flex items-center gap-3 text-xs text-text-muted">
                <span>Gate {lesson.minAccuracy}%</span>
                <span>Best {Math.round(p?.bestNetWpm ?? 0)} WPM</span>
                <span>{'★'.repeat(p?.stars ?? 0)}{'☆'.repeat(3 - (p?.stars ?? 0))}</span>
              </div>
            </button>
          )
        })}
      </div>

      {active && (
        <div className="mt-8 space-y-4">
          <div className="rounded-2xl border border-border bg-surface p-6">
            <div className="mb-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-wider text-text-muted">Active lesson</p>
                <h2 className="text-xl font-semibold text-text">{active.title}</h2>
                <p className="text-sm text-text-muted">{active.description}. Target accuracy: {active.minAccuracy}%.</p>
              </div>
              <button type="button" className="rounded-md border border-border bg-bg px-3 py-2 text-sm" onClick={() => reset()}>Restart lesson</button>
            </div>
            {active.id === '1-1' && (
              <div className="mb-4 rounded-lg border border-accent/20 bg-accent/5 p-3 text-sm text-text-muted">
                <span className="font-medium text-text">Posture checklist:</span> feet flat, elbows relaxed, wrists neutral and floating, eyes on screen, use the F/J bumps to anchor home row.
              </div>
            )}
            <TypingCanvas snap={snap} focused={focused} fontSizePx={22} lineHeight={1.7} caretStyle="line" smoothCaret={true} onResume={() => setFocused(true)} />
            {snap.completed && (
              <div className="mt-4 rounded-lg border border-border bg-bg p-3 text-sm">
                <span className={snap.firstPassAccuracy >= active.minAccuracy ? 'text-strong' : 'text-watch'}>
                  {snap.firstPassAccuracy >= active.minAccuracy ? 'Lesson passed.' : 'Below accuracy gate — try again.'}
                </span>{' '}
                First-pass {snap.firstPassAccuracy.toFixed(1)}% · Net {Math.round(snap.netWpm)} WPM
                <div className="mt-2 text-text-muted">
                  {snap.firstPassAccuracy >= active.minAccuracy
                    ? `Next: ${LESSONS[LESSONS.findIndex(l=>l.id===active.id)+1]?.title ?? 'You finished the core path — use Adaptive Practice for mastery.'}`
                    : 'Tip: focus on accuracy first. Slow down and use the hand overlay for the next key.'}
                </div>
              </div>
            )}
          </div>
          <VirtualKeyboard layout={layout} nextChar={nextChar} pressedCode={null} showHandOverlay={true} />
        </div>
      )}
    </div>
  )
}
