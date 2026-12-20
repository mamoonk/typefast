# KeyFlow — Application Specification

## 1. Product Summary & Scope

**KeyFlow** is a local-first, zero-account touch-typing tutor web application. Unlike plain speed-test sites, it diagnoses *why* a user misses or hesitates on specific keys and letter transitions, then adapts practice text dynamically to build reliable speed and rhythm.

### Core Goals
- Teach touch typing from the home row outward with real-time visual finger placement and opposite-hand `Shift` guidance.
- Generate adaptive drills driven by rolling-window error rates, per-key hesitation latency, and bigram/trigram transitions (including same-finger bigrams).
- Deliver actionable diagnostics (per-key heatmaps, confusion matrices, replay timelines, and first-pass vs. corrected accuracy) inside a calm, distraction-free UI.
- Support everyday text, numbers, programming syntax, custom file imports, and multiple physical/logical keyboard layouts offline.

### Explicit Non-Goals (Out of Scope for MVP)
- No user accounts, login, backend API, or cloud database.
- No live multiplayer racing or leaderboards.
- No third-party analytics, ads, telemetry, or external paid APIs.
- No external audio files or CDN font hard-dependencies that break offline usage.

---

## 2. Tech Stack & Project Constraints

Target environment verified for late 2026:

| Layer | Choice | Constraint / Setup Note |
| :--- | :--- | :--- |
| Runtime | **Node.js `>= 22.12.0`** | Required by Vite 8 and Vitest 5. |
| Language | **TypeScript** (`strict: true`) | Zero `any` in engine/data modules. |
| Framework | **React 19** + **Vite 8** | Scaffold via `npm create vite@latest . -- --template react-ts`. |
| Styling | **Tailwind CSS v4** | Install `tailwindcss` and `@tailwindcss/vite`; register `tailwindcss()` in `vite.config.ts`; use `@import "tailwindcss";` in `src/index.css`. **Do not** create `tailwind.config.js` or PostCSS config. |
| State (Runtime) | **Zustand** | Active session state, settings mirror, transient UI flags. Keep hot keystroke loop decoupled from full-tree re-renders. |
| Persistence | **Dexie** (IndexedDB wrapper) | Local-only storage for sessions, keystats, custom texts, lesson progress, and settings. |
| Charts | **Recharts v3** | SVG-based WPM/raw/burst timelines and historical trend charts (React 19 compatible). |
| Icons | **lucide-react** | Consistent UI icons. |
| Audio | **Web Audio API** (synthesized) | Procedural mechanical clicks, error chimes, and completion tones — zero external audio assets. |
| Routing | **Hash-synced view state** | Lightweight navigation (`#/practice`, `#/lessons`, `#/stats`, `#/custom`, `#/settings`) compatible with static hosting and offline use. |
| Testing | **Vitest 5** (+ Testing Library) | Unit tests for engine math, layout remapping, adaptive drill generator, and RTF/text sanitizer. |

*Note on dependency hygiene:* Explain why any additional package is needed before installing it. Avoid heavy charting wrappers, CSS-in-JS libraries, or unnecessary runtime dependencies.

---

## 3. Repository Structure

```text
keyflow/
├── index.html
├── vite.config.ts
├── tsconfig.json
├── AGENTS.md
├── SPEC.md
├── src/
│   ├── main.tsx
│   ├── index.css                  # Tailwind v4 @import + @theme tokens + dark mode variant
│   ├── App.tsx                    # App shell, nav, hash view switch, global hotkeys
│   ├── engine/                    # Pure headless TS modules (zero React imports)
│   │   ├── metrics.ts             # Raw WPM, Net WPM, accuracy, consistency, burst
│   │   ├── typingSession.ts       # Keystroke state machine (3 error modes, IME-safe)
│   │   ├── adaptiveGenerator.ts   # Weak-key scoring, bigram/trigram & word sampling
│   │   ├── layoutMapper.ts        # Physical e.code -> logical layout + finger + Shift rules
│   │   ├── textSanitizer.ts       # Normalize smart quotes/dashes, strip basic RTF tags
│   │   └── audioEngine.ts         # Procedural Web Audio synthesizer
│   ├── data/
│   │   ├── layouts.ts             # QWERTY, Dvorak, Colemak, QWERTZ, AZERTY definitions
│   │   ├── lessons.ts             # Guided curriculum (Units 1–8) + posture prompts
│   │   ├── wordlists/
│   │   │   ├── english-common.ts  # ~1,500 common English words (bundled locally)
│   │   │   ├── english-prose.ts   # Unseen natural sentence bank for transfer checks
│   │   │   └── code-snippets.ts   # JS/TS, Python, JSON, Bash syntax drills
│   ├── db/
│   │   ├── schema.ts              # Dexie DB definition, indexes, migrations
│   │   └── repository.ts          # Typed CRUD, rolling-window queries, JSON/CSV export
│   ├── store/
│   │   ├── useAppStore.ts         # Navigation, theme, settings, audio prefs
│   │   └── useSessionStore.ts     # Live typing session controller & replay player
│   ├── components/
│   │   ├── NavShell.tsx           # Collapsible header that fades during focus mode
│   │   ├── TypingCanvas.tsx       # Rolling 3-line prompt, smooth caret, live subtle HUD
│   │   ├── VirtualKeyboard.tsx    # Color-coded finger zones, active/Shift highlights, heatmap mode
│   │   ├── HandOverlay.tsx        # Translucent SVG hands indicating active finger
│   │   ├── ResultsDrawer.tsx      # Post-session stats, Recharts graph, replay scrubber
│   │   ├── KeyDetailPopover.tsx   # Per-key accuracy, latency, substitution confusion list
│   │   └── ConfirmModal.tsx       # Accessible modal for destructive actions
│   └── views/
│       ├── PracticeView.tsx
│       ├── LessonsView.tsx
│       ├── StatsView.tsx
│       ├── CustomView.tsx
│       └── SettingsView.tsx
└── tests/
    ├── metrics.test.ts
    ├── typingSession.test.ts
    ├── adaptiveGenerator.test.ts
    ├── layoutMapper.test.ts
    └── textSanitizer.test.ts
```

