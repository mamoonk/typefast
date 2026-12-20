export type FingerId = 'LP' | 'LR' | 'LM' | 'LI' | 'RI' | 'RM' | 'RR' | 'RP' | 'TH';
export type LayoutId = 'qwerty' | 'dvorak' | 'colemak' | 'qwertz' | 'azerty';

export interface KeyDefinition {
  code: string;
  label: string;
  shiftLabel?: string;
  width?: number;
  row: number; // 0 number row, 1 top, 2 home, 3 bottom, 4 space row
  finger: FingerId;
  hand: 'L' | 'R';
  isHomeBump?: boolean;
}

export interface KeyboardLayoutDefinition {
  id: LayoutId;
  name: string;
  keys: KeyDefinition[];
  charToKey: Record<string, { code: string; requiresShift: boolean }>;
}

type KeySeed = {
  code: string;
  label: string;
  shiftLabel?: string;
  width?: number;
  row: number;
  finger: FingerId;
  hand: 'L' | 'R';
  isHomeBump?: boolean;
};

function buildLayout(
  id: LayoutId,
  name: string,
  rows: {
    // row 0: 13 keys (Backquote + Digit1-0 + Minus + Equal)
    row0: [string, string | undefined][]; // [unshifted, shifted]
    // row 1: 13 keys (Q..P + BracketLeft + BracketRight + Backslash)
    row1: [string, string | undefined][];
    // row 2: 11 keys (A..Semicolon + Quote)
    row2: [string, string | undefined][];
    // row 3: 10 keys (Z..Slash)
    row3: [string, string | undefined][];
  },
): KeyboardLayoutDefinition {
  const row0Codes = ['Backquote', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'];
  const row0Fingers: FingerId[] = ['LP', 'LP', 'LR', 'LM', 'LI', 'LI', 'RI', 'RI', 'RM', 'RR', 'RP', 'RP', 'RP'];
  const row0Hands: ('L' | 'R')[] = ['L', 'L', 'L', 'L', 'L', 'L', 'R', 'R', 'R', 'R', 'R', 'R', 'R'];

  const row1Codes = ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP', 'BracketLeft', 'BracketRight', 'Backslash'];
  const row1Fingers: FingerId[] = ['LP', 'LR', 'LM', 'LI', 'LI', 'RI', 'RI', 'RM', 'RR', 'RP', 'RP', 'RP', 'RP'];
  const row1Hands: ('L' | 'R')[] = ['L', 'L', 'L', 'L', 'L', 'R', 'R', 'R', 'R', 'R', 'R', 'R', 'R'];

  const row2Codes = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'Quote'];
  const row2Fingers: FingerId[] = ['LP', 'LR', 'LM', 'LI', 'LI', 'RI', 'RI', 'RM', 'RR', 'RP', 'RP'];
  const row2Hands: ('L' | 'R')[] = ['L', 'L', 'L', 'L', 'L', 'R', 'R', 'R', 'R', 'R', 'R'];

  const row3Codes = ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma', 'Period', 'Slash'];
  const row3Fingers: FingerId[] = ['LP', 'LR', 'LM', 'LI', 'LI', 'RI', 'RI', 'RM', 'RR', 'RP'];
  const row3Hands: ('L' | 'R')[] = ['L', 'L', 'L', 'L', 'L', 'R', 'R', 'R', 'R', 'R'];

  const seeds: KeySeed[] = [];

  rows.row0.forEach(([label, shiftLabel], i) => {
    seeds.push({ code: row0Codes[i], label, shiftLabel, row: 0, finger: row0Fingers[i], hand: row0Hands[i] });
  });
  rows.row1.forEach(([label, shiftLabel], i) => {
    seeds.push({ code: row1Codes[i], label, shiftLabel, row: 1, finger: row1Fingers[i], hand: row1Hands[i] });
  });
  rows.row2.forEach(([label, shiftLabel], i) => {
    const bump = row2Codes[i] === 'KeyF' || row2Codes[i] === 'KeyJ';
    seeds.push({ code: row2Codes[i], label, shiftLabel, row: 2, finger: row2Fingers[i], hand: row2Hands[i], isHomeBump: bump });
  });
  rows.row3.forEach(([label, shiftLabel], i) => {
    seeds.push({ code: row3Codes[i], label, shiftLabel, row: 3, finger: row3Fingers[i], hand: row3Hands[i] });
  });

  // Functional/modifier keys for visual keyboard
  const functional: KeySeed[] = [
    { code: 'Tab', label: 'Tab', width: 1.5, row: 1, finger: 'LP', hand: 'L' },
    { code: 'CapsLock', label: 'Caps', width: 1.75, row: 2, finger: 'LP', hand: 'L' },
    { code: 'Enter', label: 'Enter', width: 2.25, row: 2, finger: 'RP', hand: 'R' },
    { code: 'ShiftLeft', label: 'Shift', width: 2.25, row: 3, finger: 'LP', hand: 'L' },
    { code: 'ShiftRight', label: 'Shift', width: 2.75, row: 3, finger: 'RP', hand: 'R' },
    { code: 'Backspace', label: 'Backspace', width: 2, row: 0, finger: 'RP', hand: 'R' },
    { code: 'Space', label: 'Space', width: 6.25, row: 4, finger: 'TH', hand: 'L' },
  ];

  const keys: KeyDefinition[] = [...seeds, ...functional].map((s) => ({
    code: s.code,
    label: s.label,
    shiftLabel: s.shiftLabel,
    width: s.width ?? 1,
    row: s.row,
    finger: s.finger,
    hand: s.hand,
    isHomeBump: s.isHomeBump,
  }));

  const charToKey: Record<string, { code: string; requiresShift: boolean }> = {};
  for (const k of keys) {
    if (k.code === 'Space') {
      charToKey[' '] = { code: 'Space', requiresShift: false };
      continue;
    }
    if (k.code.startsWith('Shift') || k.code === 'Tab' || k.code === 'CapsLock' || k.code === 'Enter' || k.code === 'Backspace') {
      continue;
    }
    // Printable keys
    charToKey[k.label] = { code: k.code, requiresShift: false };
    if (k.shiftLabel) {
      charToKey[k.shiftLabel] = { code: k.code, requiresShift: true };
    }
  }
  // Common whitespace/control chars
  charToKey['\n'] = { code: 'Enter', requiresShift: false };
  charToKey['\t'] = { code: 'Tab', requiresShift: false };

  return { id, name, keys, charToKey };
}

