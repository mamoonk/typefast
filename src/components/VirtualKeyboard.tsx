import { useMemo } from 'react'
import type { KeyboardLayoutDefinition } from '../data/layouts'
import { resolveChar, oppositeShiftForChar } from '../engine/layoutMapper'
import { HandOverlay } from './HandOverlay'

interface VirtualKeyboardProps {
  layout: KeyboardLayoutDefinition
  nextChar: string | null
  pressedCode: string | null
  showHeatmap?: boolean
  heatmap?: Record<string, 'strong' | 'watch' | 'weak' | 'low'>
  showHandOverlay?: boolean
}

const FINGER_COLORS: Record<string, string> = {
  LP: 'bg-orange-500/15 border-orange-500/30',
  LR: 'bg-yellow-500/15 border-yellow-500/30',
  LM: 'bg-green-500/15 border-green-500/30',
  LI: 'bg-cyan-500/15 border-cyan-500/30',
  RI: 'bg-blue-500/15 border-blue-500/30',
  RM: 'bg-violet-500/15 border-violet-500/30',
  RR: 'bg-pink-500/15 border-pink-500/30',
  RP: 'bg-rose-500/15 border-rose-500/30',
  TH: 'bg-slate-500/15 border-slate-500/30',
}

function heatClass(level?: string): string {
  if (level === 'strong') return 'ring-1 ring-strong bg-strong/15'
  if (level === 'watch') return 'ring-1 ring-watch bg-watch/15'
  if (level === 'weak') return 'ring-1 ring-weak bg-weak/15'
  if (level === 'low') return 'opacity-60'
  return ''
}

export function VirtualKeyboard({ layout, nextChar, pressedCode, showHeatmap = false, heatmap = {}, showHandOverlay = false }: VirtualKeyboardProps) {
  const next = useMemo(() => (nextChar ? resolveChar(layout, nextChar) : null), [layout, nextChar])
  const shiftCode = useMemo(() => (nextChar ? oppositeShiftForChar(layout, nextChar) : null), [layout, nextChar])
  const activeFinger = next?.finger ?? null

  const rows = useMemo(() => {
    const byRow = new Map<number, typeof layout.keys>()
    for (const k of layout.keys) {
      const arr = byRow.get(k.row) ?? []
      arr.push(k)
      byRow.set(k.row, arr)
    }
    // sort by a natural order based on common key positions
    const order = ['Backquote','Digit1','Digit2','Digit3','Digit4','Digit5','Digit6','Digit7','Digit8','Digit9','Digit0','Minus','Equal','Backspace',
      'Tab','KeyQ','KeyW','KeyE','KeyR','KeyT','KeyY','KeyU','KeyI','KeyO','KeyP','BracketLeft','BracketRight','Backslash',
      'CapsLock','KeyA','KeyS','KeyD','KeyF','KeyG','KeyH','KeyJ','KeyK','KeyL','Semicolon','Quote','Enter',
      'ShiftLeft','KeyZ','KeyX','KeyC','KeyV','KeyB','KeyN','KeyM','Comma','Period','Slash','ShiftRight',
      'Space']
    for (const [row, arr] of byRow) {
      arr.sort((a,b) => order.indexOf(a.code) - order.indexOf(b.code))
      byRow.set(row, arr)
    }
    return [0,1,2,3,4].map((r) => byRow.get(r) ?? [])
  }, [layout])

  return (
    <div className="mx-auto w-full max-w-5xl rounded-2xl border border-border bg-surface p-4">
      <div className="relative">
      {showHandOverlay && <HandOverlay layout={layout} nextChar={nextChar} activeFinger={activeFinger} pressedCode={pressedCode} />}
      <div className="relative z-0 flex flex-col gap-1.5">
        {rows.map((row, rowIndex) => (
          <div key={rowIndex} className="flex gap-1.5 justify-center">
            {row.map((k) => {
              const isNext = next?.code === k.code
              const isShiftHint = shiftCode === k.code
              const isPressed = pressedCode === k.code
              const fingerClass = FINGER_COLORS[k.finger] ?? 'bg-surface-elevated border-border'
              const hClass = showHeatmap ? heatClass(heatmap[k.label] ?? heatmap[k.label.toLowerCase()]) : ''
              const width = `${(k.width ?? 1) * 3.2}rem`
              return (
                <div
                  key={k.code}
                  className={`relative flex h-11 items-center justify-center rounded-md border px-1 font-mono text-xs select-none transition-all ${fingerClass} ${hClass} ${isNext ? 'ring-2 ring-accent shadow-[0_0_0_1px_var(--color-accent)] scale-[1.02]' : ''} ${isShiftHint ? 'ring-2 ring-watch' : ''} ${isPressed ? 'translate-y-[1px] bg-accent/20' : ''}`}
                  style={{ width, minWidth: width }}
                  title={`${k.code}${k.isHomeBump ? ' (home bump)' : ''}`}
                >
                  <span className="flex flex-col items-center leading-none">
                    {k.shiftLabel && k.shiftLabel !== k.label && <span className="text-[9px] text-text-muted">{k.shiftLabel}</span>}
                    <span className={isNext ? 'text-accent font-semibold' : 'text-text'}>{k.label === 'Space' ? '' : k.label}</span>
                  </span>
                  {k.isHomeBump && <span className="absolute bottom-1 h-0.5 w-3 rounded bg-text-muted/50" />}
                </div>
              )
            })}
          </div>
        ))}
      </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-text-muted">
        <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-accent"></span>Next key</span>
        <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-watch"></span>Shift</span>
        <span>F/J bumps shown on home row</span>
      </div>
    </div>
  )
}