---

## 4. Visual Design System & UI Requirements

### Theme Tokens (`src/index.css` via Tailwind v4 `@theme`)
Support **Dark mode (default)** and **Light mode** toggled via `.dark` class on `<html>` (respecting `prefers-color-scheme` on first launch if unset).

| Token | Dark Value | Light Value | Usage |
| :--- | :--- | :--- | :--- |
| `--color-bg` | `#0B0F14` | `#F8FAFC` | App canvas |
| `--color-surface` | `#121821` | `#FFFFFF` | Cards, panels, virtual keyboard tray |
| `--color-surface-elevated` | `#1A2230` | `#F1F5F9` | Modals, active pills, keycap hover |
| `--color-border` | `#243041` | `#E2E8F0` | Hairlines and keycap borders |
| `--color-text` | `#F1F5F9` | `#0F172A` | Primary text & typed correct chars |
| `--color-text-muted` | `#8B9BB0` | `#64748B` | Untyped prompt text & secondary labels |
| `--color-accent` | `#38BDF8` | `#0284C7` | Focus rings, caret, active tab |
| `--color-strong` | `#22C55E` | `#16A34A` | Strong heatmap key / accuracy passed |
| `--color-watch` | `#F59E0B` | `#D97706` | Watch heatmap key / slow latency |
| `--color-weak` | `#EF4444` | `#DC2626` | Error chars / weak heatmap key |

### Typography
- UI: `"Inter", system-ui, -apple-system, sans-serif`
- Typing canvas & keycaps: `"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace`
- All live counters (`WPM`, `Accuracy`, `Timer`, `ms` latency) **must** use `tabular-nums` to prevent layout jitter.
- User-configurable typing prompt font size (`18px`–`36px`, default `24px`) and line height (`1.5`–`2.0`, default `1.7`).

### Finger-Zone Color Coding (Virtual Keyboard)
Assign 8 subtle translucent hues (distinct from error red when in guide mode) plus neutral gray for Thumbs (`Space`):
- Left Pinky (`LP`): `#F97316` (orange)
- Left Ring (`LR`): `#EAB308` (yellow)
- Left Middle (`LM`): `#22C55E` (green)
- Left Index (`LI`): `#06B6D4` (cyan)
- Right Index (`RI`): `#3B82F6` (blue)
- Right Middle (`RM`): `#8B5CF6` (violet)
- Right Ring (`RR`): `#EC4899` (pink)
- Right Pinky (`RP`): `#F43F5E` (rose)
- Thumbs (`TH`): `#64748B` (slate — Spacebar)

Ensure WCAG AA contrast (`>= 4.5:1`) for keycap labels and heatmap status indicators. Never rely on hue alone in heatmaps: include subtle indicator markers/icons or tooltip text (`Strong`, `Watch`, `Weak`, `Low Data`) for colorblind accessibility.

### Primary Views & Layouts

#### Persistent Shell (`NavShell`)
- Height `56px`: Brand mark (`KeyFlow`), tabs (`Practice`, `Lessons`, `Stats`, `Custom`, `Settings`), active layout pill (e.g., `QWERTY`), daily streak badge, quick toggles for Sound, Theme, and Virtual Keyboard.
- **Focus Mode Auto-Fade:** Once the user types the first keystroke of a session, header chrome and secondary controls fade to `opacity-15` (and disable pointer interference) until the mouse moves, the session ends, or `Esc` is pressed.

