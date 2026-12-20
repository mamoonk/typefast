import { useCallback, useEffect, useRef, useState } from 'react'
import { createTypingSession, type SessionSnapshot, type TypingSessionEngine } from '../engine/typingSession'
import { resolveEventChar, shouldIgnoreKeyEvent } from '../engine/layoutMapper'
import type { LayoutId } from '../data/layouts'
import type { ErrorMode } from '../engine/typingSession'
import { audioEngine } from '../engine/audioEngine'

export interface SessionConfig {
  prompt: string
  layoutId: LayoutId
  emulatePhysicalLayout: boolean
  errorMode: ErrorMode
  pauseOnBlur: boolean
}

export function useSession(config: SessionConfig) {
  const [engine] = useState(() => createTypingSession({ prompt: config.prompt, errorMode: config.errorMode, pauseOnBlur: config.pauseOnBlur }))
  const engineRef = useRef<TypingSessionEngine>(engine)
  const [snap, setSnap] = useState<SessionSnapshot>(() => engine.snapshot(performance.now()))
  const [focused, setFocused] = useState(true)
  const configRef = useRef(config)
  useEffect(() => { configRef.current = config }, [config])

  const sync = useCallback(() => {
    setSnap(engineRef.current.snapshot(performance.now()))
  }, [])

  const reset = useCallback((nextPrompt?: string) => {
    const c = configRef.current
    const prompt = nextPrompt ?? c.prompt
    engineRef.current = createTypingSession({ prompt, errorMode: c.errorMode, pauseOnBlur: c.pauseOnBlur })
    setSnap(engineRef.current.snapshot(performance.now()))
  }, [])

  // reset when config prompt/errorMode changes
  useEffect(() => {
    engineRef.current = createTypingSession({ prompt: config.prompt, errorMode: config.errorMode, pauseOnBlur: config.pauseOnBlur })
    setSnap(engineRef.current.snapshot(performance.now()))
  }, [config.prompt, config.errorMode, config.pauseOnBlur])

  useEffect(() => {
    const onBlur = () => {
      setFocused(false)
      engineRef.current.pause(performance.now())
      sync()
    }
    const onFocus = () => {
      setFocused(true)
      engineRef.current.resume(performance.now())
      sync()
    }
    window.addEventListener('blur', onBlur)
    window.addEventListener('focus', onFocus)
    return () => {
      window.removeEventListener('blur', onBlur)
      window.removeEventListener('focus', onFocus)
    }
  }, [sync])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const c = configRef.current
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault()
        reset()
        return
      }
      if (e.metaKey || e.ctrlKey || e.altKey) {
        // allow other app hotkeys handled elsewhere
        return
      }
      if (e.key === 'Escape') return
      if (e.key === 'Tab') {
        e.preventDefault()
        const prompt = engineRef.current.prompt
        const cursor = engineRef.current.cursor
        const expected = prompt[cursor]
        if (expected === '\t') {
          const now = performance.now()
          engineRef.current.handleChar('\t', now)
          audioEngine.playKeypress(true)
          sync()
          return
        }
        // restart (double-press if in progress handled by UI; here simple restart)
        reset()
        return
      }
      if (e.key === 'Backspace') {
        e.preventDefault()
        const now = performance.now()
        engineRef.current.handleBackspace(now)
        audioEngine.playKeypress(true)
        sync()
        return
      }
      if (shouldIgnoreKeyEvent(e)) return

      const ch = resolveEventChar(c.layoutId, e, c.emulatePhysicalLayout)
      if (ch === null) return
      e.preventDefault()
      if (!focused) setFocused(true)
      const now = performance.now()
      const beforeCursor = engineRef.current.cursor
      const ok = engineRef.current.handleChar(ch, now)
      const after = engineRef.current.snapshot(now)
      const expected = after.prompt[beforeCursor]
      const wasCorrect = ok && expected === ch
      audioEngine.playKeypress(wasCorrect)
      if (!wasCorrect && !ok) audioEngine.playError()
      if (after.completed) audioEngine.playComplete()
      setSnap(after)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [focused, reset, sync])

  // tick for timer display
  useEffect(() => {
    if (!snap.started || snap.completed) return
    const id = window.setInterval(() => sync(), 250)
    return () => window.clearInterval(id)
  }, [snap.started, snap.completed, sync])

  return { snap, focused, setFocused, reset }
}
