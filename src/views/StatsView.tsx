import { useEffect, useMemo, useState } from 'react'
import { getRecentSessions, getKeyAttempts } from '../db/repository'
import type { TypingSessionRecord, KeyAttemptRecord } from '../db/schema'
import { getLayout, type LayoutId } from '../data/layouts'
import { isSameFingerBigram } from '../engine/layoutMapper'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'

interface Props { layoutId?: LayoutId }

type HeatLevel = 'strong' | 'watch' | 'weak' | 'low'

export function StatsView({ layoutId = 'qwerty' }: Props) {
  const [sessions, setSessions] = useState<TypingSessionRecord[]>([])
  const [attempts, setAttempts] = useState<KeyAttemptRecord[]>([])
  const [windowSize, setWindowSize] = useState<50 | 200 | 'all'>(200)
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const layout = getLayout(layoutId)

  useEffect(() => { void getRecentSessions(200).then(setSessions) }, [])
  useEffect(() => { void getKeyAttempts(layoutId, undefined, 500).then(setAttempts) }, [layoutId])

  const keyStats = useMemo(() => {
    const byKey = new Map<string, KeyAttemptRecord[]>()
    for (const a of attempts) {
      if (a.layoutId !== layoutId) continue
      const arr = byKey.get(a.expected) ?? []
      arr.push(a)
      byKey.set(a.expected, arr)
    }
    const out: Record<string, { attempts: number; accuracy: number; avgLatency: number; level: HeatLevel; correct: number }> = {}
    for (const [k, arr] of byKey) {
      const slice = windowSize === 'all' ? arr : arr.slice(0, windowSize)
      const n = slice.length
      const correct = slice.filter((x) => x.isCorrect).length
      const lat = slice.map((x) => x.latencyMs).filter((x): x is number => x !== null && x <= 3000)
      const avgLatency = lat.length ? lat.reduce((a, b) => a + b, 0) / lat.length : 0
      const accuracy = n ? (correct / n) * 100 : 100
      let level: HeatLevel = 'low'
      if (n >= 10) {
        if (accuracy >= 97 && (avgLatency === 0 || avgLatency <= 350)) level = 'strong'
        else if (accuracy < 92 || avgLatency > 472) level = 'weak'
        else level = 'watch'
      }
      out[k] = { attempts: n, accuracy, avgLatency, level, correct }
    }
    return out
  }, [attempts, layoutId, windowSize])

  const confusion = useMemo(() => {
    if (!selectedKey) return []
    const rows = attempts.filter((a) => a.layoutId === layoutId && a.expected === selectedKey && !a.isCorrect)
    const map = new Map<string, number>()
    for (const r of rows) map.set(r.actual, (map.get(r.actual) ?? 0) + 1)
    return Array.from(map.entries()).sort((a,b)=>b[1]-a[1]).slice(0, 8).map(([actual,count]) => ({ actual, count }))
  }, [attempts, layoutId, selectedKey])

  const bigrams = useMemo(() => {
    const map = new Map<string, { attempts: number; correct: number; latencySum: number; latencyCount: number }>()
    for (const a of attempts) {
      if (a.layoutId !== layoutId || !a.prevChar) continue
      const key = `${a.prevChar}${a.expected}`
      const v = map.get(key) ?? { attempts: 0, correct: 0, latencySum: 0, latencyCount: 0 }
      v.attempts++
      if (a.isCorrect) v.correct++
      if (a.latencyMs !== null && a.latencyMs <= 3000) { v.latencySum += a.latencyMs; v.latencyCount++ }
      map.set(key, v)
    }
    return Array.from(map.entries()).map(([seq, v]) => ({
      seq,
      attempts: v.attempts,
      errorRate: v.attempts ? ((v.attempts - v.correct) / v.attempts) * 100 : 0,
      avgLatency: v.latencyCount ? v.latencySum / v.latencyCount : 0,
      sfb: seq.length === 2 ? isSameFingerBigram(layout, seq[0], seq[1]) : false,
    })).sort((a,b) => b.errorRate - a.errorRate || b.avgLatency - a.avgLatency).slice(0, 15)
  }, [attempts, layoutId, layout])

  const trend = useMemo(() => sessions.slice().reverse().map((s, i) => ({
    i: i + 1, netWpm: Math.round(s.netWpm), rawWpm: Math.round(s.rawWpm), acc: Number(s.firstPassAccuracy.toFixed(1)),
  })), [sessions])

  const streak = useMemo(() => {
    const days = new Set(sessions.map((s) => new Date(s.createdAt).toDateString()))
    let cur = 0
    for (let i = 0; i < 365; i++) {
      const d = new Date(); d.setDate(d.getDate() - i)
      if (days.has(d.toDateString())) cur++
      else if (i === 0) continue
      else break
    }
    return cur
  }, [sessions])

  const activity90 = useMemo(() => {
    const days = new Map<string, number>()
    for (const s of sessions) {
      const k = new Date(s.createdAt).toISOString().slice(0, 10)
      days.set(k, (days.get(k) ?? 0) + 1)
    }
    const out: { date: string; count: number }[] = []
    for (let i = 89; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i)
      const k = d.toISOString().slice(0, 10)
      out.push({ date: k, count: days.get(k) ?? 0 })
    }
    return out
  }, [sessions])

  function levelColor(level: HeatLevel): string {
    if (level === 'strong') return 'bg-strong/20 border-strong/40 text-strong'
    if (level === 'watch') return 'bg-watch/20 border-watch/40 text-watch'
    if (level === 'weak') return 'bg-weak/20 border-weak/40 text-weak'
    return 'bg-surface-elevated border-border text-text-muted'
  }

  const selectedStats = selectedKey ? (keyStats[selectedKey] ?? keyStats[selectedKey.toLowerCase()]) : null

  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-sm font-medium uppercase tracking-[0.18em] text-text-muted">Stats</p>
          <h1 className="text-3xl font-semibold text-text">Diagnostics & progress</h1>
          <p className="mt-2 text-text-muted">Layout: {layout.name}. Current streak: <span className="text-text font-medium tabular-nums">{streak}</span> day(s).</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm text-text-muted">Window</span>
          {[50,200,'all'].map((w) => (
            <button key={String(w)} type="button" onClick={() => setWindowSize(w as 50|200|'all')} className={`rounded-md px-3 py-1.5 text-sm border ${windowSize===w ? 'border-accent text-accent bg-accent/10':'border-border text-text-muted'}`}>{w}</button>
          ))}
        </div>
      </div>

      <section className="mt-8 rounded-2xl border border-border bg-surface p-6">
        <h2 className="text-lg font-semibold text-text">Key Heatmap</h2>
        <p className="mt-1 text-sm text-text-muted">Click a key for details. Color + label based on rolling accuracy and latency (min 10 samples).</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {layout.keys.filter(k => k.label.length === 1 || k.code==='Space').map((k) => {
            const char = k.code === 'Space' ? ' ' : k.label
            const s = keyStats[char] ?? keyStats[char.toLowerCase()]
            const level = s?.level ?? 'low'
            const selected = selectedKey === char || selectedKey === char.toLowerCase()
            return (
              <button type="button" key={k.code} onClick={() => setSelectedKey(char)} className={`rounded-md border px-2 py-2 min-w-[2.5rem] text-center ${levelColor(level)} ${selected ? 'ring-2 ring-accent' : ''}`} title={`${char} · ${s?.attempts ?? 0} samples`}>
                <div className="font-mono text-sm">{k.code==='Space' ? '␣' : k.label}</div>
                <div className="text-[10px] uppercase">{level}</div>
              </button>
            )
          })}
        </div>

        {selectedKey && (
          <div className="mt-5 rounded-xl border border-border bg-bg p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold text-text">Key detail: <span className="font-mono text-accent">{selectedKey === ' ' ? 'Space' : selectedKey}</span></h3>
                <p className="mt-1 text-sm text-text-muted">Samples: {selectedStats?.attempts ?? 0} · Accuracy: {selectedStats?.accuracy.toFixed(1) ?? '—'}% · Avg latency: {Math.round(selectedStats?.avgLatency ?? 0)}ms · Status: {selectedStats?.level ?? 'low'}</p>
              </div>
              <button type="button" className="rounded-md border border-border px-3 py-1.5 text-sm text-text-muted hover:text-text" onClick={() => { localStorage.setItem('keyflow:drillKey', selectedKey); window.location.hash = '#/practice'; }}>Practice this key</button>
            </div>
            <div className="mt-3">
              <div className="text-xs uppercase tracking-wider text-text-muted">Confusion matrix (typed instead)</div>
              {confusion.length === 0 ? <p className="mt-2 text-sm text-text-muted">No misses recorded for this key in the current window.</p> : (
                <div className="mt-2 flex flex-wrap gap-2">
                  {confusion.map((c) => (
                    <span key={c.actual} className="rounded-md border border-border bg-surface px-2 py-1 text-sm"><span className="font-mono text-text">{c.actual === ' ' ? '␣' : c.actual}</span> <span className="text-text-muted tabular-nums">×{c.count}</span></span>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      <section className="mt-6 rounded-2xl border border-border bg-surface p-6">
        <h2 className="text-lg font-semibold text-text">Practice Consistency (last 90 days)</h2>
        <div className="mt-4 grid grid-cols-[repeat(30,minmax(0,1fr))] gap-1 sm:grid-cols-[repeat(45,minmax(0,1fr))] lg:grid-cols-[repeat(90,minmax(0,1fr))]">
          {activity90.map((d) => (
            <div key={d.date} title={`${d.date}: ${d.count} session(s)`} className={`h-3 rounded-[2px] ${d.count === 0 ? 'bg-border/50' : d.count === 1 ? 'bg-strong/35' : d.count < 4 ? 'bg-strong/60' : 'bg-strong'}`} />
          ))}
        </div>
        <p className="mt-2 text-xs text-text-muted">Darker = more sessions that day.</p>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-surface p-6">
          <h2 className="text-lg font-semibold text-text">Slow / Weak Bigrams</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-text-muted"><tr><th className="py-2">Seq</th><th>Attempts</th><th>Error %</th><th>Avg ms</th><th>SFB</th></tr></thead>
              <tbody>
                {bigrams.length === 0 && <tr><td colSpan={5} className="py-4 text-text-muted">No data yet. Complete some sessions.</td></tr>}
                {bigrams.map((b) => (
                  <tr key={b.seq} className="border-t border-border/60">
                    <td className="py-2 font-mono text-text">{b.seq.replace(' ', '␣')}</td>
                    <td className="tabular-nums">{b.attempts}</td>
                    <td className="tabular-nums">{b.errorRate.toFixed(1)}%</td>
                    <td className="tabular-nums">{Math.round(b.avgLatency)}</td>
                    <td>{b.sfb ? <span className="rounded bg-watch/15 px-1.5 py-0.5 text-xs text-watch">SFB</span> : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-surface p-6">
          <h2 className="text-lg font-semibold text-text">Trend</h2>
          <p className="mt-1 text-sm text-text-muted">Net/Raw WPM and first-pass accuracy across recent sessions.</p>
          <div className="mt-4 h-64">
            {trend.length === 0 ? <div className="flex h-full items-center justify-center text-text-muted">No sessions yet.</div> : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trend}>
                  <CartesianGrid stroke="var(--app-border)" strokeDasharray="3 3" />
                  <XAxis dataKey="i" stroke="var(--app-text-muted)" />
                  <YAxis stroke="var(--app-text-muted)" />
                  <Tooltip contentStyle={{ background: 'var(--app-surface-elevated)', border: '1px solid var(--app-border)', color: 'var(--app-text)' }} />
                  <Line type="monotone" dataKey="netWpm" stroke="var(--app-accent)" dot={false} name="Net WPM" />
                  <Line type="monotone" dataKey="rawWpm" stroke="var(--app-text-muted)" dot={false} name="Raw WPM" />
                  <Line type="monotone" dataKey="acc" stroke="var(--app-strong)" dot={false} name="Accuracy %" />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>
      </div>

      <section className="mt-6 rounded-2xl border border-border bg-surface p-6">
        <h2 className="text-lg font-semibold text-text">Recent Sessions</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-text-muted"><tr><th className="py-2">When</th><th>Mode</th><th>Layout</th><th>Net WPM</th><th>Accuracy</th><th>Consistency</th></tr></thead>
            <tbody>
              {sessions.slice(0,15).map((s) => (
                <tr key={s.id} className="border-t border-border/60">
                  <td className="py-2 text-text-muted">{new Date(s.createdAt).toLocaleString()}</td>
                  <td>{s.mode}</td><td>{s.layoutId}</td>
                  <td className="tabular-nums text-text">{Math.round(s.netWpm)}</td>
                  <td className="tabular-nums">{s.firstPassAccuracy.toFixed(1)}%</td>
                  <td className="tabular-nums">{s.consistency}%</td>
                </tr>
              ))}
              {sessions.length === 0 && <tr><td colSpan={6} className="py-4 text-text-muted">No sessions yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
