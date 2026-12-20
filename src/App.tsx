import { useEffect, useState } from 'react'
import { NavShell, type ViewId } from './components/NavShell'
import { getLayout, type LayoutId } from './data/layouts'
import { PracticeView } from './views/PracticeView'
import { LessonsView } from './views/LessonsView'
import { StatsView } from './views/StatsView'
import { CustomView } from './views/CustomView'
import { SettingsView } from './views/SettingsView'
import { audioEngine } from './engine/audioEngine'
import type { ErrorMode } from './engine/typingSession'
import { getRecentSessions } from './db/repository'

const VIEWS: ViewId[] = ['practice', 'lessons', 'stats', 'custom', 'settings']

type ThemeMode = 'dark' | 'light' | 'system'

interface StoredPrefs {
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

const PREFS_KEY = 'keyflow:prefs'

function loadPrefs(): StoredPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY)
    if (!raw) throw new Error('no prefs')
    const parsed = JSON.parse(raw) as Partial<StoredPrefs>
    const layoutId = parsed.layoutId && getLayout(parsed.layoutId) ? parsed.layoutId : 'qwerty'
    const theme: ThemeMode = parsed.theme === 'light' || parsed.theme === 'dark' || parsed.theme === 'system' ? parsed.theme : 'dark'
    const errorMode: ErrorMode = parsed.errorMode === 'stop_on_error' || parsed.errorMode === 'word_lock' ? parsed.errorMode : 'standard'
    const caretStyle = parsed.caretStyle === 'block' || parsed.caretStyle === 'underline' ? parsed.caretStyle : 'line'
    return {
      theme,
      layoutId,
      soundOn: typeof parsed.soundOn === 'boolean' ? parsed.soundOn : false,
      showKeyboard: typeof parsed.showKeyboard === 'boolean' ? parsed.showKeyboard : true,
      showHandOverlay: typeof parsed.showHandOverlay === 'boolean' ? parsed.showHandOverlay : true,
      emulatePhysicalLayout: typeof parsed.emulatePhysicalLayout === 'boolean' ? parsed.emulatePhysicalLayout : false,
      errorMode,
      pauseOnBlur: typeof parsed.pauseOnBlur === 'boolean' ? parsed.pauseOnBlur : true,
      fontSizePx: typeof parsed.fontSizePx === 'number' ? Math.min(36, Math.max(18, parsed.fontSizePx)) : 24,
      lineHeight: typeof parsed.lineHeight === 'number' ? Math.min(2, Math.max(1.5, parsed.lineHeight)) : 1.7,
      caretStyle,
      smoothCaret: typeof parsed.smoothCaret === 'boolean' ? parsed.smoothCaret : true,
    }
  } catch {
    return { theme: 'dark', layoutId: 'qwerty', soundOn: false, showKeyboard: true, showHandOverlay: true, emulatePhysicalLayout: false, errorMode: 'standard', pauseOnBlur: true, fontSizePx: 24, lineHeight: 1.7, caretStyle: 'line', smoothCaret: true }
  }
}

function savePrefs(prefs: StoredPrefs) {
  localStorage.setItem(PREFS_KEY, JSON.stringify(prefs))
}

function resolveTheme(theme: ThemeMode): 'dark' | 'light' {
  if (theme === 'system') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }
  return theme
}

function applyTheme(theme: ThemeMode) {
  const resolved = resolveTheme(theme)
  const root = document.documentElement
  root.classList.toggle('dark', resolved === 'dark')
  root.classList.toggle('light', resolved === 'light')
}

