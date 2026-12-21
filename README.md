# KeyFlow

**KeyFlow** is a local-first, zero-account touch-typing tutor web app that takes users from absolute beginner to expert. It runs entirely in the browser, stores data locally (IndexedDB), and includes guided lessons, adaptive practice, real-time feedback, and progress analytics.

## Highlights

- **Beginner → Expert wizard flow**: guided setup asks for level, practice type (Words / Timed / Bigrams / Numbers & Symbols / Code / Adaptive), length, punctuation, and capitals.
- **Guided lessons/curriculum**: staged path (Beginner, Intermediate, Advanced, Expert) with lesson gating, progress, and “continue where you left off”.
- **Practice modes**: Words, Timed, Bigrams, Numbers & Symbols, Code, Adaptive (weakness-focused).
- **Real-time typing feedback**: live WPM/accuracy/time HUD, caret, error highlighting, and virtual keyboard.
- **Natural hand overlay**: transparent, curvy finger/hand overlay on the keyboard showing the next finger to use (animated, reduced-motion friendly).
- **Adaptive coaching**: end-of-session “What to practice next” recommendations based on frequent misses/accuracy/backspace rate.
- **Progress & stats**: session history, trends, key heatmap/confusions, weak bigrams, consistency/streaks.
- **Custom text practice**: import/paste your own text, sanitize/chunk it, and practice it.
- **Local-first privacy**: no backend, no account, no telemetry. Data stays in your browser (Dexie/IndexedDB).
- **Settings & data control**: theme, layout, sound, keyboard/hand overlay, caret options, export/import/reset.
- **Desktop launcher**: includes Windows launchers to run the built app locally without opening a dev environment.

## Tech Stack

- **Frontend:** React 19 + TypeScript (strict)
- **Build:** Vite
- **Styling:** Tailwind CSS v4 (`@tailwindcss/vite`)
- **Storage:** Dexie (IndexedDB)
- **Charts:** Recharts
- **Tests:** Vitest
- **Audio:** Web Audio API (synthesized typewriter keystroke sounds)

## Getting Started (Development)

### Prerequisites
- Node.js 20+ (Node 22 recommended)
- npm (or pnpm)

### Install
```bash
npm install
```

### Run dev server
```bash
npm run dev
```

### Build
```bash
npm run build
```

### Preview production build
```bash
npm run preview
```

## Run Without Dev Environment (Windows)

This repo includes local launchers:

- `KeyFlow.cmd` — starts a small local static server and opens the app UI
- `KeyFlow.vbs` — no-console launcher (opens in Edge/Chrome app mode when available)
- `serve-keyflow.mjs` — tiny Node static server for the built `dist/`

### Steps
1. Build once:
   ```bash
   npm run build
   ```
2. Double-click `KeyFlow.cmd` (or `KeyFlow.vbs`).
3. The app opens at `http://127.0.0.1:4173/`.

> Note: Opening `dist/index.html` directly via `file://` can result in a blank page because ES modules are blocked by browser security. Use the launcher/server.

## Scripts

- `npm run dev` — start Vite dev server
- `npm run build` — typecheck and build
- `npm run preview` — preview production build
- `npm run lint` — run Oxlint
- `npm test` — run Vitest once
- `npm run test:watch` — run Vitest in watch mode

## Project Structure

```text
src/
  components/    UI components (typing canvas, keyboard, hand overlay, results, modal, nav)
  data/          Layouts, lessons, wordlists/snippets
  db/            Dexie schema + repository (sessions, attempts, progress, settings)
  engine/        Pure logic (typing session, metrics, adaptive generator, sanitizer, audio)
  store/         Session hook
  views/         Practice, Lessons, Stats, Custom, Settings
tests/           Vitest unit tests for engine logic
spec.md          Product/implementation spec
```

## Privacy

KeyFlow is local-first:
- No account/login
- No backend
- No telemetry
- Your typing data is stored locally in your browser (IndexedDB)

You can export/import/reset your data from **Settings**.

## License

MIT (see `LICENSE`).
