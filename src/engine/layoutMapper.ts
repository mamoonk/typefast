import type { KeyboardLayoutDefinition, LayoutId } from '../data/layouts'
import { getLayout } from '../data/layouts'

export interface ResolvedKey {
  char: string
  code: string
  requiresShift: boolean
  finger: import('../data/layouts').FingerId
  hand: 'L' | 'R'
}

export function isModifierKey(key: string): boolean {
  return key === 'Shift' || key === 'Alt' || key === 'Control' || key === 'Meta' || key === 'CapsLock'
}

export function shouldIgnoreKeyEvent(e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'isComposing'>): boolean {
  if (e.isComposing) return true
  if (e.ctrlKey || e.metaKey || e.altKey) return true
  if (isModifierKey(e.key)) return true
  return false
}

export function charFromCode(layout: KeyboardLayoutDefinition, code: string, shift: boolean): string | null {
  const key = layout.keys.find((k) => k.code === code)
  if (!key) return null
  if (key.code === 'Space') return ' '
  if (key.code === 'Enter') return '\n'
  if (key.code === 'Tab') return '\t'
  if (key.code === 'Backspace' || key.code === 'CapsLock' || key.code.startsWith('Shift')) return null
  if (shift) return key.shiftLabel ?? key.label.toUpperCase()
  return key.label
}

/** Resolve the physical key for a logical character on a layout. */
export function resolveChar(layout: KeyboardLayoutDefinition, ch: string): ResolvedKey | null {
  const mapping = layout.charToKey[ch]
  if (!mapping) return null
  const keyDef = layout.keys.find((k) => k.code === mapping.code)
  if (!keyDef) return null
  return {
    char: ch,
    code: mapping.code,
    requiresShift: mapping.requiresShift,
    finger: keyDef.finger,
    hand: keyDef.hand,
  }
}

export function oppositeShiftForChar(layout: KeyboardLayoutDefinition, ch: string): 'ShiftLeft' | 'ShiftRight' | null {
  const resolved = resolveChar(layout, ch)
  if (!resolved || !resolved.requiresShift) return null
  return resolved.hand === 'L' ? 'ShiftRight' : 'ShiftLeft'
}

export function isSameFingerBigram(layout: KeyboardLayoutDefinition, a: string, b: string): boolean {
  if (a === ' ' || b === ' ' || a === '\n' || b === '\n' || a === '\t' || b === '\t') return false
  const ra = resolveChar(layout, a)
  const rb = resolveChar(layout, b)
  if (!ra || !rb) return false
  return ra.finger === rb.finger
}

export function resolveEventChar(
  layoutId: LayoutId,
  e: Pick<KeyboardEvent, 'key' | 'code' | 'shiftKey'>,
  emulatePhysicalLayout: boolean,
): string | null {
  const layout = getLayout(layoutId)
  if (emulatePhysicalLayout) {
    return charFromCode(layout, e.code, e.shiftKey)
  }
  // Trust e.key for the character, but only for printable chars / whitespace we handle
  if (e.key === 'Enter') return '\n'
  if (e.key === 'Tab') return '\t'
  if (e.key === ' ') return ' '
  if (e.key.length === 1) return e.key
  return null
}
