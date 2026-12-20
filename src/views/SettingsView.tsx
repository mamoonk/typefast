import { useState } from 'react'
import { exportAllData, exportSessionsCsv, importAllData, resetAllData } from '../db/repository'
import type { LayoutId } from '../data/layouts'
import type { ErrorMode } from '../engine/typingSession'
import { ConfirmModal } from '../components/ConfirmModal'

type ThemeMode = 'dark' | 'light' | 'system'
interface Prefs {
  theme: ThemeMode
  layoutId: LayoutId
  soundOn: boolean
  showKeyboard: boolean
  showHandOverlay: boolean
  emulatePhysicalLayout: boolean
  errorMode: ErrorMode
  pauseOnBlur: boolean
  fontSizePx: number
  lineHeight: number
  caretStyle: 'line' | 'block' | 'underline'
  smoothCaret: boolean
}

interface Props {
  prefs?: Prefs
  onChange?: (p: Prefs | ((p: Prefs) => Prefs)) => void
  onReset?: () => Promise<void>
}

function download(name: string, content: string, type: string) {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}

export function SettingsView({ prefs, onChange }: Props) {
  const [confirmReset, setConfirmReset] = useState(false)
  if (!prefs || !onChange) {
    return <div className="p-8 text-text-muted">Settings loading...</div>
  }
  const set = (patch: Partial<Prefs>) => onChange((p) => ({ ...p, ...patch }))

  const handleExportJson = async () => {
    const data = await exportAllData()
    download('keyflow-backup.json', JSON.stringify(data, null, 2), 'application/json')
  }
  const handleExportCsv = async () => {
    const csv = await exportSessionsCsv()
    download('keyflow-sessions.csv', csv, 'text/csv')
  }
  const handleImport = async (file: File) => {
    const text = await file.text()
    try {
      const parsed = JSON.parse(text) as unknown
      const res = await importAllData(parsed)
      alert(res.ok ? 'Import complete.' : (res.error ?? 'Import failed'))
    } catch {
      alert('Invalid JSON file.')
    }
  }
  const handleReset = async () => {
    await resetAllData()
    localStorage.removeItem('keyflow:prefs')
    window.location.reload()
  }

  return (
    <div className="mx-auto w-full max-w-4xl px-6 py-8">
      <p className="mb-2 text-sm font-medium uppercase tracking-[0.18em] text-text-muted">Settings</p>
      <h1 className="text-3xl font-semibold text-text">Preferences</h1>

      <div className="mt-8 space-y-6">
        <section className="rounded-2xl border border-border bg-surface p-6">
          <h2 className="text-lg font-semibold text-text">Layout & Emulation</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="text-sm text-text-muted">Layout
              <select className="mt-1 block h-10 w-full rounded-md border border-border bg-bg px-3 text-text" value={prefs.layoutId} onChange={(e) => set({ layoutId: e.target.value as LayoutId })}>
                {['qwerty','dvorak','colemak','qwertz','azerty'].map((id) => <option key={id} value={id}>{id.toUpperCase()}</option>)}
              </select>
            </label>
            <label className="flex items-center gap-2 pt-6 text-sm text-text-muted">
              <input type="checkbox" checked={prefs.emulatePhysicalLayout} onChange={(e) => set({ emulatePhysicalLayout: e.target.checked })} />
              Emulate layout using physical keys (KeyboardEvent.code)
            </label>
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-surface p-6">
          <h2 className="text-lg font-semibold text-text">Error-Recovery Mode</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {([['standard','Standard'],['stop_on_error','Stop-on-Error'],['word_lock','Word-Lock']] as const).map(([id,label]) => (
              <button key={id} type="button" onClick={() => set({ errorMode: id as ErrorMode })} className={`rounded-md px-3 py-2 text-sm border ${prefs.errorMode===id ? 'border-accent bg-accent/10 text-accent' : 'border-border text-text-muted'}`}>{label}</button>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-surface p-6">
          <h2 className="text-lg font-semibold text-text">Display & Ergonomics</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="text-sm text-text-muted">Theme
              <select className="mt-1 block h-10 w-full rounded-md border border-border bg-bg px-3 text-text" value={prefs.theme} onChange={(e) => set({ theme: e.target.value as ThemeMode })}>
                <option value="dark">Dark</option><option value="light">Light</option><option value="system">System</option>
              </select>
            </label>
            <label className="text-sm text-text-muted">Caret style
              <select className="mt-1 block h-10 w-full rounded-md border border-border bg-bg px-3 text-text" value={prefs.caretStyle} onChange={(e) => set({ caretStyle: e.target.value as Prefs['caretStyle'] })}>
                <option value="line">Line</option><option value="block">Block</option><option value="underline">Underline</option>
              </select>
            </label>
            <label className="text-sm text-text-muted">Font size ({prefs.fontSizePx}px)
              <input type="range" min={18} max={36} value={prefs.fontSizePx} onChange={(e) => set({ fontSizePx: Number(e.target.value) })} className="mt-2 w-full" />
            </label>
            <label className="text-sm text-text-muted">Line height ({prefs.lineHeight.toFixed(1)})
              <input type="range" min={15} max={20} value={Math.round(prefs.lineHeight * 10)} onChange={(e) => set({ lineHeight: Number(e.target.value) / 10 })} className="mt-2 w-full" />
            </label>
            <label className="flex items-center gap-2 text-sm text-text-muted"><input type="checkbox" checked={prefs.smoothCaret} onChange={(e)=>set({smoothCaret:e.target.checked})}/>Smooth caret</label>
            <label className="flex items-center gap-2 text-sm text-text-muted"><input type="checkbox" checked={prefs.pauseOnBlur} onChange={(e)=>set({pauseOnBlur:e.target.checked})}/>Pause timer on focus loss</label>
            <label className="flex items-center gap-2 text-sm text-text-muted"><input type="checkbox" checked={prefs.showKeyboard} onChange={(e)=>set({showKeyboard:e.target.checked})}/>Show virtual keyboard</label>
            <label className="flex items-center gap-2 text-sm text-text-muted"><input type="checkbox" checked={prefs.showHandOverlay} onChange={(e)=>set({showHandOverlay:e.target.checked})}/>Show hand overlay</label>
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-surface p-6">
          <h2 className="text-lg font-semibold text-text">Audio</h2>
          <label className="mt-4 flex items-center gap-2 text-sm text-text-muted"><input type="checkbox" checked={prefs.soundOn} onChange={(e)=>set({soundOn:e.target.checked})}/>Enable procedural key sounds</label>
        </section>

        <section className="rounded-2xl border border-border bg-surface p-6">
          <h2 className="text-lg font-semibold text-text">Data Management</h2>
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" className="rounded-md border border-border bg-bg px-4 py-2 text-sm text-text hover:bg-surface-elevated" onClick={() => void handleExportJson()}>Export JSON backup</button>
            <button type="button" className="rounded-md border border-border bg-bg px-4 py-2 text-sm text-text hover:bg-surface-elevated" onClick={() => void handleExportCsv()}>Export CSV stats</button>
            <label className="rounded-md border border-border bg-bg px-4 py-2 text-sm text-text hover:bg-surface-elevated cursor-pointer">
              Import JSON backup
              <input type="file" accept="application/json,.json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void handleImport(f); e.target.value=''; }} />
            </label>
            <button type="button" className="rounded-md border border-weak/40 bg-weak/10 px-4 py-2 text-sm text-weak hover:bg-weak/15" onClick={() => setConfirmReset(true)}>Reset all data</button>
          </div>
          <p className="mt-3 text-sm text-text-muted">Import validates schema/version and will not wipe existing data on a malformed file.</p>
        </section>
      </div>
      <ConfirmModal open={confirmReset} title="Reset all local data?" message="This will permanently delete sessions, attempts, lesson progress, custom texts, and settings from this browser." confirmLabel="Reset data" onCancel={() => setConfirmReset(false)} onConfirm={() => { setConfirmReset(false); void handleReset() }} />
    </div>
  )
}
