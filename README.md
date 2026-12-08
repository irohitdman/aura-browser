# Aura

A Mac browser for designers that remembers what you save by how it looks, with sidebar-only mode, Split View, Aura Farming AI, and automatic Video/Audio Picture-in-Picture. Built on Electron (Chromium).

> See [FEATURES.md](FEATURES.md) for the full design philosophy, architecture, and detailed feature breakdown.

## Run it

**Installed app.** Open `dist/Aura-2.0.0-arm64.dmg` (Apple Silicon Macs) and drag `Aura.app` to Applications. If macOS Gatekeeper flags an unsigned local build, run once in Terminal:

```sh
xattr -cr /Applications/Aura.app && codesign --force --deep --sign - /Applications/Aura.app
```

**From source.**

```sh
npm install
npm start                    # run the Electron app
node scripts/preview.js      # run the web UI preview at http://127.0.0.1:4173/
node --test tests/*.test.js  # run unit tests
npm run dist:mac             # build dist/Aura-2.0.0-arm64.dmg (arm64, ULFO)
```

## Highlights

- **Tabs & Spaces** (`⌃1–⌃4`, `⌘⇧N`): Pinned tiles, folders, and Today tabs with isolated browser profiles and custom tints per Space.
- **Sidebar & Toolbar-Hidden Mode** (`⌘⇧1–3`, `⌘\`, `⌥⌘B`): Sticky, Collapsed, and Hidden sidebar states, plus a Sidebar-Only mode that hides the top toolbar and reveals an Arc-style `372px` floating frosted card on left-edge hover with real-time tab updates.
- **Dual Split View** (`⌘⇧\`): Side-by-side live panes with a draggable `6px` divider.
- **Aura AI & Aura Farming** (`⌘J`): Multi-provider LLM support (Gemini, OpenAI, Anthropic) with live model fetching, automatic retry/fallback, page summaries, and selection translation.
- **Auto Picture-in-Picture**: Automatically floats playing videos (YouTube, etc.) or audio (Spotify, etc.) into PiP when switching to another app, with Play/Pause, `Open Tab ↗` CTA, and background-safe Close.
- **Designer Inspector & Visual Library** (`⌘I`, `⌘S`, `⌘⇧O`): Live palette & typography extraction, natural-language Library search, and CSS variable export.

## Layout

```text
src/main/      main process: window, tabs, Spaces, AI, PiP, saves, history, downloads, passwords, menus
src/preload/   context-isolated bridges for chrome, tabs, and PiP mini-player
src/shell/     the chrome: sidebar, toolbar, command bar, inspector panel
src/pages/     aura:// pages: Daily, Library, History, Downloads, Settings, Welcome, PiP mini-player
scripts/       preview.js standalone UI preview server
tests/         unit test suite
assets/fonts/  Geist and Geist Mono (SIL OFL)
```

User data lives in `~/Library/Application Support/Aura Version 2`.