export const QWERTY: KeyboardLayoutDefinition = buildLayout('qwerty', 'QWERTY', {
  row0: [['`', '~'], ['1', '!'], ['2', '@'], ['3', '#'], ['4', '$'], ['5', '%'], ['6', '^'], ['7', '&'], ['8', '*'], ['9', '('], ['0', ')'], ['-', '_'], ['=', '+']],
  row1: [['q', 'Q'], ['w', 'W'], ['e', 'E'], ['r', 'R'], ['t', 'T'], ['y', 'Y'], ['u', 'U'], ['i', 'I'], ['o', 'O'], ['p', 'P'], ['[', '{'], [']', '}'], ['\\', '|']],
  row2: [['a', 'A'], ['s', 'S'], ['d', 'D'], ['f', 'F'], ['g', 'G'], ['h', 'H'], ['j', 'J'], ['k', 'K'], ['l', 'L'], [';', ':'], ["'", '"']],
  row3: [['z', 'Z'], ['x', 'X'], ['c', 'C'], ['v', 'V'], ['b', 'B'], ['n', 'N'], ['m', 'M'], [',', '<'], ['.', '>'], ['/', '?']],
});

export const DVORAK: KeyboardLayoutDefinition = buildLayout('dvorak', 'Dvorak', {
  row0: [['`', '~'], ['1', '!'], ['2', '@'], ['3', '#'], ['4', '$'], ['5', '%'], ['6', '^'], ['7', '&'], ['8', '*'], ['9', '('], ['0', ')'], ['[', '{'], [']', '}']],
  row1: [["'", '"'], [',', '<'], ['.', '>'], ['p', 'P'], ['y', 'Y'], ['f', 'F'], ['g', 'G'], ['c', 'C'], ['r', 'R'], ['l', 'L'], ['/', '?'], ['=', '+'], ['\\', '|']],
  row2: [['a', 'A'], ['o', 'O'], ['e', 'E'], ['u', 'U'], ['i', 'I'], ['d', 'D'], ['h', 'H'], ['t', 'T'], ['n', 'N'], ['s', 'S'], ['-', '_']],
  row3: [[';', ':'], ['q', 'Q'], ['j', 'J'], ['k', 'K'], ['x', 'X'], ['b', 'B'], ['m', 'M'], ['w', 'W'], ['v', 'V'], ['z', 'Z']],
});

