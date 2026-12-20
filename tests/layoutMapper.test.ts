import { describe, expect, it } from 'vitest'
import { QWERTY, COLEMAK, getLayout } from '../src/data/layouts'
import { charFromCode, isSameFingerBigram, oppositeShiftForChar, resolveChar, resolveEventChar, shouldIgnoreKeyEvent } from '../src/engine/layoutMapper'

describe('layoutMapper', () => {
  it('resolves basic QWERTY chars', () => {
    const a = resolveChar(QWERTY, 'a')
    expect(a?.code).toBe('KeyA')
    expect(a?.finger).toBe('LP')
    expect(a?.requiresShift).toBe(false)
  })

  it('detects opposite-hand shift for uppercase A (QWERTY)', () => {
    expect(oppositeShiftForChar(QWERTY, 'A')).toBe('ShiftRight')
  })

  it('detects opposite-hand shift for uppercase J (QWERTY)', () => {
    expect(oppositeShiftForChar(QWERTY, 'J')).toBe('ShiftLeft')
  })

  it('emulates Colemak physical mapping', () => {
    // Physical KeyD maps to 's' in Colemak, KeyF maps to 't'
    expect(charFromCode(COLEMAK, 'KeyD', false)).toBe('s')
    expect(charFromCode(COLEMAK, 'KeyF', false)).toBe('t')
  })

  it('resolveEventChar uses physical code in emulation mode', () => {
    const ch = resolveEventChar('colemak', { key: 'd', code: 'KeyD', shiftKey: false }, true)
    expect(ch).toBe('s')
  })

  it('resolveEventChar trusts key when emulation off', () => {
    const ch = resolveEventChar('colemak', { key: 'd', code: 'KeyD', shiftKey: false }, false)
    expect(ch).toBe('d')
  })

  it('detects same-finger bigrams', () => {
    // QWERTY: 'd' and 'e' are both left middle? d=LM, e=LM yes
    expect(isSameFingerBigram(QWERTY, 'd', 'e')).toBe(true)
    // 'd' and 'k' different fingers
    expect(isSameFingerBigram(QWERTY, 'd', 'k')).toBe(false)
  })

  it('ignores modifier/shortcut/IME events', () => {
    expect(shouldIgnoreKeyEvent({ key: 'Shift', ctrlKey: false, metaKey: false, altKey: false, isComposing: false })).toBe(true)
    expect(shouldIgnoreKeyEvent({ key: 'a', ctrlKey: true, metaKey: false, altKey: false, isComposing: false })).toBe(true)
    expect(shouldIgnoreKeyEvent({ key: 'a', ctrlKey: false, metaKey: false, altKey: false, isComposing: true })).toBe(true)
    expect(shouldIgnoreKeyEvent({ key: 'a', ctrlKey: false, metaKey: false, altKey: false, isComposing: false })).toBe(false)
  })

  it('all 5 layouts exist', () => {
    for (const id of ['qwerty', 'dvorak', 'colemak', 'qwertz', 'azerty'] as const) {
      const l = getLayout(id)
      expect(l.keys.length).toBeGreaterThan(30)
      expect(l.charToKey[' '].code).toBe('Space')
    }
  })
})
