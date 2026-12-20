import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { TypingCanvas } from '../components/TypingCanvas'
import { VirtualKeyboard } from '../components/VirtualKeyboard'
import { ResultsDrawer } from '../components/ResultsDrawer'
import { useSession } from '../store/useSession'
import { getLayout, type LayoutId } from '../data/layouts'
import type { ErrorMode } from '../engine/typingSession'
import { saveSession, attemptsFromReplay, getKeyAttempts } from '../db/repository'
import type { SessionMode } from '../db/schema'
import { buildWeaknessProfile, generateAdaptiveWords, getUnlockedChars } from '../engine/adaptiveGenerator'

const WORDS = [
  'the','be','to','of','and','a','in','that','have','it','for','not','on','with','he','as','you','do','at','this','but','his','by','from','they','we','say','her','she','or','an','will','my','one','all','would','there','their','what','so','up','out','if','about','who','get','which','go','me','when','make','can','like','time','no','just','him','know','take','people','into','year','your','good','some','could','them','see','other','than','then','now','look','only','come','its','over','think','also','back','after','use','two','how','our','work','first','well','way','even','new','want','because','any','these','give','day','most','us'
]

const BIGRAMS = ['th','he','in','er','an','re','on','at','en','nd','ti','es','or','te','of','ed','is','it','al','ar','st','to','nt','ng','se','ha','as','ou','io','le']
const CODE_SNIPPETS: Record<string, string> = {
  ts: `const sum = (a: number, b: number) => a + b;\nfunction greet(name: string) {\n  return \`Hello, \${name}\`;\n}`,
  py: `def greet(name: str) -> str:\n    return f"Hello, {name}"\n\nitems = [n * 2 for n in range(3)]`,
  json: `{\n  "name": "keyflow",\n  "version": "1.0.0",\n  "private": true\n}`,
  bash: `#!/usr/bin/env bash\nset -euo pipefail\necho "hello world"`,
}

function makeWords(count: number, seed = 1, opts?: { punctuation?: boolean; capitals?: boolean }): string {
  let s = seed
  const out: string[] = []
  const punct = [',', '.', ';', ':', '?']
  for (let i = 0; i < count; i++) {
    s = (s * 1664525 + 1013904223) >>> 0
    let w = WORDS[s % WORDS.length]
    if (opts?.capitals && i % 5 === 0) w = w.charAt(0).toUpperCase() + w.slice(1)
    if (opts?.punctuation && i % 7 === 6) w = w + punct[s % punct.length]
    out.push(w)
  }
  return out.join(' ')
}

function makeBigrams(count: number): string {
  let s = 7
  const out: string[] = []
  for (let i = 0; i < count; i++) {
    s = (s * 1664525 + 1013904223) >>> 0
    const bg = BIGRAMS[s % BIGRAMS.length]
    out.push(bg + WORDS[s % WORDS.length].slice(0, 3))
  }
  return out.join(' ')
}

type Mode = 'words' | 'timed' | 'bigrams' | 'numbers' | 'code' | 'adaptive'

interface WizardPrefs {
  level: 'beginner' | 'intermediate' | 'advanced' | 'expert'
  mode: Mode
  wordCount: number
  timedSeconds: number
  punctuation: boolean
  capitals: boolean
  codeLang: 'ts' | 'py' | 'json' | 'bash'
  done: boolean
}

const WIZARD_KEY = 'keyflow:wizard'

function loadWizard(): WizardPrefs {
  try {
    const raw = localStorage.getItem(WIZARD_KEY)
    if (!raw) throw new Error('none')
    const p = JSON.parse(raw) as Partial<WizardPrefs>
    const mode = (['adaptive','words','timed','bigrams','numbers','code'] as Mode[]).includes(p.mode as Mode) ? (p.mode as Mode) : 'words'
    const level = (['beginner','intermediate','advanced','expert'] as const).includes(p.level as WizardPrefs['level']) ? (p.level as WizardPrefs['level']) : 'beginner'
    return {
      level,
      mode,
      wordCount: typeof p.wordCount === 'number' ? p.wordCount : 25,
      timedSeconds: typeof p.timedSeconds === 'number' ? p.timedSeconds : 30,
      punctuation: !!p.punctuation,
      capitals: !!p.capitals,
      codeLang: (['ts','py','json','bash'] as const).includes(p.codeLang as WizardPrefs['codeLang']) ? (p.codeLang as WizardPrefs['codeLang']) : 'ts',
      done: !!p.done,
    }
  } catch {
    return { level: 'beginner', mode: 'words', wordCount: 25, timedSeconds: 30, punctuation: false, capitals: false, codeLang: 'ts', done: false }
  }
}

