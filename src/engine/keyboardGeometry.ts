import type { KeyboardLayoutDefinition, KeyDefinition } from '../data/layouts'

export interface KeyRect {
  code: string
  x: number
  y: number
  w: number
  h: number
  cx: number
  cy: number
  row: number
  finger: KeyDefinition['finger']
  hand: KeyDefinition['hand']
}

const ROW_CODES: string[][] = [
  ['Backquote','Digit1','Digit2','Digit3','Digit4','Digit5','Digit6','Digit7','Digit8','Digit9','Digit0','Minus','Equal','Backspace'],
  ['Tab','KeyQ','KeyW','KeyE','KeyR','KeyT','KeyY','KeyU','KeyI','KeyO','KeyP','BracketLeft','BracketRight','Backslash'],
  ['CapsLock','KeyA','KeyS','KeyD','KeyF','KeyG','KeyH','KeyJ','KeyK','KeyL','Semicolon','Quote','Enter'],
  ['ShiftLeft','KeyZ','KeyX','KeyC','KeyV','KeyB','KeyN','KeyM','Comma','Period','Slash','ShiftRight'],
  ['Space'],
]

export function getKeyboardGeometry(layout: KeyboardLayoutDefinition) {
  const byCode = new Map(layout.keys.map((k) => [k.code, k]))
  const unit = 100
  const gap = 10
  const keyH = 92
  const rowGap = 14
  // Fixed total width based on 15u row: 15*unit + 14*gap
  const boardW = 15 * unit + 14 * gap
  const rows: KeyRect[][] = []
  const all = new Map<string, KeyRect>()

  ROW_CODES.forEach((codes, rowIndex) => {
    const defs = codes.map((c) => byCode.get(c)).filter((k): k is KeyDefinition => !!k)
    const units = defs.reduce((s, k) => s + (k.width ?? 1), 0)
    const gaps = Math.max(0, defs.length - 1) * gap
    const rowW = units * unit + gaps
    let x = (boardW - rowW) / 2
    const y = rowIndex * (keyH + rowGap)
    const rowRects: KeyRect[] = []
    for (const k of defs) {
      const w = (k.width ?? 1) * unit
      const rect: KeyRect = { code: k.code, x, y, w, h: keyH, cx: x + w / 2, cy: y + keyH / 2, row: rowIndex, finger: k.finger, hand: k.hand }
      rowRects.push(rect)
      all.set(k.code, rect)
      x += w + gap
    }
    rows.push(rowRects)
  })

  const boardH = 5 * keyH + 4 * rowGap
  return { boardW, boardH, rows, byCode: all, unit, gap, keyH, rowGap }
}

export type KeyboardGeometry = ReturnType<typeof getKeyboardGeometry>