#### 1. `PracticeView` (`#/practice` — default landing view)
- **Zero-account instant start:** Cursor is ready immediately upon load. Pressing any printable key begins timing.
- **Compact Mode Bar:**
  - Mode selector: `Adaptive` | `Words` | `Timed` | `Bigrams` | `Numbers & Symbols` | `Code`
  - Secondary pills based on mode: `15s / 30s / 60s / 120s`, `10 / 25 / 50 / 100 words`, language toggle for `Code` (`TS/JS`, `Python`, `JSON`, `Bash`), optional `Punctuation` & `Capitals` toggles.
- **Live Minimal HUD** (hideable via settings): Net WPM, First-Pass Acc%, remaining timer/word count, error-mode badge.
- **Rolling 3-Line Typing Canvas:**
  - Displays 3 lines cleanly; shifts upward smoothly as the user completes line 2.
  - States per character: `untyped` (muted), `correct` (primary text), `corrected` (subtle amber underline; character was mistyped then fixed before final commit), `incorrect` (red text + soft red background; spaces show visible red block `␣`), `extra` (dark red superscript/underline).
  - Smooth animated caret supporting `line` (default), `block`, and `underline` styles.
  - Focus-loss guard: displays a crisp centered "Click or press any key to resume" overlay if unfocused mid-run. Default behavior pauses the timer on blur and resumes on focus; paused time is excluded from `durationMs`/WPM, and the first keystroke after resume records `latencyMs = null` (no pause spike). Behavior is controlled by `pauseOnBlur`.
- **Toggleable Virtual Keyboard + Hand Overlay** (hotkey `Ctrl/Cmd + K`):
  - Highlights next target key, required opposite-hand `Shift` key when uppercase/shifted symbol is expected, and `Enter`/`Backspace` when relevant.
  - Translucent SVG left/right hand outlines positioned gently beneath/over the keyboard with the active finger filled.
  - Live visual depression pulse on pressed physical keys.
- **Input & Restart Rules:** `Tab` inserts a tab character when the prompt expects `\t`; otherwise it restarts the session (when a session has progress, require a second `Tab` within 1s or use the restart button to avoid accidental wipes). `Ctrl/Cmd + Enter` always restarts. `Tab` must never move browser focus during an active session.
- **Quick Footer Hints:** `Tab` restart/indent (when expected), `Ctrl/Cmd+Enter` restart, `Esc` focus/modal close, `Ctrl/Cmd+K` keyboard guide.

#### 2. `LessonsView` (`#/lessons`)
- Organized into 8 progressive units:
  1. **Home Row Anchor** (`F`, `J`, `D`, `K`, `S`, `L`, `A`, `;` + `G`, `H`) — includes a dismissible ergonomic/posture checklist card (chair height, wrists floating neutral, eyes on screen, tactile bumps on `F`/`J`).
  2. **Top Row Reach** (`E`/`I`, `R`/`U`, `T`/`Y`, `W`/`O`, `Q`/`P`).
  3. **Bottom Row Reach** (`V`/`M`, `C`/`N`, `X`/`,`, `Z`/`.`, `B`, `/`).
  4. **Opposite-Hand Shift & Capitals**.
  5. **Common Bigrams, Trigrams & Punctuation**.
  6. **Numbers Row & Numpad Basics**.
  7. **Code Syntax & Brackets** (`{}`, `[]`, `()`, `=>`, `!==`, `snake_case`, `camelCase`).
  8. **Unseen Prose Transfer Checks** (real paragraphs to test real-world carryover).
- Each lesson card displays: target keys, mastery state (`Locked` / `Unlocked` / `Completed` + 1–3 stars), required accuracy gate (default `>= 96%`), best Net WPM, and `Start` CTA.
- Provide an **"Unlock all lessons"** toggle for experienced typists switching layouts (e.g., QWERTY -> Colemak).

#### 3. `ResultsDrawer` (Post-Session Summary)
Shown immediately upon lesson/test completion (never interrupts typing):
- **Hero Metrics Grid:** Net WPM, Raw WPM, First-Pass Accuracy %, Final Accuracy %, Consistency %, Time Elapsed, Character Breakdown (`correct / incorrect / extra / backspaced`).
- **Interactive Recharts Line/Composed Chart:** 1-second buckets plotting `Net/Raw WPM`, `Burst`, and dot markers on seconds containing errors.
- **Session Diagnostics Panel:** Top 3 weakest/slowest keys & slowest bigrams from this run, plus an optional **Session Replay Player** (`Play / Pause`, speed `0.5x / 1x / 2x`, scrubber bar replaying keystrokes at real inter-key intervals with visual caret).
- **Action Footer:** `Drill Weak Keys Now` (launches targeted adaptive drill), `Retry` (`Tab`), `Next Lesson` (`Enter` when accuracy gate passed).

