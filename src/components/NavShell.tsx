import type { LayoutId } from '../data/layouts'
import { LAYOUTS } from '../data/layouts'

export type ViewId = 'practice' | 'lessons' | 'stats' | 'custom' | 'settings'

interface NavShellProps {
  view: ViewId
  onNavigate: (view: ViewId) => void
  layoutId: LayoutId
  onLayoutChange: (id: LayoutId) => void
  theme: 'dark' | 'light' | 'system'
  onToggleTheme: () => void
  soundOn: boolean
  onToggleSound: () => void
  showKeyboard: boolean
  onToggleKeyboard: () => void
  faded: boolean
  streak?: number
}

const TABS: { id: ViewId; label: string }[] = [
  { id: 'practice', label: 'Practice' },
  { id: 'lessons', label: 'Lessons' },
  { id: 'stats', label: 'Stats' },
  { id: 'custom', label: 'Custom' },
  { id: 'settings', label: 'Settings' },
]

function IconSun() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  )
}
function IconMoon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </svg>
  )
}
function IconVolume() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><path d="M15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14" />
    </svg>
  )
}
function IconVolumeOff() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><line x1="22" x2="16" y1="9" y2="15" /><line x1="16" x2="22" y1="9" y2="15" />
    </svg>
  )
}
function IconKeyboard() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect width="20" height="16" x="2" y="4" rx="2" /><path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 12h.01M12 12h.01M16 12h.01M7 16h10" />
    </svg>
  )
}

export function NavShell({
  view,
  onNavigate,
  layoutId,
  onLayoutChange,
  theme,
  onToggleTheme,
  soundOn,
  onToggleSound,
  showKeyboard,
  onToggleKeyboard,
  faded,
  streak = 0,
}: NavShellProps) {
  return (
    <header
      className={`sticky top-0 z-40 border-b border-border bg-bg/95 backdrop-blur transition-opacity duration-200 ${faded ? 'opacity-15 pointer-events-none' : 'opacity-100'}`}
      style={{ minHeight: 56 }}
    >
      <div className="mx-auto flex min-h-[56px] w-full max-w-7xl items-center gap-4 px-4">
        <button
          type="button"
          className="mr-2 flex items-center gap-2 rounded-md px-1 py-1 text-text"
          onClick={() => onNavigate('practice')}
          aria-label="KeyFlow home"
        >
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-accent/15 font-mono text-sm font-bold text-accent">K</span>
          <span className="font-semibold tracking-tight">KeyFlow</span>
        </button>

        <nav aria-label="Primary" className="flex items-center gap-1">
          {TABS.map((tab) => {
            const active = tab.id === view
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onNavigate(tab.id)}
                className={`rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                  active ? 'bg-surface-elevated text-accent' : 'text-text-muted hover:text-text hover:bg-surface'
                }`}
                aria-current={active ? 'page' : undefined}
              >
                {tab.label}
              </button>
            )
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <span className="hidden items-center gap-1 rounded-full border border-border bg-surface px-2.5 py-1 text-xs text-text-muted sm:inline-flex" title="Daily streak">
            <span aria-hidden="true">🔥</span>
            <span className="tabular-nums">{streak}</span>
            <span className="sr-only">day streak</span>
          </span>

          <label className="sr-only" htmlFor="layout-select">Keyboard layout</label>
          <select
            id="layout-select"
            className="h-9 rounded-md border border-border bg-surface px-2 text-sm text-text outline-none hover:bg-surface-elevated"
            value={layoutId}
            onChange={(e) => onLayoutChange(e.target.value as LayoutId)}
            aria-label="Active keyboard layout"
          >
            {Object.values(LAYOUTS).map((l) => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </select>

          <button
            type="button"
            className={`inline-flex h-9 w-9 items-center justify-center rounded-md border border-border transition-colors ${showKeyboard ? 'bg-surface-elevated text-accent' : 'bg-surface text-text-muted hover:text-text'}`}
            onClick={onToggleKeyboard}
            aria-label={showKeyboard ? 'Hide virtual keyboard' : 'Show virtual keyboard'}
            aria-pressed={showKeyboard}
            title="Virtual keyboard (Ctrl/Cmd+K)"
          >
            <IconKeyboard />
          </button>

          <button
            type="button"
            className={`inline-flex h-9 w-9 items-center justify-center rounded-md border border-border transition-colors ${soundOn ? 'bg-surface-elevated text-accent' : 'bg-surface text-text-muted hover:text-text'}`}
            onClick={onToggleSound}
            aria-label={soundOn ? 'Mute sound' : 'Enable sound'}
            aria-pressed={soundOn}
            title="Sound"
          >
            {soundOn ? <IconVolume /> : <IconVolumeOff />}
          </button>

          <button
            type="button"
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-border bg-surface text-text-muted transition-colors hover:bg-surface-elevated hover:text-text"
            onClick={onToggleTheme}
            aria-label={`Theme: ${theme}. Click to toggle.`}
            title={`Theme: ${theme}`}
          >
            {theme === 'light' ? <IconSun /> : <IconMoon />}
          </button>
        </div>
      </div>
    </header>
  )
}
