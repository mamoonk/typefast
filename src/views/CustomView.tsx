import { useEffect, useState } from 'react'
import { sanitizeImportedText, splitIntoWordChunks } from '../engine/textSanitizer'
import { deleteCustomText, getCustomTexts, saveCustomText } from '../db/repository'
import type { CustomTextRecord } from '../db/schema'
import { TypingCanvas } from '../components/TypingCanvas'
import { useSession } from '../store/useSession'
import type { LayoutId } from '../data/layouts'

interface Props { layoutId?: LayoutId }

export function CustomView({ layoutId = 'qwerty' }: Props) {
  const [title, setTitle] = useState('')
  const [raw, setRaw] = useState('')
  const [chunkSize, setChunkSize] = useState(100)
  const [saved, setSaved] = useState<CustomTextRecord[]>([])
  const [practiceText, setPracticeText] = useState<string | null>(null)
  const [warnings, setWarnings] = useState<string[]>([])

  const load = async () => setSaved(await getCustomTexts())
  useEffect(() => { void load() }, [])

  const sanitized = raw ? sanitizeImportedText(raw) : null

  const handleImport = async (file: File) => {
    const text = await file.text()
    setRaw(text)
    setTitle(file.name.replace(/\.(txt|md|rtf)$/i, ''))
    const res = sanitizeImportedText(text)
    setWarnings(res.warnings)
  }

  const handleSave = async () => {
    const clean = sanitizeImportedText(raw).text
    if (!clean.trim()) return
    const chunks = splitIntoWordChunks(clean, chunkSize)
    await saveCustomText({
      title: title.trim() || 'Untitled',
      content: clean,
      chunkSize,
      currentChunk: 0,
      totalChunks: chunks.length,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    })
    setRaw(''); setTitle(''); setWarnings([])
    await load()
  }

  const handlePractice = (rec: CustomTextRecord) => {
    const chunks = splitIntoWordChunks(rec.content, rec.chunkSize || 100)
    const chunk = chunks[rec.currentChunk] ?? chunks[0] ?? rec.content
    setPracticeText(chunk)
  }

  const { snap, focused, setFocused, reset } = useSession({
    prompt: practiceText ?? 'Import or select a custom text to practice.',
    layoutId,
    emulatePhysicalLayout: false,
    errorMode: 'standard',
    pauseOnBlur: true,
  })

  useEffect(() => { if (practiceText) reset() }, [practiceText]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-8">
      <p className="mb-2 text-sm font-medium uppercase tracking-[0.18em] text-text-muted">Custom</p>
      <h1 className="text-3xl font-semibold text-text">Your own texts</h1>
      <p className="mt-2 text-text-muted">Import .txt/.md/.rtf, sanitize locally, split into chunks, and practice.</p>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-surface p-6">
          <h2 className="text-lg font-semibold text-text">Import / Paste</h2>
          <div className="mt-4 space-y-3">
            <input className="w-full rounded-md border border-border bg-bg px-3 py-2 text-sm text-text" placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
            <input type="file" accept=".txt,.md,.rtf,text/plain,text/markdown,application/rtf" onChange={(e) => { const f = e.target.files?.[0]; if (f) void handleImport(f); e.target.value=''; }} className="block text-sm text-text-muted" />
            <textarea className="h-48 w-full rounded-md border border-border bg-bg p-3 font-mono text-sm text-text" placeholder="Paste text here..." value={raw} onChange={(e) => setRaw(e.target.value)} />
            <div className="flex items-center gap-3">
              <label className="text-sm text-text-muted">Chunk size
                <select className="ml-2 rounded-md border border-border bg-bg px-2 py-1 text-text" value={chunkSize} onChange={(e)=>setChunkSize(Number(e.target.value))}>
                  {[50,100,150].map(n => <option key={n} value={n}>{n} words</option>)}
                </select>
              </label>
              <button type="button" className="ml-auto rounded-md bg-accent/15 px-4 py-2 text-sm text-accent hover:bg-accent/20" onClick={() => void handleSave()}>Save text</button>
            </div>
            {(sanitized?.warnings.length ?? 0) > 0 && (
              <div className="rounded-md border border-watch/30 bg-watch/10 p-3 text-sm text-watch">
                {sanitized!.warnings.join(' ')}
              </div>
            )}
            {warnings.length > 0 && warnings.some(w => !sanitized?.warnings.includes(w)) && null}
            {sanitized && <p className="text-xs text-text-muted">Preview length: {sanitized.text.length} chars · {splitIntoWordChunks(sanitized.text, chunkSize).length} chunk(s)</p>}
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-surface p-6">
          <h2 className="text-lg font-semibold text-text">Saved library</h2>
          <div className="mt-4 space-y-3">
            {saved.length === 0 && <p className="text-sm text-text-muted">No saved texts yet.</p>}
            {saved.map((t) => (
              <div key={t.id} className="rounded-lg border border-border bg-bg p-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-medium text-text">{t.title}</div>
                    <div className="text-xs text-text-muted">{t.content.split(/\s+/).filter(Boolean).length} words · Chunk {(t.currentChunk ?? 0) + 1}/{t.totalChunks || 1}</div>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" className="text-sm text-accent underline" onClick={() => handlePractice(t)}>Practice</button>
                    <button type="button" className="text-sm text-weak underline" onClick={async () => { if (t.id != null) { await deleteCustomText(t.id); await load(); } }}>Delete</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {practiceText && (
        <section className="mt-8 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-text">Custom practice</h2>
            <button type="button" className="rounded-md border border-border px-3 py-1.5 text-sm text-text-muted" onClick={() => reset()}>Restart</button>
          </div>
          <TypingCanvas snap={snap} focused={focused} fontSizePx={22} lineHeight={1.7} caretStyle="line" smoothCaret={true} onResume={() => setFocused(true)} />
          {snap.completed && <div className="rounded-lg border border-strong/30 bg-strong/5 p-3 text-sm text-text">Done. Net {Math.round(snap.netWpm)} WPM · First-pass {snap.firstPassAccuracy.toFixed(1)}%</div>}
        </section>
      )}
    </div>
  )
}