#### 4. `StatsView` (`#/stats`)
- **Rolling-Window Key Heatmap** on the active keyboard layout:
  - Window filter: `Last 50` | `Last 200` | `All Time` per key.
  - Color + label thresholds (once key sample count `>= 10`):
    - **Strong** (green): accuracy `>= 97%` AND avg latency `<= targetLatencyMs`.
    - **Watch** (amber): accuracy `92%–96.9%` OR latency `> targetLatencyMs` to `1.35 * targetLatencyMs`.
    - **Weak** (red): accuracy `< 92%` OR latency `> 1.35 * targetLatencyMs`.
    - **Insufficient Data** (slate): `< 10` attempts.
  - Clicking any key opens `KeyDetailPopover` showing sample count, first-pass accuracy, avg/median latency (ms), top mistyped keys (`confusion matrix`, e.g., typed `K` instead of `L` 4 times), and **"Practice this key"**.
- **Bigram & Trigram Table:** Sortable by `Sequence`, `Attempts`, `Error Rate %`, `Avg Latency (ms)`, and `SFB` badge (Same-Finger Bigram indicator derived from active layout).
- **Historical Trend Chart (Recharts):** Filterable by mode and layout, plotting Net WPM, Raw WPM, and First-Pass Accuracy across sessions/days.
- **Practice Consistency Calendar:** 90-day lightweight activity grid + current/longest streak.
- **Data Bar:** Quick `Export CSV` and `Export JSON`.

#### 5. `CustomView` (`#/custom`)
- Textarea paste + drag-and-drop / file picker for `.txt`, `.md`, and `.rtf`.
- Client-side sanitization preview: normalizes smart quotes (`’`/`“` -> `'`/`"`), em/en-dashes (`—`/`–` -> `-`), non-breaking spaces, `\r\n`/`\r` -> `\n`, consecutive line breaks, and strips basic RTF control words. Sanitizer returns text plus a non-blocking summary (e.g., normalized/removed/unsupported char counts).
- Warns if characters fall outside the active layout's key map; never silently drop printable content except RTF control tokens.
- Option to split long imports into practice chunks (`50`, `100`, or `150` words) and persist reading progress in IndexedDB.
- Saved library cards showing title, word count, chunk progress (`Chunk 2 / 7`), `Practice`, `Edit`, `Delete`.

#### 6. `SettingsView` (`#/settings`)
- **Layout & Emulation:** `QWERTY`, `Dvorak`, `Colemak`, `QWERTZ`, `AZERTY` + toggle **"Emulate layout using physical keys (`KeyboardEvent.code`)"** so a physical QWERTY keyboard can practice Colemak/Dvorak without changing OS settings.
- **Error-Recovery Mode:**
  - `Standard` — allows advancing past typos (marks red); `Backspace` repairs.
  - `Stop-on-Error` — cursor holds position until the correct character is pressed.
  - `Word-Lock` — `Space` is blocked if the current word has an unresolved error (forces clean whole-word/typo correction).
- **Display & Ergonomics:** Theme (`Dark` / `Light` / `System`), font size, line height, caret style, smooth caret toggle, live HUD visibility, focus auto-fade toggle, `pauseOnBlur` (pause timer on focus loss, default on), `prefers-reduced-motion` awareness.
- **Audio:** Click profile (`Off` / `Soft Tactile` / `Crisp Click`), error chime toggle, master volume slider.
- **Adaptive Settings:** Rolling window size (`50` / `200` / `All`), mastery accuracy floor (`94%–99%`, default `96%`), optional "Unlock all lessons" toggle.
- **Data Management:** Export JSON backup, Import JSON backup (with schema validation), Export CSV stats, Reset all data (protected by `ConfirmModal`).

---

## 5. Deterministic Engine & Math Specifications

All functions in `src/engine/` must be pure, side-effect free, and unit-tested.

### Standard Speed & Accuracy Formulas
1. **Standard word length:** `1 word = 5 characters` (including spaces/separators as typed).
2. **Elapsed minutes:** `elapsedMinutes = Math.max(elapsedMs / 60000, 0)`. `elapsedMs` excludes paused time when `pauseOnBlur` is active. Guard: if `elapsedMs < 500`, return `0` for WPM metrics to prevent startup spikes / `Infinity`.
3. **Raw WPM:**
   ```ts
   rawWpm = (totalTypedChars / 5) / elapsedMinutes
   ```
   Counts every typed printable character (including spaces, newlines/tabs when expected, and errors). Backspace is not a typed char.
