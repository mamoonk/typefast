import { useEffect, useMemo, useRef } from 'react'
import type { SessionSnapshot } from '../engine/typingSession'

interface TypingCanvasProps {
  snap: SessionSnapshot
  focused: boolean
  fontSizePx: number
  lineHeight: number
  caretStyle: 'line' | 'block' | 'underline'
  smoothCaret: boolean
  onResume: () => void
}

function charClass(state: string): string {
  switch (state) {
    case 'correct': return 'text-text'
    case 'corrected': return 'text-watch underline decoration-watch/50'
    case 'incorrect': return 'text-weak bg-weak/10 rounded-[2px]'
    case 'extra': return 'text-red-300 underline decoration-red-400'
    default: return 'text-text-muted'
  }
}

function wrapLines(text: string, maxChars: number): string[] {
  // Preserve every character so indices align with the prompt.
  const lines: string[] = []
  let i = 0
  while (i < text.length) {
    const remaining = text.length - i
    if (remaining <= maxChars) {
      lines.push(text.slice(i))
      break
    }
    // try to break at last space within window
    let breakAt = -1
    for (let j = i + maxChars; j > i; j--) {
      if (text[j - 1] === ' ') {
        breakAt = j
        break
      }
    }
    if (breakAt === -1) breakAt = i + maxChars
    lines.push(text.slice(i, breakAt))
    i = breakAt
  }
  return lines.length ? lines : ['']
}

export function TypingCanvas({ snap, focused, fontSizePx, lineHeight, caretStyle, smoothCaret, onResume }: TypingCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null)

  const lines = useMemo(() => wrapLines(snap.prompt, 58), [snap.prompt])

  // map global index to line/col
  const lineStarts = useMemo(() => {
    const starts: number[] = []
    let pos = 0
    for (const line of lines) {
      starts.push(pos)
      pos += line.length
    }
    return starts
  }, [lines])

  const currentLineIndex = useMemo(() => {
    let idx = 0
    for (let i = 0; i < lineStarts.length; i++) {
      if (snap.cursor >= lineStarts[i]) idx = i
    }
    return idx
  }, [lineStarts, snap.cursor])

  // show 3 lines window: keep current line as middle when possible
  const windowStart = Math.max(0, Math.min(currentLineIndex - 1, Math.max(0, lines.length - 3)))
  const visible = lines.slice(windowStart, windowStart + 3)

  useEffect(() => {
    // keep focus hint clickable area ready
  }, [])

  return (
    <div
      ref={containerRef}
      className="relative rounded-2xl border border-border bg-surface px-8 py-8"
      onClick={onResume}
      role="region"
      aria-label="Typing area"
    >
      {!focused && snap.started && !snap.completed && (
        <div className="absolute inset-0 z-10 flex items-center justify-center rounded-2xl bg-bg/70 backdrop-blur-[2px]">
          <div className="rounded-lg border border-border bg-surface-elevated px-4 py-3 text-sm text-text">
            Click or press any key to resume
          </div>
        </div>
      )}
      <div
        className="overflow-hidden font-mono"
        style={{ fontSize: fontSizePx, lineHeight: String(lineHeight), minHeight: `calc(${fontSizePx}px * ${lineHeight} * 3)` }}
      >
        <div className="space-y-1">
          {visible.map((line, vi) => {
            const lineIndex = windowStart + vi
            const start = lineStarts[lineIndex] ?? 0
            return (
              <div key={`${lineIndex}-${start}`} className="whitespace-pre-wrap break-words">
                {Array.from(line).map((ch, i) => {
                  const global = start + i
                  const state = snap.states[global] ?? 'untyped'
                  const isCursor = global === snap.cursor && !snap.completed
                  const display = ch === ' ' ? (state === 'incorrect' ? '␣' : '\u00A0') : ch
                  return (
                    <span key={global} className={`relative ${charClass(state)}`}>
                      {isCursor && (
                        <span
                          className={`absolute ${caretStyle === 'block' ? 'inset-0 bg-accent/25' : caretStyle === 'underline' ? 'left-0 right-0 bottom-0 h-[2px] bg-accent' : 'left-0 top-[10%] bottom-[10%] w-[2px] bg-accent'} ${smoothCaret ? 'transition-all duration-75' : ''}`}
                          aria-hidden="true"
                        />
                      )}
                      {display}
                    </span>
                  )
                })}
                {/* cursor at end of line */}
                {snap.cursor === start + line.length && !snap.completed && (
                  <span className="relative inline-block w-0">
                    <span
                      className={`absolute ${caretStyle === 'block' ? 'left-0 top-0 h-[1.2em] w-[0.6em] bg-accent/25' : caretStyle === 'underline' ? 'left-0 top-[1.1em] h-[2px] w-[0.6em] bg-accent' : 'left-0 top-[0.1em] h-[1em] w-[2px] bg-accent'} ${smoothCaret ? 'transition-all duration-75' : ''}`}
                      aria-hidden="true"
                    />
                  </span>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
