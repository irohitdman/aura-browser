# Aura v2 — Product Intent, Architecture & Features

Aura is a macOS browser built for designers and builders on Electron (Chromium). Its core design philosophy is **quiet precision**: the browser chrome stays out of the way so the page leads, while giving you instant access to visual inspection, side-by-side comparison, AI page intelligence, and distraction-free media playback.

---

## 1. Design Intent & Principles

- **Content-first chrome**: Every bar, border, and panel uses a restrained obsidian palette (`#0B0B0B` body, `#0F0F0F` wells, `#161616` plates, `#232323` hairlines, `#9EB8D9` accent) in dark mode with full light and macOS-matched themes.
- **No forced layout reflows when peeking**: In toolbar-hidden + sidebar-hidden mode, hovering the left edge floats the sidebar as an overlay card over the full-width page rather than squishing the website viewport.
- **Never trap the user**: Even if you hide both the toolbar and sidebar during a session, Aura always launches back into a usable Sticky sidebar state on restart.
- **Works across any platform**: Media Picture-in-Picture, visual inspection, and AI page analysis work on any website—not hardcoded to one domain.

---

## 2. Chrome, Sidebar & Toolbar-Hidden Modes

### Sidebar States
Aura supports three sidebar states (via the header toggle button, **Settings → General**, or keyboard shortcuts):
- **Sticky (`⌘⇧1`)**: Full `252px` sidebar with pinned tiles, collapsible folders, `Today` tabs, `System` tabs, and the Spaces dock.
- **Collapsed (`⌘⇧2`)**: `60px` icon strip with `1–9` quick-switch badges, folder pills, and vertical Space indicators.
- **Hidden (`⌘⇧3`, `⌘\`)**: Zero-width sidebar revealed by hovering within `14px` of the window's left edge.

### Hide Toolbar (Sidebar-Only Mode) (`⌥⌘B`)
Toggling **Toolbar → Hide (Sidebar only)** in **Settings → General** or **More (`•••`) → Hide Top Toolbar** removes the `40px` top bar and reorganizes all chrome controls inside the sidebar:
- **Top Header**: `Aura / Space` branding + sidebar toggle button (`#sbBtn`).
- **Navigation + Address Well**: Inline `<` `>` `↻` controls paired with the compact URL / Command Bar pill (`⌘K`).
- **Bottom Utility Stack** (anchored cleanly above the Spaces dock):
  - **Page Tools**: Live **Inspect & Aura Farming (`⌘I`)** pill (showing extracted site swatches + primary typeface) + **Split View (`⌘⇧\`)** button.
  - **Destinations**: **Library**, **Downloads**, **Settings**, and **More (`•••`)** (including `Show Top Toolbar ⌥⌘B`, Zoom, Find in Page, Print, and DevTools).
- When the toolbar is hidden, the sidebar toggles strictly between **Sticky** and **Hidden** (Collapsed is disabled so navigation and URL controls always have room).

### Arc-Style Floating Card Overlay (Toolbar Hidden + Sidebar Hidden)
When both the toolbar and sidebar are hidden, hovering the left edge reveals a **`372px`-wide floating frosted card** (`#side.reveal`, `95%` solid obsidian/light surface, `16px` rounded corners, `14px` inset from window edges):
- **Full-width website preserved**: The active webpage is never resized or reflowed.
- **Real-time tab switching (`refreshRevealStill`)**: Clicking another tab or loading a page while the overlay card is open immediately updates the page behind the overlay without needing to move your cursor off the sidebar.

### Dual Split View (`⌘⇧\`)
- Opens two live `WebContentsView` panes side-by-side separated by a draggable `6px` divider with focus indicator and minimum `200px` pane clamping.

---

## 3. Aura AI & Aura Farming (`⌘J`)

- **Multi-Provider Support** ([`src/main/ai.js`](src/main/ai.js)): Works with **Google Gemini**, **OpenAI**, and **Anthropic Claude** using your own API key (stored locally on your Mac).
- **Live Model Discovery (`listModels`)**: Fetches available models directly from the selected provider's API in **Settings → Aura AI**, with curated defaults (`gemini-3-flash-preview` default for Gemini).
- **Resilient Execution (`askAi`)**: Automatically retries once on transient `429`/`503`/`529` or high-demand errors and falls back through sibling models in the provider's list while failing fast on auth/bad-request errors.
- **Page & Selection Intelligence**:
  - **Page Summary & Q&A**: Reads the active page text and summarizes or answers questions in the side panel.
  - **Right-click Selection Actions**: **Explain**, **Summarize**, or **Translate** selected text into your chosen target language.

---

## 4. Universal Auto Picture-in-Picture (`src/main/pip.js`)

Whenever you switch from Aura to another app (e.g., an editor or IDE) while media is playing, Aura automatically pops it into Picture-in-Picture (`90ms` blur debounce so in-app clicks never false-trigger), and restores it cleanly when you return to Aura:
- **Video PiP (YouTube, Vimeo, Twitch, any `<video>`)**: Uses native Chromium `requestPictureInPicture()` (stripping `disablePictureInPicture` if set) for smooth hardware-accelerated playback.
- **Audio Mini-Player (Spotify, SoundCloud, Apple Music, any playing audio)**: Opens a draggable, always-on-top floating window ([`src/pages/pip.html`](src/pages/pip.html)) in the bottom-right corner with:
  1. **Play / Pause**
  2. **`Open Tab ↗` CTA** — brings Aura to focus and switches directly to the tab playing the media
  3. **Close (`×`)** — closes the PiP window while keeping playback running in the background
- Configurable via **Settings → General → Auto Picture-in-Picture** (enabled by default).

---

## 5. Designer Workspace Tools

- **This Page Inspector (`⌘I`)**: Extracts live color swatches, font families, border radii, and motion cues (`READ_LOOK`), links fonts to Google Fonts / Fonts In Use (`typefaces.js`), and exports CSS custom properties.
- **Visual Library (`⌘⇧O`, `aura://library/`)**: Save full pages (`⌘S`), looks (`⌘⇧S`), typefaces (`⌥⌘T`), colors (`⌥⌘C`), or drag-selected areas (`⌘⇧A`) with natural-language search, PNG export, and trash/restore.
- **Daily (`aura://newtab/`)**: Clean new-tab launchpad with quick search/address input and the 13-site Orbital Inspiration Ring (`⇧⌘I`).
- **Spaces (`⌃1–⌃4`, `⌘⇧N`)**: Separate browser profiles per Space with independent cookies, logins, tabs, and accent tint.
- **Command Bar (`⌘K` / `⌘L`)**: Unified launcher for URLs, search, open tabs, saved Library items, history, and commands.
- **Extensions & Security**: Unpacked folder + `.crx`/`.zip` Chrome extension installer, macOS Keychain-encrypted password manager with CSV import, History (`⌘Y`), and Downloads (`⌥⌘L`).

---

## 6. Project Structure

```text
src/
  main/
    ai.js          Multi-provider LLM client (Gemini, OpenAI, Anthropic) + retry/fallback
    browser.js     Browser window, WebContentsView layout, Split View, edge reveal, PiP hooks
    daily.js       Daily inspiration cache service
    extensions.js  CRX2/CRX3 & ZIP Chrome extension unpacker/installer with Zip Slip validation
    extract.js     Page palette, typography, area, and element extraction scripts
    library.js     Visual Library persistence & search
    main.js        Electron entry, menus, IPC handlers, macOS auth
    pip.js         Universal Video PiP + Floating Audio Mini-Player manager
    records.js     History, Downloads, and macOS Keychain-encrypted Passwords
    split.js       Split View geometry & pane clamping
    state.js       Persistent state defaults, safeStorage API-key encryption & repairState
    store.js       Debounced JSON file persistence
    theme.js       Dark/light/Space-tinted CSS token generator
    typefaces.js   Font family normalization & foundry metadata
  pages/           Internal aura:// pages (Daily, Library, History, Downloads, Settings, Welcome, Error, PiP)
  preload/         Context-isolated IPC bridges (shell.js, web.js, pip.js)
  shell/           Browser chrome UI (index.html, shell.js, shell.css, icons.js)
scripts/
  preview.js       Standalone HTTP preview server (http://127.0.0.1:4173/)
tests/             Node test suite (18 unit tests)
```

---

## 7. Development, Testing & Packaging

```sh
# Install dependencies
npm install

# Run the Electron app
npm start

# Run the browser-based UI preview server (http://127.0.0.1:4173/)
node scripts/preview.js

# Run unit tests
node --test tests/*.test.js

# Build macOS arm64 DMG (ULFO + maximum compression)
npm run dist:mac
```