4. **Net WPM (Committed Primary Formula):**
   ```ts
   netWpm = (charsInCorrectCommittedWords / 5) / elapsedMinutes
   ```
   Only fully correct committed words contribute. Count the word's characters plus its trailing separator (`space`/newline/tab) when present; the final correct word counts even with no trailing separator. This keeps `netWpm <= rawWpm`.
5. **First-Pass Accuracy %:**
   ```ts
   firstPassAccuracy = firstPassTotal === 0 ? 100 : (firstPassCorrect / firstPassTotal) * 100
   ```
   Recorded at evaluation time *before* Backspace edits. Every printable keypress evaluated against the expected character counts toward `firstPassTotal` (including wrong attempts that do not advance the caret in `Stop-on-Error`/`Word-Lock`). `Backspace` never changes first-pass totals. Standalone modifiers (`Shift`, `Alt`, `Control`, `Meta`, `CapsLock`) and IME-composing events are excluded.
6. **Final Accuracy % / Corrected chars:**
   Final accuracy = matching characters in the final committed result divided by total committed characters (`× 100`). A position is `corrected` when its final committed value matches expected but it had at least one incorrect attempt/backspace edit before final commit.
7. **Consistency %:**
   Compute `rawWpm` for each 1-second slice `[t, t+1000ms)` with sample size `n`. If `n < 2` or `mean === 0`, return `0`. Else:
   ```ts
   consistency = clamp(0, 100, Math.round(100 * (1 - stdDev / mean)))
   ```
8. **Inter-Key Latency & Outlier Clamping:**
   - Measured exclusively with `performance.now()`.
   - First keystroke of a session has `latencyMs = null` (excluded from averages). The first keystroke after a focus-loss pause/resume also records `latencyMs = null`.
   - Clamp/ignore intervals `> 3000ms` when updating rolling latency stats so pauses/distractions do not corrupt heatmaps.
9. **Input Handling Rules:**
   - Ignore events where `e.isComposing === true`, or where `e.ctrlKey || e.metaKey || e.altKey` (shortcut passthrough), except explicit app hotkeys (`Ctrl/Cmd+K`, `Ctrl/Cmd+Enter`).
   - `Tab` types `\t` only when the prompt expects it; otherwise it is a restart command (double-press within 1s when session has progress, or use `Ctrl/Cmd+Enter`). `Tab` never moves browser focus during an active session.

### Adaptive Drill Algorithm (`adaptiveGenerator.ts`)
- Maintain rolling stats per character and bigram (default last `200` attempts).
- **Target latency:** Adaptive default `min(450, max(120, userMedianLatencyMs * 1.35))` (fallback `350ms` for new users).
- **Mastery unlock (Adaptive Mode):** Starts with core anchor letters (`e, t, a, o, i, n`) or home row keys (`f, j, d, k, s, l`). Unlocks the next letter in frequency order when all currently unlocked letters meet `attempts >= 15 && firstPassAccuracy >= threshold && avgLatencyMs <= targetLatencyMs`.
- **Weakness weight per key/bigram:**
  ```ts
  errorPenalty = (1 - clampedAccuracy) * 4.0
  latencyPenalty = max(0, (avgLatencyMs / targetLatencyMs) - 1) * 1.5
  weight = 0.25 + errorPenalty + latencyPenalty
  ```
- **Word selection:** Build sessions from `english-common.ts` (real words, not gibberish) scored by the sum of contained target keys + weak bigrams + space transitions, keeping ~20% familiar anchor words so flow remains natural. Always guarantee deterministic seed support (`seed?: number`) so unit tests are repeatable.

### Layout Remapping & Same-Finger Detection (`layoutMapper.ts`)
- Every `KeyboardLayoutDefinition` maps physical DOM `KeyboardEvent.code` strings (e.g., `KeyF`, `Semicolon`) to `{ unshifted, shifted, row, col, fingerId }`.
- When **emulation mode** is ON, read `e.code` + `e.shiftKey` and translate to the layout's logical character; when OFF, trust `e.key` for character comparison while still locating `fingerId` and keycap position via the layout map.
- Ignore key events where `e.isComposing === true` (IME safety) or `e.ctrlKey || e.metaKey || e.altKey` (shortcut passthrough).
- **Opposite-hand `Shift` rule:** If expected char requires `Shift` and belongs to left-hand fingers (`LP`, `LR`, `LM`, `LI`), highlight `ShiftRight`; if right-hand fingers (`RI`, `RM`, `RR`, `RP`), highlight `ShiftLeft`.
- **Same-Finger Bigram (SFB):** True when two consecutive printable non-space characters map to the same `fingerId`.