interface PracticeViewProps {
  layoutId?: LayoutId
  emulatePhysicalLayout?: boolean
  errorMode?: ErrorMode
  pauseOnBlur?: boolean
  showKeyboard?: boolean
  showHandOverlay?: boolean
  showLiveHud?: boolean
  fontSizePx?: number
  lineHeight?: number
  caretStyle?: 'line' | 'block' | 'underline'
  smoothCaret?: boolean
  soundOn?: boolean
  onToggleKeyboard?: () => void
  onFocusModeChange?: (faded: boolean) => void
}

export function PracticeView(props: PracticeViewProps) {
  const layoutId = props.layoutId ?? 'qwerty'
  const emulatePhysicalLayout = props.emulatePhysicalLayout ?? false
  const errorMode = props.errorMode ?? 'standard'
  const pauseOnBlur = props.pauseOnBlur ?? true
  const showKeyboard = props.showKeyboard ?? true
  const showHandOverlay = props.showHandOverlay ?? true
  const showLiveHud = props.showLiveHud ?? true
  const fontSizePx = props.fontSizePx ?? 24
  const lineHeight = props.lineHeight ?? 1.7
  const caretStyle = props.caretStyle ?? 'line'
  const smoothCaret = props.smoothCaret ?? true

  const initialWizard = loadWizard()
  const [mode, setMode] = useState<Mode>(() => {
    try {
      const v = JSON.parse(localStorage.getItem('keyflow:lastActivity') ?? 'null') as { mode?: Mode } | null
      const m = v?.mode
      if (m && ['adaptive','words','timed','bigrams','numbers','code'].includes(m)) return m
    } catch { /* ignore */ }
    return initialWizard.mode
  })
  const [wordCount, setWordCount] = useState(initialWizard.wordCount)
  const [timedSeconds, setTimedSeconds] = useState(initialWizard.timedSeconds)
  const [punctuation, setPunctuation] = useState(initialWizard.punctuation)
  const [capitals, setCapitals] = useState(initialWizard.capitals)
  const [codeLang, setCodeLang] = useState<'ts' | 'py' | 'json' | 'bash'>(initialWizard.codeLang)
  const [showWizard, setShowWizard] = useState(() => !initialWizard.done)
  const [wizardStep, setWizardStep] = useState(0)
  const [wizard, setWizard] = useState<WizardPrefs>(initialWizard)
  const [prompt, setPrompt] = useState(() => makeWords(25))
  const [regenNonce, setRegenNonce] = useState(0)
  const skipRegenRef = useRef(false)

  const layout = getLayout(layoutId)

  const regen = useCallback((m: Mode = mode, wc = wordCount) => {
    if (m === 'words' || m === 'timed') setPrompt(makeWords(wc, Date.now() % 100000, { punctuation, capitals }))
    else if (m === 'bigrams') setPrompt(makeBigrams(wc))
    else if (m === 'numbers') setPrompt('123 456 789 10 2026 3.14 99 1000 42 7 88 16 256 512 1024'.repeat(2).trim())
    else if (m === 'code') setPrompt(CODE_SNIPPETS[codeLang])
    else if (m === 'adaptive') setPrompt(makeWords(wc, Date.now() % 100000, { punctuation, capitals })) // fallback; real adaptive async below
  }, [mode, wordCount, punctuation, capitals, codeLang])

  useEffect(() => {
    if (skipRegenRef.current) { skipRegenRef.current = false; return }
    if (mode === 'adaptive') {
      void (async () => {
        const attempts = await getKeyAttempts(layoutId, undefined, 500)
        const samples = attempts.map((a) => ({ expected: a.expected, isCorrect: a.isCorrect, latencyMs: a.latencyMs, prevChar: a.prevChar }))
        const profile = buildWeaknessProfile(samples)
        const unlocked = getUnlockedChars(profile, 96)
        const words = generateAdaptiveWords({ wordList: WORDS, profile, count: wordCount, seed: (Date.now() + regenNonce) % 100000, unlockedChars: unlocked.length > 6 ? unlocked : undefined })
        // apply caps/punct lightly
        const final = makeWords(0).length ? words : words
        const adjusted = words.map((w, i) => {
          let out = w
          if (capitals && i % 5 === 0) out = out.charAt(0).toUpperCase() + out.slice(1)
          if (punctuation && i % 7 === 6) out = out + [',','.',';'][i % 3]
          return out
        })
        setPrompt((punctuation || capitals ? adjusted : final.length ? words : words).join(' '))
      })()
      return
    }
    regen(mode, wordCount)
  }, [mode, wordCount, regen, layoutId, regenNonce, punctuation, capitals])
  useEffect(() => { savedRef.current = null }, [prompt])

  useEffect(() => {
    localStorage.setItem('keyflow:lastActivity', JSON.stringify({ view: 'practice', mode, updatedAt: Date.now() }))
  }, [mode])

  const { snap, focused, setFocused } = useSession({
    prompt,
    layoutId,
    emulatePhysicalLayout,
    errorMode,
    pauseOnBlur,
  })

  useEffect(() => {
    const key = localStorage.getItem('keyflow:drillKey')
    if (!key) return
    localStorage.removeItem('keyflow:drillKey')
    const words: string[] = []
    for (let i = 0; i < 24; i++) {
      const base = WORDS[(i * 5 + 3) % WORDS.length]
      words.push((key + base.slice(0, 3) + key).slice(0, 6))
    }
    skipRegenRef.current = true
    setMode('adaptive')
    setPrompt(words.join(' '))
  }, [])
  const savedRef = useRef<string | null>(null)

  useEffect(() => {
    props.onFocusModeChange?.(snap.started && !snap.completed && focused)
  }, [snap.started, snap.completed, focused, props])

  useEffect(() => {
    if (!snap.completed) return
    const key = `${snap.prompt}|${snap.elapsedMs}|${snap.counts.correct}`
    if (savedRef.current === key) return
    savedRef.current = key
    const now = Date.now()
    const modeMap: Record<Mode, SessionMode> = { adaptive: 'adaptive', words: 'words', timed: 'timed', bigrams: 'bigrams', numbers: 'numbers', code: 'code' }
    const attempts = attemptsFromReplay(0, layoutId, snap.replayLog, now)

    // Persist recommendation for "where to practice next"
    const counts = new Map<string, { miss: number; total: number }>()
    for (const [, expected, , isBackspace, isCorrect] of snap.replayLog) {
      if (isBackspace) continue
      const v = counts.get(expected) ?? { miss: 0, total: 0 }
      v.total++
      if (!isCorrect) v.miss++
      counts.set(expected, v)
    }
    const weak = Array.from(counts.entries())
      .filter(([, v]) => v.total >= 2 && v.miss / v.total >= 0.12)
      .sort((a, b) => (b[1].miss / b[1].total) - (a[1].miss / a[1].total))
      .slice(0, 5)
      .map(([k]) => k)
    const message = weak.length > 0
      ? `Focus on: ${weak.map((k) => k === ' ' ? 'Space' : k).join(', ')}. Accuracy ${snap.firstPassAccuracy.toFixed(1)}%, Net ${Math.round(snap.netWpm)} WPM.`
      : `Solid run. Accuracy ${snap.firstPassAccuracy.toFixed(1)}%, Net ${Math.round(snap.netWpm)} WPM.`
    localStorage.setItem('keyflow:lastRecommendation', JSON.stringify({ weakKeys: weak, message, suggestedMode: weak.length > 0 ? 'adaptive' : mode, updatedAt: now }))

    void saveSession({
      createdAt: now,
      mode: modeMap[mode],
      subMode: mode === 'code' ? 'ts' : String(wordCount),
      layoutId,
      errorMode,
      netWpm: snap.netWpm,
      rawWpm: snap.rawWpm,
      firstPassAccuracy: snap.firstPassAccuracy,
      finalAccuracy: snap.finalAccuracy,
      consistency: snap.consistency,
      durationMs: snap.elapsedMs,
      counts: snap.counts,
      perSecondWpm: snap.perSecondWpm,
      perSecondRaw: snap.perSecondRaw,
      perSecondErrors: snap.perSecondErrors,
      weakKeys: snap.weakKeys,
      replayLog: snap.replayLog,
    }, attempts).catch(() => {
      // ignore persistence errors in UI
    })
  }, [snap, layoutId, errorMode, mode, wordCount])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        props.onToggleKeyboard?.()
      }
      if (e.key === 'Escape') {
        setFocused(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [props, setFocused])

  const nextChar = useMemo(() => {
    if (snap.completed) return null
    return snap.prompt[snap.cursor] ?? null
  }, [snap])

  const applyWizard = (next: WizardPrefs, start = true) => {
    const normalized = { ...next, done: true }
    setWizard(normalized)
    setMode(normalized.mode)
    setWordCount(normalized.wordCount)
    setTimedSeconds(normalized.timedSeconds)
    setPunctuation(normalized.punctuation)
    setCapitals(normalized.capitals)
    setCodeLang(normalized.codeLang)
    localStorage.setItem(WIZARD_KEY, JSON.stringify(normalized))
    if (start) {
      setShowWizard(false)
      setWizardStep(0)
      savedRef.current = null
      setRegenNonce((n) => n + 1)
    }
  }

  const handleRestart = () => {
    savedRef.current = null
    setRegenNonce((n) => n + 1)
    if (mode !== 'adaptive') regen(mode, wordCount)
  }

  const drillWeakKeys = () => {
    // Simple local weak-key drill from last session replay
    const counts = new Map<string, { miss: number; total: number }>()
    for (const [, expected, , isBackspace, isCorrect] of snap.replayLog) {
      if (isBackspace) continue
      const v = counts.get(expected) ?? { miss: 0, total: 0 }
      v.total++
      if (!isCorrect) v.miss++
      counts.set(expected, v)
    }
    const weak = Array.from(counts.entries()).filter(([,v]) => v.total >= 2 && v.miss / v.total >= 0.15).map(([k]) => k).slice(0, 6)
    const pool = weak.length > 0 ? weak : ['a','s','d','f','j','k','l']
    const words: string[] = []
    for (let i = 0; i < Math.max(20, wordCount); i++) {
      const a = pool[i % pool.length]
      const b = pool[(i * 3 + 1) % pool.length]
      const base = WORDS[(i * 7) % WORDS.length]
      words.push((a + b + base.slice(0, 3)).toLowerCase())
    }
    savedRef.current = null
    skipRegenRef.current = true
    setMode('adaptive')
    setPrompt(words.join(' '))
  }

  const liveMessage = snap.completed
    ? `Session complete. Net ${Math.round(snap.netWpm)} words per minute. First pass accuracy ${snap.firstPassAccuracy.toFixed(1)} percent.`
    : snap.started ? '' : 'Ready. Type any key to begin.'

  const wizardSteps = ['Your level', 'Practice type', 'Length', 'Options', 'Start']
  const setW = (patch: Partial<WizardPrefs>) => setWizard((w) => ({ ...w, ...patch }))

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-6 py-6">
      <div className="sr-only" aria-live="polite" aria-atomic="true">{liveMessage}</div>

      <div className="rounded-2xl border border-border bg-surface p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-text-muted">Personalized setup wizard</p>
            <h2 className="mt-1 text-lg font-semibold text-text">Build your typing plan</h2>
            <p className="mt-1 text-sm text-text-muted">Answer a few questions and KeyFlow will set up the right practice session.</p>
          </div>
          <button type="button" className="rounded-md border border-border bg-bg px-3 py-2 text-sm text-text-muted hover:text-text" onClick={() => { setShowWizard((v) => !v); setWizardStep(0) }}>
            {showWizard ? 'Hide wizard' : 'Open wizard'}
          </button>
        </div>

        {showWizard && (
          <div className="mt-4 rounded-xl border border-border bg-bg p-4">
            <div className="mb-4 flex flex-wrap gap-2">
              {wizardSteps.map((s, i) => (
                <div key={s} className={`rounded-full px-3 py-1 text-xs ${i === wizardStep ? 'bg-accent/15 text-accent' : i < wizardStep ? 'bg-strong/10 text-strong' : 'bg-surface text-text-muted'}`}>{i + 1}. {s}</div>
              ))}
            </div>

            {wizardStep === 0 && (
              <div>
                <div className="text-sm font-medium text-text">What is your current level?</div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {([
                    ['beginner','Beginner','Learning keys and accuracy.'],
                    ['intermediate','Intermediate','Know keys, building consistency.'],
                    ['advanced','Advanced','Speed, symbols, and real text.'],
                    ['expert','Expert','Mastery, weak spots, and flow.'],
                  ] as const).map(([id,label,desc]) => (
                    <button key={id} type="button" onClick={() => {
                      const patch: Partial<WizardPrefs> = { level: id }
                      if (id === 'beginner') Object.assign(patch, { mode: 'words', wordCount: 15, punctuation: false, capitals: false })
                      if (id === 'intermediate') Object.assign(patch, { mode: 'bigrams', wordCount: 25, punctuation: false, capitals: true })
                      if (id === 'advanced') Object.assign(patch, { mode: 'timed', wordCount: 50, timedSeconds: 60, punctuation: true, capitals: true })
                      if (id === 'expert') Object.assign(patch, { mode: 'adaptive', wordCount: 50, punctuation: true, capitals: true })
                      setW(patch)
                    }} className={`rounded-xl border p-3 text-left ${wizard.level===id?'border-accent bg-accent/10':'border-border bg-surface hover:bg-surface-elevated'}`}>
                      <div className="font-medium text-text">{label}</div>
                      <div className="mt-1 text-xs text-text-muted">{desc}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {wizardStep === 1 && (
              <div>
                <div className="text-sm font-medium text-text">What do you want to practice?</div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {([
                    ['words','Words','Common words for fluency.'],
                    ['timed','Timed','Race the clock.'],
                    ['bigrams','Bigrams','Common letter pairs.'],
                    ['numbers','Numbers & Symbols','Digits and symbol practice.'],
                    ['code','Code','Real code syntax.'],
                    ['adaptive','Adaptive','Focus on your weak keys.'],
                  ] as const).map(([id,label,desc]) => (
                    <button key={id} type="button" onClick={() => setW({ mode: id })} className={`rounded-xl border p-3 text-left ${wizard.mode===id?'border-accent bg-accent/10':'border-border bg-surface hover:bg-surface-elevated'}`}>
                      <div className="font-medium text-text">{label}</div>
                      <div className="mt-1 text-xs text-text-muted">{desc}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {wizardStep === 2 && (
              <div className="space-y-4">
                <div className="text-sm font-medium text-text">How much practice per session?</div>
                {(wizard.mode === 'words' || wizard.mode === 'adaptive' || wizard.mode === 'timed' || wizard.mode === 'bigrams') && (
                  <label className="block text-sm text-text-muted">Word count
                    <select className="mt-1 block h-9 rounded-md border border-border bg-surface px-2 text-text" value={wizard.wordCount} onChange={(e)=>setW({wordCount:Number(e.target.value)})}>
                      {[10,15,25,50,100].map(n => <option key={n} value={n}>{n} words</option>)}
                    </select>
                  </label>
                )}
                {wizard.mode === 'timed' && (
                  <label className="block text-sm text-text-muted">Timed duration
                    <select className="mt-1 block h-9 rounded-md border border-border bg-surface px-2 text-text" value={wizard.timedSeconds} onChange={(e)=>setW({timedSeconds:Number(e.target.value)})}>
                      {[15,30,60,120].map(n => <option key={n} value={n}>{n} seconds</option>)}
                    </select>
                  </label>
                )}
                {(wizard.mode === 'numbers' || wizard.mode === 'code') && (
                  <p className="text-sm text-text-muted">This mode uses a built-in {wizard.mode === 'code' ? 'code snippet' : 'numbers/symbols set'} (length is fixed). You can still change options next.</p>
                )}
              </div>
            )}

            {wizardStep === 3 && (
              <div className="space-y-4">
                <div className="text-sm font-medium text-text">Options</div>
                {(wizard.mode === 'words' || wizard.mode === 'adaptive' || wizard.mode === 'timed') && (
                  <div className="flex flex-wrap gap-4">
                    <label className="flex items-center gap-2 text-sm text-text"><input type="checkbox" checked={wizard.punctuation} onChange={(e)=>setW({punctuation:e.target.checked})} />Include punctuation</label>
                    <label className="flex items-center gap-2 text-sm text-text"><input type="checkbox" checked={wizard.capitals} onChange={(e)=>setW({capitals:e.target.checked})} />Include capitals</label>
                  </div>
                )}
                {wizard.mode === 'code' && (
                  <label className="block text-sm text-text-muted">Code language
                    <select className="mt-1 block h-9 rounded-md border border-border bg-surface px-2 text-text" value={wizard.codeLang} onChange={(e)=>setW({codeLang:e.target.value as WizardPrefs['codeLang']})}>
                      <option value="ts">TypeScript/JS</option><option value="py">Python</option><option value="json">JSON</option><option value="bash">Bash</option>
                    </select>
                  </label>
                )}
                <p className="text-xs text-text-muted">Tip: beginners should keep punctuation/capitals off until home-row accuracy is stable.</p>
              </div>
            )}

            {wizardStep === 4 && (
              <div>
                <div className="text-sm font-medium text-text">Your plan is ready</div>
                <div className="mt-3 grid gap-2 text-sm text-text-muted sm:grid-cols-2">
                  <div><span className="text-text">Level:</span> {wizard.level}</div>
                  <div><span className="text-text">Type:</span> {wizard.mode}</div>
                  <div><span className="text-text">Words:</span> {wizard.wordCount}</div>
                  <div><span className="text-text">Timed:</span> {wizard.timedSeconds}s</div>
                  <div><span className="text-text">Punctuation:</span> {wizard.punctuation ? 'On' : 'Off'}</div>
                  <div><span className="text-text">Capitals:</span> {wizard.capitals ? 'On' : 'Off'}</div>
                </div>
              </div>
            )}

            <div className="mt-5 flex items-center justify-between gap-3">
              <button type="button" className="rounded-md border border-border px-3 py-2 text-sm text-text-muted hover:text-text" onClick={() => setWizardStep((s) => Math.max(0, s - 1))} disabled={wizardStep === 0}>Back</button>
              <div className="flex gap-2">
                <button type="button" className="rounded-md border border-border px-3 py-2 text-sm text-text-muted hover:text-text" onClick={() => { localStorage.setItem(WIZARD_KEY, JSON.stringify({ ...wizard, done: true })); setShowWizard(false) }}>Skip</button>
                {wizardStep < wizardSteps.length - 1 ? (
                  <button type="button" className="rounded-md bg-accent/15 px-4 py-2 text-sm font-medium text-accent hover:bg-accent/20" onClick={() => setWizardStep((s) => Math.min(wizardSteps.length - 1, s + 1))}>Next</button>
                ) : (
                  <button type="button" className="rounded-md bg-accent/15 px-4 py-2 text-sm font-medium text-accent hover:bg-accent/20" onClick={() => applyWizard(wizard, true)}>Start practice</button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-surface px-4 py-3">
        <span className="mr-2 text-xs font-medium uppercase tracking-wider text-text-muted">Mode</span>
        {(['adaptive', 'words', 'timed', 'bigrams', 'numbers', 'code'] as Mode[]).map((m) => (
          <button key={m} type="button" onClick={() => setMode(m)} className={`rounded-md px-3 py-1.5 text-sm ${mode === m ? 'bg-surface-elevated text-accent' : 'text-text-muted hover:text-text'}`}>
            {m === 'numbers' ? 'Numbers & Symbols' : m.charAt(0).toUpperCase() + m.slice(1)}
          </button>
        ))}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {mode === 'timed' && (
            <select className="h-8 rounded-md border border-border bg-bg px-2 text-sm text-text" value={timedSeconds} onChange={(e) => setTimedSeconds(Number(e.target.value))}>
              {[15,30,60,120].map((n) => <option key={n} value={n}>{n}s</option>)}
            </select>
          )}
          {(mode === 'words' || mode === 'adaptive' || mode === 'timed' || mode === 'bigrams') && (
            <select className="h-8 rounded-md border border-border bg-bg px-2 text-sm text-text" value={wordCount} onChange={(e) => setWordCount(Number(e.target.value))}>
              {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n} words</option>)}
            </select>
          )}
          {mode === 'code' && (
            <select className="h-8 rounded-md border border-border bg-bg px-2 text-sm text-text" value={codeLang} onChange={(e) => setCodeLang(e.target.value as 'ts'|'py'|'json'|'bash')}>
              <option value="ts">TS/JS</option><option value="py">Python</option><option value="json">JSON</option><option value="bash">Bash</option>
            </select>
          )}
          {(mode === 'words' || mode === 'adaptive' || mode === 'timed') && (
            <>
              <label className="flex items-center gap-1 text-xs text-text-muted"><input type="checkbox" checked={punctuation} onChange={(e)=>setPunctuation(e.target.checked)} />Punctuation</label>
              <label className="flex items-center gap-1 text-xs text-text-muted"><input type="checkbox" checked={capitals} onChange={(e)=>setCapitals(e.target.checked)} />Capitals</label>
            </>
          )}
          <button type="button" className="rounded-md border border-border bg-bg px-3 py-1.5 text-sm text-text-muted hover:text-text" onClick={handleRestart}>Restart</button>
        </div>
      </div>

      {showLiveHud && (
        <div className="flex flex-wrap items-center gap-6 px-1 text-sm">
          <div><span className="text-text-muted">Net WPM </span><span className="font-mono text-2xl tabular-nums text-accent">{Math.round(snap.netWpm)}</span></div>
          <div><span className="text-text-muted">Acc </span><span className="font-mono text-xl tabular-nums text-text">{snap.firstPassAccuracy.toFixed(1)}%</span></div>
          <div><span className="text-text-muted">Time </span><span className="font-mono text-xl tabular-nums text-text">{mode === 'timed' ? `${Math.max(0, timedSeconds - snap.elapsedMs / 1000).toFixed(1)}s` : `${(snap.elapsedMs / 1000).toFixed(1)}s`}</span></div>
          <div className="ml-auto rounded-full border border-border bg-surface px-2.5 py-1 text-xs text-text-muted">Error mode: <span className="text-text">{errorMode}</span></div>
        </div>
      )}

      <TypingCanvas
        snap={snap}
        focused={focused}
        fontSizePx={fontSizePx}
        lineHeight={lineHeight}
        caretStyle={caretStyle}
        smoothCaret={smoothCaret}
        onResume={() => { setFocused(true); }}
      />

      <ResultsDrawer snap={snap} onRetry={handleRestart} onDrillWeakKeys={drillWeakKeys} />

      {showKeyboard && <VirtualKeyboard layout={layout} nextChar={nextChar} pressedCode={null} showHandOverlay={showHandOverlay} />}

      <div className="text-center text-xs text-text-muted">
        <span className="mr-3"><kbd className="rounded border border-border bg-surface px-1">Tab</kbd> restart/indent</span>
        <span className="mr-3"><kbd className="rounded border border-border bg-surface px-1">Ctrl/Cmd+Enter</kbd> restart</span>
        <span className="mr-3"><kbd className="rounded border border-border bg-surface px-1">Esc</kbd> focus</span>
        <span><kbd className="rounded border border-border bg-surface px-1">Ctrl/Cmd+K</kbd> keyboard</span>
      </div>
    </div>
  )
}
