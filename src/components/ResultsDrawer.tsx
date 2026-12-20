import { useEffect, useMemo, useState } from 'react'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, ReferenceDot } from 'recharts'
import type { SessionSnapshot } from '../engine/typingSession'

interface Props {
  snap: SessionSnapshot
  onRetry: () => void
  onDrillWeakKeys: () => void
}

function buildRecommendations(snap: SessionSnapshot): string[] {
  const tips: string[] = []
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
    .map(([k]) => k === ' ' ? 'Space' : k)

  if (weak.length > 0) tips.push(`Practice these frequent misses: ${weak.join(', ')}. Use "Drill weak keys" for a focused set.`)
  if (snap.firstPassAccuracy < 95) tips.push('Slow down slightly and prioritize accuracy (95%+). Speed will follow once errors drop.')
  else if (snap.netWpm < 35) tips.push('Accuracy is solid — build speed with short daily word/timed sessions.')
  else tips.push('Good session. Push to the next lesson or an adaptive drill to keep improving.')
  if (snap.counts.backspaced > snap.counts.correct * 0.15) tips.push('High backspace rate — try "Stop on Error" mode to build precision.')
  return tips
}

export function ResultsDrawer({ snap, onRetry, onDrillWeakKeys }: Props) {
  const [replayIndex, setReplayIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState<0.5 | 1 | 2>(1)
  const recommendations = useMemo(() => buildRecommendations(snap), [snap])

  const data = useMemo(() => snap.perSecondRaw.map((raw, i) => ({
    sec: i + 1,
    raw,
    net: snap.perSecondWpm[i] ?? 0,
    errors: snap.perSecondErrors[i] ?? 0,
  })), [snap])

  useEffect(() => {
    if (!playing) return
    if (snap.replayLog.length === 0) return
    const id = window.setInterval(() => {
      setReplayIndex((i) => {
        if (i >= snap.replayLog.length - 1) { setPlaying(false); return i }
        return i + 1
      })
    }, Math.max(16, 80 / speed))
    return () => window.clearInterval(id)
  }, [playing, speed, snap.replayLog.length])

  const replayText = useMemo(() => {
    // reconstruct a simple view: show expected prompt with cursor at replay position
    let pos = 0
    for (let i = 0; i <= replayIndex && i < snap.replayLog.length; i++) {
      const t = snap.replayLog[i]
      if (t[3]) pos = Math.max(0, pos - 1)
      else pos = Math.min(snap.prompt.length, pos + 1)
    }
    return { pos }
  }, [replayIndex, snap.replayLog, snap.prompt.length])

  if (!snap.completed) return null

  return (
    <section className="rounded-2xl border border-border bg-surface p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium uppercase tracking-[0.18em] text-text-muted">Session Results</p>
          <h2 className="mt-1 text-2xl font-semibold text-text">Performance summary</h2>
        </div>
        <div className="flex gap-2">
          <button type="button" className="rounded-md border border-border bg-bg px-3 py-2 text-sm hover:bg-surface-elevated" onClick={onDrillWeakKeys}>Drill weak keys</button>
          <button type="button" className="rounded-md bg-accent/15 px-3 py-2 text-sm text-accent hover:bg-accent/20" onClick={onRetry}>Retry (Tab)</button>
        </div>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ['Net WPM', Math.round(snap.netWpm)],
          ['Raw WPM', Math.round(snap.rawWpm)],
          ['First-pass Acc', `${snap.firstPassAccuracy.toFixed(1)}%`],
          ['Final Acc', `${snap.finalAccuracy.toFixed(1)}%`],
          ['Consistency', `${snap.consistency}%`],
          ['Time', `${(snap.elapsedMs / 1000).toFixed(1)}s`],
          ['Correct', snap.counts.correct],
          ['Incorrect', snap.counts.incorrect],
        ].map(([label, value]) => (
          <div key={String(label)} className="rounded-xl border border-border bg-bg p-4">
            <div className="text-xs uppercase tracking-wider text-text-muted">{label}</div>
            <div className="mt-1 font-mono text-2xl tabular-nums text-text">{value}</div>
          </div>
        ))}
      </div>
      <div className="mt-2 text-sm text-text-muted">Chars: correct {snap.counts.correct} · incorrect {snap.counts.incorrect} · extra {snap.counts.extra} · backspaced {snap.counts.backspaced}</div>

      <div className="mt-6 rounded-xl border border-accent/20 bg-accent/5 p-4">
        <h3 className="font-semibold text-text">What to practice next</h3>
        <ul className="mt-2 space-y-1 text-sm text-text-muted">
          {recommendations.map((r, i) => <li key={i}>• {r}</li>)}
        </ul>
      </div>

      <div className="mt-6 h-64 rounded-xl border border-border bg-bg p-3">
        {data.length === 0 ? <div className="flex h-full items-center justify-center text-text-muted">Not enough data for chart.</div> : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data}>
              <CartesianGrid stroke="var(--app-border)" strokeDasharray="3 3" />
              <XAxis dataKey="sec" stroke="var(--app-text-muted)" />
              <YAxis stroke="var(--app-text-muted)" />
              <Tooltip contentStyle={{ background: 'var(--app-surface-elevated)', border: '1px solid var(--app-border)', color: 'var(--app-text)' }} />
              <Line type="monotone" dataKey="raw" stroke="var(--app-text-muted)" dot={false} name="Raw WPM" />
              <Line type="monotone" dataKey="net" stroke="var(--app-accent)" dot={false} name="Net WPM" />
              {data.filter(d => d.errors > 0).map((d) => <ReferenceDot key={d.sec} x={d.sec} y={d.net} r={3} fill="var(--app-weak)" stroke="none" />)}
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      <div className="mt-6 rounded-xl border border-border bg-bg p-4">
        <div className="flex flex-wrap items-center gap-3">
          <h3 className="font-semibold text-text">Session replay</h3>
          <button type="button" className="rounded border border-border px-2 py-1 text-sm" onClick={() => setPlaying((p) => !p)}>{playing ? 'Pause' : 'Play'}</button>
          {[0.5,1,2].map((s) => (
            <button key={s} type="button" onClick={() => setSpeed(s as 0.5|1|2)} className={`rounded px-2 py-1 text-sm ${speed===s?'bg-accent/15 text-accent':'text-text-muted'}`}>{s}x</button>
          ))}
          <span className="text-xs text-text-muted tabular-nums">{Math.min(replayIndex+1, snap.replayLog.length)}/{snap.replayLog.length}</span>
        </div>
        <input type="range" min={0} max={Math.max(0, snap.replayLog.length - 1)} value={Math.min(replayIndex, Math.max(0,snap.replayLog.length-1))} onChange={(e) => { setPlaying(false); setReplayIndex(Number(e.target.value)) }} className="mt-3 w-full" />
        <div className="mt-3 font-mono text-sm leading-7 text-text-muted whitespace-pre-wrap break-words">
          {snap.prompt.split('').map((ch, i) => {
            let cls = 'text-text-muted'
            if (i < replayText.pos) cls = 'text-text'
            if (i === replayText.pos) cls = 'bg-accent/20 text-accent'
            return <span key={i} className={cls}>{ch === ' ' ? '\u00A0' : ch}</span>
          })}
        </div>
      </div>
    </section>
  )
}