---

## 6. Data Models & Persistence (`src/db/schema.ts`)

```ts
export type FingerId = 'LP' | 'LR' | 'LM' | 'LI' | 'RI' | 'RM' | 'RR' | 'RP' | 'TH';
export type ErrorMode = 'standard' | 'stop_on_error' | 'word_lock';
export type LayoutId = 'qwerty' | 'dvorak' | 'colemak' | 'qwertz' | 'azerty';
export type SessionMode = 'adaptive' | 'words' | 'timed' | 'bigrams' | 'numbers' | 'code' | 'lesson' | 'custom';

export interface KeyDefinition {
  code: string;              // e.g. 'KeyA', 'Digit1', 'Space'
  label: string;             // Primary display glyph
  shiftLabel?: string;
  width?: number;            // Relative keycap units (default 1, Space = 6.25)
  row: number;               // 0..4
  finger: FingerId;
  hand: 'L' | 'R';
  isHomeBump?: boolean;      // Tactile indicator on F & J
}

export interface KeyboardLayoutDefinition {
  id: LayoutId;
  name: string;
  keys: KeyDefinition[];
  charToKey: Record<string, { code: string; requiresShift: boolean }>;
}

// Compact replay tuple: [offsetMs, expectedChar, actualChar, isBackspace, isCorrect]
export type ReplayTuple = [number, string, string, boolean, boolean];

export interface TypingSession {
  id?: number;               // Auto-increment primary key in Dexie
  createdAt: number;         // Unix ms
  mode: SessionMode;
  subMode?: string;          // e.g. '60s', 'ts', 'lesson-1-2'
  layoutId: LayoutId;
  errorMode: ErrorMode;
  netWpm: number;
  rawWpm: number;
  firstPassAccuracy: number; // 0..100
  finalAccuracy: number;     // 0..100
  consistency: number;       // 0..100
  durationMs: number;        // excludes paused blur time when pauseOnBlur is enabled
  counts: {
    correct: number;
    incorrect: number;
    extra: number;
    backspaced: number;
  };
  perSecondWpm: number[];
  perSecondRaw: number[];
  perSecondErrors: number[];
  weakKeys: string[];
  replayLog: ReplayTuple[];  // capped to last 10,000 tuples per session
  replayTruncated?: boolean;
}

export interface KeyAttemptRecord {
  id?: number;
  sessionId: number;
  layoutId: LayoutId;
  expected: string;
  actual: string;
  prevChar: string | null;
  isCorrect: boolean;
  latencyMs: number | null;  // null on first keystroke or >3000ms pause
  createdAt: number;
}

export interface LessonProgress {
  lessonId: string;
  layoutId: LayoutId;
  completed: boolean;
  stars: 0 | 1 | 2 | 3;
  bestNetWpm: number;
  bestAccuracy: number;
  attempts: number;
  updatedAt: number;
}

export interface CustomText {
  id?: number;
  title: string;
  content: string;
  chunkSize: number;         // words per chunk (default 100)
  currentChunk: number;
  totalChunks: number;
  createdAt: number;
  updatedAt: number;
}

export interface UserSettings {
  theme: 'dark' | 'light' | 'system';
  layoutId: LayoutId;
  emulatePhysicalLayout: boolean;
  errorMode: ErrorMode;
  caretStyle: 'line' | 'block' | 'underline';
  smoothCaret: boolean;
  fontSizePx: number;        // 18..36
  lineHeight: number;        // 1.5..2.0
  showVirtualKeyboard: boolean;
  showHandOverlay: boolean;
  showLiveHud: boolean;
  focusAutoFade: boolean;
  pauseOnBlur: boolean;      // default true: pause timer on focus loss
  audioProfile: 'off' | 'soft' | 'crisp';
  errorChime: boolean;
  volume: number;            // 0..1
  heatmapWindow: 50 | 200 | 'all';
  masteryAccuracyPct: number;// 94..99
  unlockAllLessons: boolean;
}
```

**IndexedDB / Dexie Indexes:**
- `sessions`: `++id, createdAt, mode, layoutId`
- `keyAttempts`: `++id, sessionId, [layoutId+expected], [layoutId+prevChar+expected], createdAt`
- `lessonProgress`: `[lessonId+layoutId], layoutId`
- `customTexts`: `++id, updatedAt`
- `settings`: `key` (single row `'user'`)

*Hot-loop rule:* Accumulate `KeyAttemptRecord[]` in memory during typing and flush in a single Dexie bulk transaction *after* the session completes so typing stays `< 16ms` key-to-paint.

