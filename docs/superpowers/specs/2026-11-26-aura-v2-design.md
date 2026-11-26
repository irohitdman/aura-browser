# Aura Browser v2 — Design Specification

**Date:** 2026-11-26  
**Project:** `aura-browser` (forked from `https://github.com/irohitdman/aura-browser`)  
**Local Path:** `/Users/rohit/.gemini/antigravity/scratch/aura-browser`

---

## 1. Intent & Why

Aura v0 proved the core concept of a Mac-first Electron browser for designers—Spaces, a calm sidebar, `This page` token inspection, a local Library, and Daily inspiration—but feels unfinished and lacks several key capabilities from earlier prototypes. Aura v2 elevates the browser into a cohesive, smooth, daily-driver product by polishing the chrome, restoring Split View and AI-assisted browsing (**Aura Farming** + text actions), supporting Chrome extension installs, upgrading **Daily** with real website snapshots and live sources, and adding **Onboarding** that builds a personal **Taste Palette** from imported bookmarks.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- **Visual & Interaction Finesse:** Eliminate layout jitter, polish transitions, fill dead space in the sidebar header with the Aura logo + wordmark, keep the top toolbar visible on macOS, and move **Library** into the top-right toolbar (leaving only Spaces and tabs in the sidebar).
- **Split View:** Render two `WebContentsView` tabs side-by-side inside the main frame with independent navigation and focus.
- **Aura Farming & Selection AI:** Integrate a configurable LLM API (Gemini, OpenAI, Anthropic) for whole-page summarization/analysis (**Aura Farming**) and text-selection actions (**Explain**, **Summarize**, **Translate**).
- **Chrome Extension Installation:** Allow installing extensions directly via Chrome Web Store URL or Extension ID (downloading and unpacking `.crx` into `userData/extensions`), alongside existing unpacked extension support.
- **Daily Overhaul:** Add **FWA** and **One Page Love** alongside Awwwards, add an **Interactions** section, capture real homepage snapshots for website cards, and render dedicated typeface specimen thumbnails for typography cards.
- **Onboarding & Taste Profile:** First-run flow to import Chrome/Safari bookmarks, sample 10–30 sites with a few quick questions, and generate a **Taste Palette** saved in the Library.

### Non-Goals
- Full Chrome Web Store UI embedding or automatic background extension auto-updates.
- Cloud sync or multi-device account servers (all data, saves, and API keys stay local on this Mac).
- Replacing Electron or rewriting the UI in React/Vite.

### Anti-Goals
- Cluttering the chrome with Chrome-style tab strips or heavy toolbars; the calm, designer-focused aesthetic must be preserved.
- Blocking browser startup if the user skips onboarding or has no LLM API key configured (AI features degrade gracefully with a clear prompt to add a key in Settings).

---

## 3. Constraints

- **Electron `BaseWindow` + `WebContentsView`:** Electron does not composite HTML DOM over native `WebContentsView` layers without z-order/overlay management (`rt.overlay` + `#still` screenshot backdrop in v0). Any floating UI (command bar, popovers, selection menu, Aura Farming drawer) must either push the `WebContentsView` bounds aside (like `#panel`) or use the existing overlay mechanism.
- **macOS `hiddenInset` Traffic Lights:** Keeping the top toolbar visible means traffic lights sit cleanly in the sidebar top-left (or toolbar left when sidebar is collapsed/hidden) without colliding with the Aura logo/wordmark.
- **Chrome Extension APIs in Electron:** Electron supports Manifest V3/V2 unpacked extensions via `ses.extensions.loadExtension`, but does not expose `chrome.webstore`. Installing from the Chrome Web Store requires fetching the `.crx` package from Google's CRX endpoint, stripping the CRX2/CRX3 header, unzipping, and loading as an unpacked directory.
- **LLM API Keys:** Stored locally in `userData` (using Electron `safeStorage` where available, or state storage) and never sent anywhere except the user-chosen provider endpoint.

---

## 4. Approaches Considered

1. **Approach 1: Direct Native Electron Upgrade *(Selected)***
   - Keep v0's zero-bundler architecture (`src/main/`, `src/preload/`, `src/shell/`, `src/pages/`).
   - Extend `Browser.frame()`/`layout()` for Split View, add modular main-process services (`ai.js`, `daily.js`, `crx.js`, `bookmarks.js`), and refine existing vanilla JS/CSS views.
   - **Why:** Preserves v0's fast startup, existing persistence (`state.js`, `library.js`, `theme.js`), and clean codebase without framework rewrite overhead.

2. **Approach 2: Migrate Shell & Pages to React + Vite *(Rejected)***
   - Would add build tooling and require rewriting `shell.js`, `daily.js`, `library.js`, and `settings.js`, slowing delivery without solving any Electron-level constraint.

---

## 5. Architecture & File Changes

### 5.1 Chrome Shell & Layout (`src/main/browser.js`, `src/shell/index.html`, `src/shell/shell.css`, `src/shell/shell.js`, `src/shell/icons.js`)
- **Sidebar Header (`.stop`):** Display the Aura mark and `Aura` wordmark next to the sidebar toggle button (clearing the traffic lights at `x: 18, y: 14`).
- **Top Toolbar (`#bar`):** Default `ui.toolbar` to `true` and keep it visible. Move the **Library** button (`⌘⇧O`) from `#sbar` to the right side of `#bar` (next to Downloads/Settings/Aura Farming). Remove Library from `#sbar` so the sidebar bottom holds only Spaces and the `+` New menu.
- **Command Bar (`⌘K`):** Keep centered `#cmd` overlay with smooth open/close transitions and unified search across tabs, history, Library saves, and browser commands.
- **This Page & Library Inspector (`#panel`):** Push-aside right pane showing extracted Colours, Typefaces, and Values (Radius, Measure, Motion). When a page is saved to Library, display its saved status, notes, and quick **Copy as CSS** / **Open in Library** actions directly in the pane.
- **Visual Finesse:** Smooth `WebContentsView` bounds updates, consistent 12px border radius and 1px hairline framing, refined hover/active states, and zero layout jump when toggling panels.

