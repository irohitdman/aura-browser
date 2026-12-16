---
version: alpha
name: Aura
description: A desktop design-reference browser using Space-tinted neutral grounds, clear container hierarchy, and Geist UI paired with Geist Mono technical metadata.
colors:
  body: "#0B0B0B"
  plate: "#161616"
  well: "#0F0F0F"
  key: "#262626"
  keylit: "#303030"
  alu: "#BBBBBB"
  ink: "#F2F2F2"
  mute: "#9A9A9A"
  line: "#232323"
  accent: "#9EB8D9"
  onaccent: "#0B0B0B"
typography:
  ui:
    fontFamily: Geist
    fontSize: 13px
    lineHeight: 1.5
    fontWeight: 400
  mono:
    fontFamily: Geist Mono
    fontSize: 10.5px
    lineHeight: 1.4
    fontWeight: 500
    letterSpacing: 0.06em
---

## Overview

Aura is a design-reference desktop browser built on Electron for capturing websites, typefaces, colors, illustrations, images, and UI regions. The product surface operates in **Operate** mode: chrome recedes behind captured artifacts through quiet neutral grounds, subtle 1px hairline borders, and a restrained accent lifted to maintain at least 3:1 contrast against the active Space tint.

## Colors

Each Space tints the base neutral ground dynamically (`tint` 0–100 mixes up to 20% of the active Space color into dark surfaces, or 16% on light grounds) while keeping ink, surface cards, and borders derived from the same tonal family. Use `{colors.accent}` sparingly for active focus rings, primary state indicators, classification tags, and interactive links (`Open specimen`, `Re-tag with AI`, collection active states). Primary actions in the library drawer pair dark neutral fill (`#2A2A2A → #141414` on light, `#5A5A5A → #3E3E3E` on dark) with white text so saved artifacts keep the only saturated chroma in the viewport.

## Themes

| Token Role | Dark Default (`#0B0B0B` base) | Light Mode (`#F4F4F2` base) |
|---|---|---|
| Ground (`--body`) | `#0B0B0B` (tinted +20% max) | `#F4F4F2` (tinted +16% max) |
| Card / Surface (`--plate`) | `#161616` | `#FFFFFF` |
| Input Well (`--well`) | `#0F0F0F` | `#FAF9F7` (60% mix to `#FFFFFF`) |
| Key / Active (`--key`) | `#262626` | `-14` RGB offset from `body` |
| Primary Ink (`--ink`) | `#F2F2F2` | `#141414` |
| Secondary Ink (`--mute`) | `#9A9A9A` | `#595959` |
| Border (`--line`) | `#232323` | `-20` RGB offset from `body` |
| Accent (`--accent`) | Space color lifted ≥ 3:1 | `#3D6BA8` (graphite) / lifted Space color |
| Text on Accent (`--onaccent`) | `#0B0B0B` | `#FFFFFF` |

## Typography

Aura enforces a strict two-voice typographic system using bundled variable fonts:

- **`{typography.ui}` (`Geist`):** Carries ~85% of the interface — sidebar Space/tab labels, command bar inputs, card titles, AI design briefs, personal notes, and action buttons. Never replace standard UI controls with monospace or decorative display faces.
- **`{typography.mono}` (`Geist Mono`):** Reserved strictly for structural section headers (uppercase `h2` and `.lab`), tabular counts (with `font-variant-numeric: tabular-nums`), hex color tokens, CSS snippet readouts, dimensions/weights/tracking metrics, timestamps, and keyboard shortcuts.
- **Captured Specimen Exception:** When displaying an inspected or saved website typeface inside a specimen preview, temporarily yield `{typography.ui}` to render the saved font's authentic `font-family` stack inside Aura's neutral frame.

## Layout

Product surfaces prioritize scannable task flows over uniform card grids. Drawer panels (`#det` at 396px width in Library) must separate **immediate user decision data** (can I read this typeface? where can I get it or a free alternative? what should I pair it with?) from **housekeeping metadata** (tags, collections, personal note) rather than giving every attribute identical full-width boxes.

## Do's and Don'ts

- **Do** pin the primary retrieval/action footer at the bottom of inspector drawers (`Open page`, `Open specimen`, `Delete`) so navigation actions stay predictable regardless of content length.
- **Do** verify every interactive state (default, hover, focus, active, disabled, empty) and ensure all icons use uniform stroke SVGs rather than Unicode glyphs.
- **Don't** duplicate tag lists (such as separate `Classification Tags` and `Tags` sections) or inflate empty optional inputs like notes so they crowd out specimen testing above the fold.
- **Don't** surface raw CSS variables or developer debug labels (`SURFACE TEST · #FAF8F3`) inside end-user preview specimens; label surfaces in plain designer language (`Light canvas` / `Dark canvas`).