function viewFromHash(hash: string): ViewId {
  const raw = hash.replace(/^#\/?/, '').toLowerCase()
  return (VIEWS.find((v) => v === raw) ?? 'practice')
}

function App() {
  const [prefs, setPrefs] = useState<StoredPrefs>(() => loadPrefs())
  const [view, setView] = useState<ViewId>(() => viewFromHash(window.location.hash))
  const [faded, setFaded] = useState(false)
  const [streak, setStreak] = useState(0)

  useEffect(() => {
    const load = async () => {
      const sessions = await getRecentSessions(365)
      const days = new Set(sessions.map((s) => new Date(s.createdAt).toDateString()))
      let cur = 0
      for (let i = 0; i < 365; i++) {
        const d = new Date(); d.setDate(d.getDate() - i)
        if (days.has(d.toDateString())) cur++
        else if (i === 0) continue
        else break
      }
      setStreak(cur)
    }
    void load()
  }, [view])

  useEffect(() => {
    applyTheme(prefs.theme)
    savePrefs(prefs)
  }, [prefs])

  useEffect(() => {
    audioEngine.configure({ profile: prefs.soundOn ? 'soft' : 'off', volume: 0.5, errorChime: true })
  }, [prefs.soundOn])

  useEffect(() => {
    if (prefs.theme !== 'system') return
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const handler = () => applyTheme('system')
    media.addEventListener('change', handler)
    return () => media.removeEventListener('change', handler)
  }, [prefs.theme])

  useEffect(() => {
    const onHash = () => setView(viewFromHash(window.location.hash))
    window.addEventListener('hashchange', onHash)
    if (!window.location.hash) {
      window.location.hash = '#/practice'
    }
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const navigate = (next: ViewId) => {
    window.location.hash = `#/${next}`
    setView(next)
  }

  const toggleTheme = () => {
    setPrefs((p) => {
      const order: ThemeMode[] = ['dark', 'light', 'system']
      const idx = order.indexOf(p.theme)
      const next = order[(idx + 1) % order.length]
      return { ...p, theme: next }
    })
  }

  return (
    <div className="min-h-screen bg-bg text-text">
      <NavShell
        view={view}
        onNavigate={navigate}
        layoutId={prefs.layoutId}
        onLayoutChange={(layoutId) => setPrefs((p) => ({ ...p, layoutId }))}
        theme={prefs.theme}
        onToggleTheme={toggleTheme}
        soundOn={prefs.soundOn}
        onToggleSound={() => setPrefs((p) => ({ ...p, soundOn: !p.soundOn }))}
        showKeyboard={prefs.showKeyboard}
        onToggleKeyboard={() => setPrefs((p) => ({ ...p, showKeyboard: !p.showKeyboard }))}
        faded={faded && view === 'practice'}
        streak={streak}
      />
      <main>
        {view === 'practice' && (
          <PracticeView
            layoutId={prefs.layoutId}
            emulatePhysicalLayout={prefs.emulatePhysicalLayout}
            errorMode={prefs.errorMode}
            pauseOnBlur={prefs.pauseOnBlur}
            showKeyboard={prefs.showKeyboard}
            showHandOverlay={prefs.showHandOverlay}
            soundOn={prefs.soundOn}
            fontSizePx={prefs.fontSizePx}
            lineHeight={prefs.lineHeight}
            caretStyle={prefs.caretStyle}
            smoothCaret={prefs.smoothCaret}
            onToggleKeyboard={() => setPrefs((p) => ({ ...p, showKeyboard: !p.showKeyboard }))}
            onFocusModeChange={setFaded}
          />
        )}
        {view === 'lessons' && <LessonsView layoutId={prefs.layoutId} />}
        {view === 'stats' && <StatsView layoutId={prefs.layoutId} />}
        {view === 'custom' && <CustomView />}
        {view === 'settings' && <SettingsView prefs={prefs} onChange={setPrefs} onReset={async () => {}} />}
      </main>
      <footer className="border-t border-border px-6 py-4 text-center text-xs text-text-muted">
        <span className="font-medium text-text">KeyFlow</span> — local-first typing tutor. Layout: {getLayout(prefs.layoutId).name}.
      </footer>
    </div>
  )
}

export default App