### 5.2 Split View (`src/main/browser.js`, `src/main/state.js`, `src/shell/shell.js`)
- *(Builder-settled)* Store `sp.split = [leftId, rightId]` separately from `sp.activeId` (which tracks focus) and `sp.splitRatio` (default `0.5`) so focusing the right pane never swaps pane positions. Clicking a third tab in the sidebar replaces the currently focused pane; closing or exiting Split View returns to single-pane view.
- Update `Browser.frame()` and `Browser.layout()` to compute bounds for `left` and `right` `WebContentsView` panes separated by a `6px` draggable divider (using `rt.overlay` pointer capture during drag).
- Add Split View toggle button in the toolbar (`⌘\`) and tab context menu ("Open in Split View").

### 5.3 AI & Aura Farming (`src/main/ai.js`, `src/preload/web.js`, `src/shell/shell.js`, `src/pages/settings.html`, `src/pages/settings.js`)
- **LLM Client (`src/main/ai.js`):** Supports Gemini (`generativelanguage.googleapis.com`), OpenAI (`api.openai.com`), and Anthropic (`api.anthropic.com`) via Node `fetch`, configured in **Settings** (provider, model, API key, test connection).
- **Aura Farming:** Toolbar button + `⌘⇧A` opens the right-hand **Aura Farming** mode in `#panel` (toggleable alongside `This Page`), extracting readable page text from the active `WebContentsView` and displaying a concise page summary, key takeaways, design/UX breakdown, and a follow-up question input.
- **Text Selection Actions:** Triggered via native right-click context menu (**Explain**, **Summarize**, **Translate**) on selected text, streaming/displaying the result cleanly in `#panel` (avoiding CSP/iframe conflicts on arbitrary sites).

### 5.4 Chrome Extension Installer (`src/main/crx.js`, `src/main/browser.js`, `src/pages/settings.html`, `src/pages/settings.js`)
- In Settings → Extensions, add an input accepting a **Chrome Web Store URL** or **32-character Extension ID**.
- `crx.js` downloads the `.crx` from `clients2.google.com/service/update2/crx`, parses the CRX3/CRX2 binary header to extract the ZIP payload, unpacks it into `app.getPath('userData')/extensions/<id>`, and registers its path in `d.settings.extensions`.
- Immediately loads the unpacked extension into active Space sessions and supports enable/remove controls.

### 5.5 Daily Overhaul (`src/main/daily.js`, `src/pages/daily.html`, `src/pages/daily.css`, `src/pages/daily.js`, `src/pages/daily-data.js`)
- **Sources:** Add **FWA** (`thefwa.com`) and **One Page Love** (`onepagelove.com`) alongside Awwwards, Google Fonts, Godly, Brand New, and Dribbble.
- **Sections:** Add an **Interactions** tab/section showcasing curated UI & motion interactions across platforms (e.g., CodePen, Codrops, X/interactive demos, WebGL/CSS motion picks).
- **Website Thumbnails:** `daily.js` (main process) fetches fresh picks in the background and uses a hidden offscreen `WebContentsView` to capture real `1280×800` homepage snapshots cached as JPEG/PNG under `userData/daily-cache/` (served via `aura://daily-thumb/<id>.jpg`). Falls back cleanly to curated data if offline.
- **Typography Thumbnails:** Render true typographic specimen cards (large glyph/word sample in the actual typeface, weight/style metadata, foundry/source) rather than generic website-style boxes, ensuring Google Fonts / local `@font-face` loads reliably.

### 5.6 Onboarding & Taste Profile (`src/main/bookmarks.js`, `src/pages/onboarding.html`, `src/pages/onboarding.css`, `src/pages/onboarding.js`, `src/main/library.js`)
- Trigger `aura://onboarding/` on first launch (when `d.settings.onboarded` is false), with a "Re-run Onboarding" option in Settings.
- **Step 1 — Import Bookmarks:** Auto-detect local Chrome/Safari bookmark files on macOS (with explicit file-picker fallback for HTML bookmark exports) and parse URLs/titles.
- **Step 2 — Taste Curation (10–30 sites):** Let the user choose how many sites to review (10, 20, or 30). Run a bounded background `WebContentsView` + `READ_LOOK` queue (with per-site timeout and graceful skip for auth-walled/dead URLs) to extract real colors and typefaces while the user answers quick visual/taste questions (minimal vs. expressive, typography-led, motion, color mood).
- **Step 3 — Taste Palette Generation:** Combine extracted site palettes/typefaces + answers via `ai.js` (with a deterministic local aggregation fallback from extracted site tokens if no API key is set) to generate a **Taste Palette** (dominant colors, preferred type styles, aesthetic keywords, summary) and save it as a first-class item in `library.js` (`kind: 'taste'`).

---

## 6. What's Left to the Builder

- Exact CSS spacing, animation curves, and icon paths matching Faceplate v3.4 tokens in `theme.js` / `shell.css`.
- Specific scraping/RSS selectors for FWA, One Page Love, and Awwwards in `src/main/daily.js` (with resilient fallback to `daily-data.js`).
- Prompt engineering details for `src/main/ai.js` and `onboarding.js`.