*Retention/cap rules:* Cap `replayLog` to the last 10,000 tuples per session (set `replayTruncated` when trimmed). After flush, prune `keyAttempts` to the last 500 records per `(layoutId, expected)` (oldest first) so rolling windows/confusion-matrix detail remain available without unbounded growth. Stats/heatmap queries must use indexed windowed reads, not full-table scans.

*Schema versioning:* Start at Dexie DB version 1 with an explicit migration stub for future versions.

---

## 7. Security, Performance & Accessibility

- **XSS safety:** Render all user-pasted/imported text as plain React text nodes — never use `dangerouslySetInnerHTML`. Strip RTF tags in `textSanitizer.ts` without `eval` or unsafe regex backtracking.
- **Performance:** Keep prompt line rendering isolated via `React.memo` on untouched lines/words so each keystroke only updates the active character/word and HUD counters. No IndexedDB writes or heavy stats aggregations inside `keydown`.
- **Accessibility:**
  - Full keyboard operability across nav tabs, lessons, popovers, and modals (with focus trap in `ConfirmModal`).
  - Visible `:focus-visible` outlines using `--color-accent`.
  - Polite `aria-live` region announcing session start/completion summaries and error-gate feedback.
  - Respect `@media (prefers-reduced-motion: reduce)` by disabling smooth caret slide and auto-fade transitions.
  - Colorblind-safe status badges alongside heatmap hues.
- **Resilience:** Wrap JSON import in strict runtime validation (`try/catch` + type checks) and reject malformed payloads without wiping existing IndexedDB data.

---

## 8. Phased Implementation Plan (for OpenCode)

Execute **one phase at a time**. After each phase, run the quality gates (`npx tsc --noEmit`, `npm run lint`, `npm test`, `npm run build`) before moving on.

| Phase | Deliverable | Key Verification |
| :--- | :--- | :--- |
| **Phase 1: Scaffold & Shell** | Vite 8 + React 19 + TS + Tailwind v4 (`@tailwindcss/vite`), CSS `@theme` tokens, Dark/Light toggle, `NavShell`, hash view switching, `layouts.ts` (5 layouts). | `node -v` confirms `>= 22.12.0`; app compiles & renders clean empty views with zero console errors; theme switches persist in `localStorage`/Dexie. |
| **Phase 2: Pure Engine & Tests** | `metrics.ts`, `typingSession.ts` (3 error modes, IME guard), `layoutMapper.ts`, `adaptiveGenerator.ts`, `textSanitizer.ts`, `audioEngine.ts`, plus full Vitest 5 unit suite. | All unit tests pass, covering: `elapsedMs < 500`, last-word Net WPM with no trailing space, Backspace first-pass preservation, Stop-on-Error/Word-Lock wrong-key first-pass miss, `Tab` expected-char handling, latency null on first keystroke and after blur-resume, opposite-hand `Shift`, SFB detection, deterministic seeded adaptive generator, RTF/smart-quote sanitization. |
| **Phase 3: Practice Stage & Keyboard** | `PracticeView`, `TypingCanvas` (3-line window, smooth caret, focus auto-fade), `VirtualKeyboard`, `HandOverlay`, audio wiring, `Tab`/`Esc`/`Ctrl+K`/`Ctrl+Enter` hotkeys. | Smooth live typing across all 3 error modes; Tab types indent only when expected and never steals focus; restart works in all modes; physical emulation works on Colemak/Dvorak. |
| **Phase 4: Persistence, Results & Lessons** | Dexie schema/repository (v1 + migration stub), `ResultsDrawer` (Recharts v3 timeline + session replay scrubber), `LessonsView` (Units 1–8, posture tip, accuracy gating, bundled word/prose/code lists). | Sessions persist across reloads; replay reproduces timing (or shows truncation flag when capped); keyAttempts/replay caps enforced on flush; lesson gating blocks advancement until accuracy floor met (unless `unlockAllLessons` enabled). |
| **Phase 5: Adaptive Mode & Diagnostics** | Wire live adaptive weakness sampling, `StatsView` rolling-window heatmap (`50 / 200 / All`), `KeyDetailPopover` confusion matrix, sortable bigram/trigram table (with SFB badge), trend charts, 90-day streak grid. | Weak keys visibly shift to red/amber and reappear more frequently in subsequent `Adaptive` runs; clicking a key drills that key directly; heatmap uses indexed windowed queries. |
| **Phase 6: Custom Imports, Settings & Polish** | `CustomView` (`.txt`/`.md`/`.rtf` import + chunking + sanitizer summary), `SettingsView` (all prefs + JSON/CSV export & validated import + reset modal), accessibility audit (`aria-live`, reduced motion, contrast), final QA pass. | Full end-to-end flow works offline after build (`npm run build && npm run preview`); malformed/unknown-version JSON import leaves existing data untouched; zero TypeScript/lint warnings; clean production bundle. |

