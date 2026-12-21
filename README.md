<div align="center">

# ⌨️ KeyFlow

### *Flow from beginner to touch-typing wizard.*

**A local-first, zero-account typing tutor that helps you build accuracy, speed, and confidence — right in your browser.**

<p>
  <a href="https://github.com/mamoonk/typefast/blob/main/LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/License-MIT-2ea44f?style=for-the-badge"></a>
  <img alt="React 19" src="https://img.shields.io/badge/React-19-149eca?style=for-the-badge&logo=react&logoColor=white">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-Strict-3178c6?style=for-the-badge&logo=typescript&logoColor=white">
  <img alt="Vite" src="https://img.shields.io/badge/Vite-8-646cff?style=for-the-badge&logo=vite&logoColor=white">
  <img alt="Local First" src="https://img.shields.io/badge/Local--First-Private-f59e0b?style=for-the-badge">
</p>

<p>
  <a href="#-features">Features</a> •
  <a href="#-quick-start">Quick Start</a> •
  <a href="#-run-without-dev-environment-windows">Desktop Launcher</a> •
  <a href="#-project-structure">Project Structure</a> •
  <a href="#-privacy">Privacy</a>
</p>

</div>

---

## ✨ Features

<table>
  <tr>
    <td width="50%">
      <h3>🧭 Beginner → Expert Wizard</h3>
      A guided setup flow asks your level and goals, then configures the right session: <b>Words, Timed, Bigrams, Numbers & Symbols, Code, or Adaptive</b> — including word count, punctuation, and capitals.
    </td>
    <td width="50%">
      <h3>🎓 Guided Lessons</h3>
      A staged learning path (<b>Beginner → Intermediate → Advanced → Expert</b>) with lesson gating, progress tracking, and a “Continue where you left off” experience.
    </td>
  </tr>
  <tr>
    <td width="50%">
      <h3>🎯 Real-Time Practice</h3>
      Live WPM, accuracy, and time feedback with a clean typing canvas, caret styles, error highlighting, and a virtual keyboard.
    </td>
    <td width="50%">
      <h3>🤲 Natural Hand Overlay</h3>
      Transparent, curvy finger impressions over the keyboard show the <b>next finger to use</b>, with subtle animation (and reduced-motion support).
    </td>
  </tr>
  <tr>
    <td width="50%">
      <h3>🧠 Adaptive Coaching</h3>
      End-of-session <b>“What to practice next”</b> recommendations based on frequent misses, accuracy, and backspace habits — plus adaptive drills.
    </td>
    <td width="50%">
      <h3>📊 Progress & Stats</h3>
      Session history, WPM/accuracy trends, key heatmap/confusions, weak bigrams, consistency, and streak tracking.
    </td>
  </tr>
  <tr>
    <td width="50%">
      <h3>📝 Custom Text Practice</h3>
      Paste/import your own text, sanitize it safely, chunk it, and practice real-world content.
    </td>
    <td width="50%">
      <h3>🔒 Local-First by Design</h3>
      No account. No backend. No telemetry. Your data stays in your browser (IndexedDB via Dexie), with export/import/reset controls.
    </td>
  </tr>
</table>

---

## 🧰 Tech Stack

| Layer | Tools |
|---|---|
| **UI** | React 19, TypeScript (strict) |
| **Build** | Vite |
| **Styling** | Tailwind CSS v4 (`@tailwindcss/vite`) |
| **Storage** | Dexie (IndexedDB) |
| **Charts** | Recharts |
| **Testing** | Vitest |
| **Audio** | Web Audio API (synthesized typewriter keystrokes) |

---

## 🚀 Quick Start

### Prerequisites

- **Node.js 20+** (Node 22 recommended)
- **npm** (or pnpm)

### 1) Install

```bash
npm install
```

### 2) Run the dev server

```bash
npm run dev
```

### 3) Build for production

```bash
npm run build
```

### 4) Preview the production build

```bash
npm run preview
```

---

## 🖥️ Run Without Dev Environment (Windows)

KeyFlow includes simple local launchers so you can run it like an app (no VS Code / no dev server commands).

| File | What it does |
|---|---|
| `KeyFlow.cmd` | Builds `dist/` if needed, starts the local server, opens the UI |
| `KeyFlow.vbs` | No-console launcher (opens in Edge/Chrome app mode when available) |
| `serve-keyflow.mjs` | Tiny Node static server for the built app |

### Steps

1. Build once:
   ```bash
   npm run build
   ```
2. Double-click **`KeyFlow.cmd`** (or **`KeyFlow.vbs`**)
3. KeyFlow opens at: **http://127.0.0.1:4173/**

> [!TIP]
> Don’t open `dist/index.html` directly via `file://` — ES module loading can be blocked by browser security and cause a blank page. Use the launcher/server.

---

## 📜 Scripts

```bash
npm run dev         # Start Vite dev server
npm run build       # Typecheck + production build
npm run preview     # Preview production build
npm run lint        # Run Oxlint
npm test            # Run Vitest once
npm run test:watch  # Run Vitest in watch mode
```

---

## 🗂️ Project Structure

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

---

## 🔒 Privacy

KeyFlow is **local-first**:

- ✅ No account / login
- ✅ No backend
- ✅ No telemetry
- ✅ Your typing data stays in your browser (IndexedDB)

You can **export, import, or reset** your data anytime from **Settings**.

---

## 🗺️ What’s Inside

- **Practice modes:** Words, Timed, Bigrams, Numbers & Symbols, Code, Adaptive
- **Wizard setup:** level + mode + length + punctuation/capitals
- **Lesson journey:** staged curriculum with progress and resume
- **Feedback:** WPM, accuracy, weak keys, next-practice recommendations
- **Comfort:** theme, keyboard layout, sound toggle, virtual keyboard, hand overlay

---

## 📄 License

MIT © [mamoonk](https://github.com/mamoonk) — see [`LICENSE`](./LICENSE).

<div align="center">
  <sub>Built for focused practice, calm rhythm, and steady improvement.</sub>
</div>