export const COLEMAK: KeyboardLayoutDefinition = buildLayout('colemak', 'Colemak', {
  row0: [['`', '~'], ['1', '!'], ['2', '@'], ['3', '#'], ['4', '$'], ['5', '%'], ['6', '^'], ['7', '&'], ['8', '*'], ['9', '('], ['0', ')'], ['-', '_'], ['=', '+']],
  row1: [['q', 'Q'], ['w', 'W'], ['f', 'F'], ['p', 'P'], ['g', 'G'], ['j', 'J'], ['l', 'L'], ['u', 'U'], ['y', 'Y'], [';', ':'], ['[', '{'], [']', '}'], ['\\', '|']],
  row2: [['a', 'A'], ['r', 'R'], ['s', 'S'], ['t', 'T'], ['d', 'D'], ['h', 'H'], ['n', 'N'], ['e', 'E'], ['i', 'I'], ['o', 'O'], ["'", '"']],
  row3: [['z', 'Z'], ['x', 'X'], ['c', 'C'], ['v', 'V'], ['b', 'B'], ['k', 'K'], ['m', 'M'], [',', '<'], ['.', '>'], ['/', '?']],
});

export const QWERTZ: KeyboardLayoutDefinition = buildLayout('qwertz', 'QWERTZ', {
  row0: [['^', '°'], ['1', '!'], ['2', '"'], ['3', '§'], ['4', '$'], ['5', '%'], ['6', '&'], ['7', '/'], ['8', '('], ['9', ')'], ['0', '='], ['ß', '?'], ['´', '`']],
  row1: [['q', 'Q'], ['w', 'W'], ['e', 'E'], ['r', 'R'], ['t', 'T'], ['z', 'Z'], ['u', 'U'], ['i', 'I'], ['o', 'O'], ['p', 'P'], ['ü', 'Ü'], ['+', '*'], ['#', "'"]],
  row2: [['a', 'A'], ['s', 'S'], ['d', 'D'], ['f', 'F'], ['g', 'G'], ['h', 'H'], ['j', 'J'], ['k', 'K'], ['l', 'L'], ['ö', 'Ö'], ['ä', 'Ä']],
  row3: [['y', 'Y'], ['x', 'X'], ['c', 'C'], ['v', 'V'], ['b', 'B'], ['n', 'N'], ['m', 'M'], [',', ';'], ['.', ':'], ['-', '_']],
});

export const AZERTY: KeyboardLayoutDefinition = buildLayout('azerty', 'AZERTY', {
  row0: [['²', '³'], ['&', '1'], ['é', '2'], ['"', '3'], ["'", '4'], ['(', '5'], ['-', '6'], ['è', '7'], ['_', '8'], ['ç', '9'], ['à', '0'], [')', '°'], ['=', '+']],
  row1: [['a', 'A'], ['z', 'Z'], ['e', 'E'], ['r', 'R'], ['t', 'T'], ['y', 'Y'], ['u', 'U'], ['i', 'I'], ['o', 'O'], ['p', 'P'], ['^', '¨'], ['$', '£'], ['*', 'µ']],
  row2: [['q', 'Q'], ['s', 'S'], ['d', 'D'], ['f', 'F'], ['g', 'G'], ['h', 'H'], ['j', 'J'], ['k', 'K'], ['l', 'L'], ['m', 'M'], ['ù', '%']],
  row3: [['w', 'W'], ['x', 'X'], ['c', 'C'], ['v', 'V'], ['b', 'B'], ['n', 'N'], [',', '?'], [';', '.'], [':', '/'], ['!', '§']],
});

export const LAYOUTS: Record<LayoutId, KeyboardLayoutDefinition> = {
  qwerty: QWERTY,
  dvorak: DVORAK,
  colemak: COLEMAK,
  qwertz: QWERTZ,
  azerty: AZERTY,
};

export const LAYOUT_IDS: LayoutId[] = ['qwerty', 'dvorak', 'colemak', 'qwertz', 'azerty'];

export function getLayout(id: LayoutId): KeyboardLayoutDefinition {
  return LAYOUTS[id];
}