---

## 9. Acceptance Criteria

- **`AC-1` Zero-friction start:** Opening `#/practice` requires no login or click; typing any printable key immediately starts the session timer (or resumes a paused-by-blur session per setting).
- **`AC-2` Accurate WPM & first-pass tracking:** `netWpm <= rawWpm` holds in all test cases (including a final correct word with no trailing separator); fixing typos with `Backspace` raises `finalAccuracy` while leaving `firstPassAccuracy` unchanged.
- **`AC-3` Error-mode enforcement:** In `Stop-on-Error`, wrong keys do not advance the caret; in `Word-Lock`, `Space` is blocked while the current word contains an unresolved error. Wrong keypress attempts in these modes still count toward first-pass accuracy.
- **`AC-4` Opposite-hand Shift & emulation:** Uppercase `A` on QWERTY highlights `ShiftRight` + `KeyA` (left pinky); enabling Colemak emulation remaps physical `KeyD` -> `s` and `KeyF` -> `t` seamlessly.
- **`AC-5` Outlier-safe latency:** A simulated 10-second pause between keystrokes (or focus-loss pause/resume) does **not** inflate average per-key latency above `3000ms` and does not create a WPM spike.
- **`AC-6` Adaptive feedback loop:** Deliberately mistyping a key (e.g., `l`) lowers its rolling score, colors it red on the heatmap once `>= 10` attempts accumulate, and measurably increases its frequency in the next `Adaptive` drill.
- **`AC-7` Safe custom import:** Importing an `.rtf` or `.txt` file containing `<script>alert(1)</script>` displays the literal characters safely without executing HTML/JS, shows a sanitizer summary, and splits long texts cleanly by chunk size.
- **`AC-8` Offline persistence & backup:** Refreshing the page preserves all sessions, lesson stars, streaks, custom texts, and settings; exporting JSON and re-importing after a reset restores state accurately; malformed/unknown-version imports are rejected without data loss.
- **`AC-9` Responsive & accessible UI:** Keyboard-only users can navigate all tabs and close modals with `Esc`; `prefers-reduced-motion` disables animated transitions; heatmaps remain legible without relying solely on color.
- **`AC-10` Clean build gates:** `npx tsc --noEmit`, `npm run lint`, `npm test`, and `npm run build` all exit `0`.
- **`AC-11` Tab/restart behavior:** `Tab` inserts a tab when the prompt expects `\t` and never moves browser focus during an active session; `Ctrl/Cmd+Enter` restarts in all modes.
- **`AC-12` Focus-loss integrity:** With `pauseOnBlur` enabled (default), blur pauses the timer and focus resumes it without polluting duration, WPM, or per-key latency stats.

---

## OpenCode Companion Setup (`AGENTS.md` + First Prompt)

OpenCode automatically discovers `AGENTS.md` at your project root and merges repository instructions into every session. Save this tiny file alongside `SPEC.md`:

```markdown
# Project Rules (KeyFlow)

- Source of truth: read `SPEC.md` before proposing or making changes. Refer to requirements by ID (e.g., `AC-2`).
- Stack invariants: React 19, Vite 8, TypeScript strict, Tailwind CSS v4 via `@tailwindcss/vite` (`@import "tailwindcss";` — never create `tailwind.config.js` or PostCSS config), Dexie, Recharts v3, Vitest 5.
- Architecture: keep `src/engine/` completely free of React imports. Do not write to IndexedDB during active keystrokes.
- Safety: never use `dangerouslySetInnerHTML`, `eval`, or external CDN/audio dependencies.
- Verification gate after every phase: run `npx tsc --noEmit`, `npm run lint`, `npm test`, and `npm run build`, and report actual command output.
- Scope: implement only the requested phase; do not jump ahead or add unrequested dependencies without explaining why.
```

Then launch OpenCode in the project folder, switch to **Plan mode** first, and send:

```text
Read @SPEC.md and @AGENTS.md. Do not edit files yet. Inspect the current directory, confirm Node.js >= 22.12.0, and present a concise implementation plan for Phase 1 (Scaffold & Shell) and Phase 2 (Pure Engine & Tests), including the exact npm packages you plan to install and why.
```

Once you approve the plan, switch to **Build mode** and say `"Implement Phase 1 and stop after running the verification commands."` — repeating one phase at a time produces much cleaner, easier-to-review code than asking OpenCode to one-shot the entire app.