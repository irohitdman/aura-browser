// Local HTTP preview server for Aura Browser's HTML/CSS/JS chrome and internal pages.
// Lets you inspect how Aura looks and behaves on macOS inside any browser tab without Electron.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { tokens, SPACE_COLOURS, SPACE_ICONS } = require('../src/main/theme');
const { computeSplitFrames } = require('../src/main/split');
const { askAi, buildSelectionPrompt, buildPageSummaryPrompt } = require('../src/main/ai');
const { TYPEFACE_DB } = require('../src/main/typefaces');
const { DailyService } = require('../src/main/daily');

const ROOT = path.join(__dirname, '..');
const previewDaily = new DailyService(null, path.join(ROOT, '.preview-daily-cache.json'));
previewDaily.refresh(false).catch(() => {});
const SRC = path.join(ROOT, 'src');
const PORT = Number(process.env.PORT || 4173);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.json': 'application/json'
};

function themeFor(space, mode) {
  return tokens(space, mode);
}

const SHELL_SHIM = `
(function () {
  const SPACES = [
    { id: 'personal', name: 'Personal', icon: 'home', color: 'red', tint: 22 },
    { id: 'work', name: 'Work', icon: 'briefcase', color: 'graphite', tint: 0 },
    { id: 'research', name: 'Research', icon: 'compass', color: 'blue', tint: 28 }
  ];
  const SPACE_ICONS = ${JSON.stringify(SPACE_ICONS)};
  const SPACE_COLOURS = ${JSON.stringify(SPACE_COLOURS)};
  const SAMPLE_LOOK = {
    host: 'huxleysaga.com',
    colours: [
      { hex: '#0B0B0B', role: 'Background' },
      { hex: '#F2F2F2', role: 'Ink' },
      { hex: '#F57327', role: 'Accent' },
      { hex: '#262626', role: 'Surface' },
      { hex: '#9EB8D9', role: 'Highlight' }
    ],
    faces: [
      { family: 'Geist', stack: 'Geist, sans-serif', weight: 600, size: '48px', role: 'Display', licence: 'Google Fonts, free', url: 'https://fonts.google.com/specimen/Geist' },
      { family: 'Geist Mono', stack: "'Geist Mono', monospace", weight: 400, size: '13px', role: 'Body / UI', licence: 'Google Fonts, free', url: 'https://fonts.google.com/specimen/Geist+Mono' }
    ],
    style: {
      name: 'Dark Obsidian Modern',
      tags: ['Dark ground', '12px radius', 'Sans-led'],
      reason: 'High-contrast #0B0B0B ground paired with tight grotesk headings, 1px hairline borders, and warm #F57327 focal accents.',
      prompt: 'Design a dark obsidian modern web UI on #0B0B0B ground and #161616 elevated cards, crisp 1px #232323 borders, Geist display sans + Geist Mono metadata, 12px radius, and #F57327 accent highlights.'
    },
    illustration: {
      detected: true,
      style: 'Flat Geometric Vector & Monoline Icons',
      medium: 'SVG Vector',
      how: 'Minimal geometric silhouettes and 1.6px stroke monoline icons that carry zero drop-shadow clutter.',
      prompt: 'Flat geometric editorial vector art on #0B0B0B obsidian ground, sharp architectural shapes in #F57327 and #9EB8D9, clean 1.6px monoline strokes, minimal modern aesthetic.'
    },
    values: { radius: '12px', measure: '64ch', motion: '420ms cubic' }
  };

  const state = {
    active: 'work',
    spaces: SPACES,
    sp: {
      personal: {
        pins: [
          { id: 'p_sp0', url: 'https://open.spotify.com', title: 'Spotify', live: true },
          { id: 'p_gm0', url: 'https://mail.google.com', title: 'Gmail', live: true },
          { id: 'p_gg0', url: 'https://www.google.com', title: 'Google', live: true },
          { id: 'p1', url: 'https://dribbble.com', title: 'Dribbble', live: true }
        ],
        folders: [],
        today: [
          { id: 't_p1', url: 'aura://newtab/', title: 'Daily', live: true },
          { id: 't_p2', url: 'https://open.spotify.com', title: 'Spotify — Web Player', live: true },
          { id: 't_p3', url: 'https://mail.google.com', title: 'Gmail — Inbox', live: true }
        ],
        activeId: 't_p1',
        split: null,
        splitRatio: 0.5
      },
      work: {
        pins: [
          { id: 'p_sp', url: 'https://open.spotify.com', title: 'Spotify', live: true },
          { id: 'p_gm', url: 'https://mail.google.com', title: 'Gmail', live: true },
          { id: 'p_gg', url: 'https://www.google.com', title: 'Google', live: true },
          { id: 'p2', url: 'https://awwwards.com', title: 'Awwwards', live: true }
        ],
        folders: [
          { id: 'f1', name: 'References', open: true, items: [
            { id: 'f_1', url: 'https://godly.website', title: 'Godly', live: false },
            { id: 'f_2', url: 'https://fonts.google.com', title: 'Google Fonts', live: true },
            { id: 'f_3', url: 'https://dribbble.com', title: 'Dribbble', live: true }
          ] }
        ],
        today: [
          { id: 't1', url: 'aura://newtab/', title: 'Daily', live: true },
          { id: 't_sp', url: 'https://open.spotify.com', title: 'Spotify — Liked Songs', live: true },
          { id: 't_gm', url: 'https://mail.google.com', title: 'Gmail — Inbox (3)', live: true },
          { id: 't_gg', url: 'https://www.google.com', title: 'Google', live: true },
          { id: 't2', url: 'aura://library/', title: 'Library', live: true },
          { id: 't3', url: 'aura://settings/', title: 'Settings', live: true }
        ],
        activeId: 't1',
        split: null,
        splitRatio: 0.5
      },
      research: {
        pins: [],
        folders: [],
        today: [{ id: 't_r1', url: 'aura://newtab/', title: 'Daily', live: true }],
        activeId: 't_r1',
        split: null,
        splitRatio: 0.5
      }
    },
    ui: { sidebar: 'full', toolbar: true, theme: 'dark', textSize: 'sleek', panel: false, panelMode: 'look' },
    rt: { overlay: false, revealSide: false, revealBar: false, revealLights: false, flash: null, downloads: 0, aura: null }
  };

  let flashTimer = null;
  function setFlash(obj, ms = 4500) {
    clearTimeout(flashTimer);
    state.rt.flash = obj;
    if (obj && ms) {
      flashTimer = setTimeout(() => {
        state.rt.flash = null;
        push();
      }, ms);
    }
  }
  function clearFlash() {
    clearTimeout(flashTimer);
    state.rt.flash = null;
  }

  let stateListeners = [];
  let cmdListeners = [];
  let iframe = null;
  let iframe2 = null;

  function currentSpace() {
    return state.spaces.find(s => s.id === state.active) || state.spaces[0];
  }
  function spData() {
    return state.sp[state.active];
  }
  function allItems(s) {
    const d = s || spData();
    const out = [...d.pins];
    d.folders.forEach(f => out.push(...f.items));
    out.push(...d.today);
    return out;
  }
  function currentItem() {
    const d = spData();
    return allItems(d).find(x => x.id === d.activeId) || d.today[0];
  }
  function pageUrlFor(cur) {
    const url = cur && cur.url;
    if (!url) return '/pages/daily.html?space=' + encodeURIComponent(state.active) + '&theme=' + encodeURIComponent(state.ui.theme);
    const m = /^aura:\\/\\/([a-z]+)/.exec(url);
    if (m) {
      const k = m[1] === 'newtab' ? 'daily' : m[1];
      return '/pages/' + k + '.html?space=' + encodeURIComponent(state.active) + '&theme=' + encodeURIComponent(state.ui.theme);
    }
    return '/web-preview.html?url=' + encodeURIComponent(url) + '&title=' + encodeURIComponent((cur && cur.title) || '');
  }
  function lookFor(cur) {
    if (!cur || !cur.url) return SAMPLE_LOOK;
    let host = 'huxleysaga.com';
    try { host = new URL(cur.url).hostname.replace(/^www\\./, ''); } catch (e) {}
    if (/^aura:/.test(cur.url)) return SAMPLE_LOOK;
    const byHost = {
      'awwwards.com': {
        host: 'awwwards.com',
        colours: [{ hex: '#F7F6F2', role: 'Background' }, { hex: '#141414', role: 'Text' }, { hex: '#E5534B', role: 'Accent' }, { hex: '#222222', role: 'Surface' }],
        faces: [{ family: 'Geist', stack: 'Geist, sans-serif', weight: 600, size: '44px', role: 'Display', licence: 'Google Fonts, free', url: 'https://fonts.google.com/specimen/Geist' }],
        style: { name: 'Editorial Minimalism', tags: ['Light canvas', 'High contrast', 'Sans-led'], reason: 'Warm paper #F7F6F2 canvas with dense showcase cards, bold tight display type, and #E5534B editorial accents.', prompt: 'Design an editorial minimalism showcase UI on warm off-white #F7F6F2, #141414 bold sans headings, #E5534B callouts, 12px cards, generous whitespace.' },
        illustration: { detected: true, style: 'Monoline Vector & Badges', medium: 'SVG Vector', how: 'Crisp monoline award marks and geometric card thumbnails without heavy gradients.', prompt: 'Minimalist editorial vector badge & geometric grid artwork on #F7F6F2 paper, #141414 ink, #E5534B focal accent, Swiss precision.' },
        values: { radius: '12px', measure: '68ch', motion: 'CSS animation' }
      },
      'fonts.google.com': {
        host: 'fonts.google.com',
        colours: [{ hex: '#FFFFFF', role: 'Background' }, { hex: '#1A73E8', role: 'Accent' }, { hex: '#141414', role: 'Text' }, { hex: '#F1F3F4', role: 'Surface' }],
        faces: [{ family: 'Redaction', stack: 'Georgia, serif', weight: 400, size: '52px', role: 'Headings', licence: 'Google Fonts, free', url: 'https://fonts.google.com/specimen/Redaction' }],
        style: { name: 'Typographic Utility', tags: ['Light canvas', 'Specimen-led', 'Clean grid'], reason: 'Pure white gallery ground letting variable typeface specimens lead with quiet #F1F3F4 control surfaces.', prompt: 'Design a clean typographic specimen library on #FFFFFF, subtle #F1F3F4 pill controls, #1A73E8 active states, oversized serif & sans specimen cards.' },
        illustration: { detected: false, style: 'Type-Driven (No Illustrations)', medium: 'Typography', how: 'Uses large-scale letterforms and weight ramps as the primary visual artwork.', prompt: 'Typographic poster artwork featuring oversized Redaction serif glyphs in #141414 on #FFFFFF with #1A73E8 technical annotations.' },
        values: { radius: '12px', measure: '62ch', motion: 'Still' }
      },
      'godly.website': {
        host: 'godly.website',
        colours: [{ hex: '#F7F6F2', role: 'Background' }, { hex: '#111111', role: 'Text' }, { hex: '#6CA6F5', role: 'Accent' }, { hex: '#E6E4DD', role: 'Surface' }],
        faces: [{ family: 'Geist', stack: 'Geist, sans-serif', weight: 600, size: '40px', role: 'Headings', licence: 'Google Fonts, free', url: 'https://fonts.google.com/specimen/Geist' }],
        style: { name: 'Kinetic / Expressive', tags: ['Motion-led', '14px radius', 'Gallery'], reason: 'Motion-first gallery pairing clean rounded preview frames with ambient video loops.', prompt: 'Design a kinetic gallery interface with 14px rounded cards, clean sans headings, #6CA6F5 highlights, and smooth spring hover motion.' },
        illustration: { detected: true, style: '3D / Motion Captures', medium: 'Video / WebGL', how: 'Looping interactive homepage captures and WebGL motion thumbnails.', prompt: 'Sleek 3D glass & matte geometric sculpture in motion on soft neutral ground, #6CA6F5 rim light, ultra-clean studio render.' },
        values: { radius: '14px', measure: 'Fluid', motion: 'Video' }
      },
      'dribbble.com': {
        host: 'dribbble.com',
        colours: [{ hex: '#FFFFFF', role: 'Background' }, { hex: '#EA4C89', role: 'Accent' }, { hex: '#0D0C22', role: 'Text' }, { hex: '#F3F3F4', role: 'Surface' }],
        faces: [{ family: 'Geist', stack: 'Geist, sans-serif', weight: 600, size: '36px', role: 'Headings', licence: 'Google Fonts, free', url: 'https://fonts.google.com/specimen/Geist' }],
        style: { name: 'Visual Showcase Grid', tags: ['Light canvas', 'Vibrant accent', '4-col'], reason: 'Airy white gallery showcasing 4:3 visual shots anchored by #0D0C22 ink and #EA4C89 accents.', prompt: 'Design a bright visual portfolio grid on #FFFFFF with 12px rounded 4:3 shot frames, #0D0C22 typography, and #EA4C89 accent pills.' },
        illustration: { detected: true, style: 'Flat & Isometric Digital Art', medium: 'Vector / Illustration', how: 'Rich brand marks, UI shots, and stylized character/product illustrations.', prompt: 'Modern flat vector brand illustration with bold silhouette, #0D0C22 outlines, #EA4C89 and pastel accents on #FFFFFF.' },
        values: { radius: '12px', measure: '64ch', motion: 'CSS animation' }
      },
      'open.spotify.com': {
        host: 'open.spotify.com',
        colours: [{ hex: '#121212', role: 'Background' }, { hex: '#1DB954', role: 'Accent' }, { hex: '#FFFFFF', role: 'Ink' }, { hex: '#282828', role: 'Surface' }],
        faces: [{ family: 'Geist', stack: 'Geist, sans-serif', weight: 700, size: '44px', role: 'Display', licence: 'Web font', url: 'https://fonts.google.com/specimen/Geist' }],
        style: { name: 'Dark Obsidian Modern', tags: ['Dark ground', '8px radius', 'Media grid'], reason: 'Deep #121212 listening canvas layered with #282828 elevated shelves and vibrant #1DB954 play triggers.', prompt: 'Design a dark media streaming web app on #121212 ground, #181818 sidebar, bold white display headers, and #1DB954 circular play CTA.' },
        illustration: { detected: true, style: 'Editorial Cover Artwork & Duotone Grids', medium: 'Photography / Vector', how: 'Square album covers, gradient playlist tiles, and crisp 1.5px line transport icons.', prompt: 'Bold square duotone playlist cover illustration on #121212 dark background with #1DB954 lime highlights and minimal geometric typography.' },
        values: { radius: '8px', measure: 'Fluid', motion: 'CSS animation' }
      },
      'mail.google.com': {
        host: 'mail.google.com',
        colours: [{ hex: '#F6F8FC', role: 'Background' }, { hex: '#0B57D0', role: 'Accent' }, { hex: '#1F1F1F', role: 'Text' }, { hex: '#C2E7FF', role: 'Highlight' }],
        faces: [{ family: 'Geist', stack: 'Geist, sans-serif', weight: 500, size: '14px', role: 'Interface', licence: 'System', url: '' }],
        style: { name: 'Sleek Minimalist', tags: ['Material 3', '16px pills', 'Light canvas'], reason: 'Soft #F6F8FC inbox shell with pill navigation states (#C2E7FF) and high-legibility row density.', prompt: 'Design a light Material 3 productivity workspace on #F6F8FC canvas with white floating mail list container, #C2E7FF active pill, and #0B57D0 accents.' },
        illustration: { detected: true, style: 'Google Four-Tone Monoline & Flat Vector', medium: 'SVG Vector', how: 'Restrained Material Symbols outline icons paired with the 4-color brand mark.', prompt: 'Clean Material 3 flat vector spot illustration on #F6F8FC using soft #C2E7FF, #EA4335, #FBBC04, and #34A853 geometric accents.' },
        values: { radius: '16px', measure: 'Fluid', motion: 'CSS animation' }
      },
      'google.com': {
        host: 'google.com',
        colours: [{ hex: '#FFFFFF', role: 'Background' }, { hex: '#1A73E8', role: 'Accent' }, { hex: '#202124', role: 'Text' }, { hex: '#F1F3F4', role: 'Surface' }],
        faces: [{ family: 'Geist', stack: 'Geist, sans-serif', weight: 500, size: '16px', role: 'Search', licence: 'System', url: '' }],
        style: { name: 'Editorial Minimalism', tags: ['Light canvas', '24px pill', 'Single focus'], reason: 'Centered focal search well surrounded by generous #FFFFFF negative space and 4-color accents.', prompt: 'Design an ultra-minimal search landing page on pure #FFFFFF with a centered 24px pill input, subtle 1px #DFE1E5 hairline, and 4-color brand mark.' },
        illustration: { detected: true, style: 'Flat Four-Color Brand Vector', medium: 'SVG Vector', how: 'Iconic geometric mark with #4285F4, #EA4335, #FBBC05, and #34A853 primaries.', prompt: 'Minimalist playful geometric vector doodle on pure #FFFFFF canvas using clean primary colors #4285F4, #EA4335, #FBBC05, #34A853.' },
        values: { radius: '24px', measure: '58ch', motion: 'Still' }
      }
    };
    return byHost[host] || {
      host,
      colours: [{ hex: '#F7F6F2', role: 'Background' }, { hex: '#141414', role: 'Text' }, { hex: '#9EB8D9', role: 'Accent' }, { hex: '#E5E3DC', role: 'Surface' }],
      faces: [{ family: 'Geist', stack: 'Geist, sans-serif', weight: 600, size: '40px', role: 'Display', licence: 'Google Fonts, free', url: 'https://fonts.google.com/specimen/Geist' }],
      style: { name: 'Sleek Minimalist', tags: ['Light canvas', '12px radius', 'Sans-led'], reason: 'Clean light canvas with balanced spacing and restrained accent tokens.', prompt: 'Design a sleek minimalist UI on #F7F6F2 ground with #141414 ink, #9EB8D9 accent, 12px radius, and clean grotesk type.' },
      illustration: { detected: false, style: 'Flat Geometric Vector', medium: 'SVG Vector', how: 'Subtle geometric marks aligned to the surface grid.', prompt: 'Minimal flat geometric vector mark on #F7F6F2 ground using #141414 and #9EB8D9.' },
      values: { radius: '12px', measure: '64ch', motion: 'Still' }
    };
  }
  function syncTrafficLights() {
    let tl = document.getElementById('preview-traffic-lights');
    if (!tl) {
      tl = document.createElement('div');
      tl.id = 'preview-traffic-lights';
      tl.innerHTML = '<i style="background:#FF5F57"></i><i style="background:#FEBC2E"></i><i style="background:#28C840"></i>';
      Object.assign(tl.style, {
        position: 'fixed', left: '14px', top: '13px', zIndex: '9999',
        display: 'flex', gap: '8px', alignItems: 'center', pointerEvents: 'none'
      });
      tl.querySelectorAll('i').forEach(dot => Object.assign(dot.style, {
        width: '12px', height: '12px', borderRadius: '50%', display: 'block',
        boxShadow: 'inset 0 0 0 .5px rgba(0,0,0,.25)'
      }));
      document.body.appendChild(tl);
    }
  }

  let hideLightsTimer = null;
  function scheduleHideLights() {
    clearTimeout(hideLightsTimer);
    hideLightsTimer = setTimeout(() => {
      if (state.rt.revealLights) {
        state.rt.revealLights = false;
        push();
      }
    }, 240);
  }
  function cancelHideLights() { clearTimeout(hideLightsTimer); }

  let hideSideTimer = null;
  function scheduleHideSide() {
    clearTimeout(hideSideTimer);
    hideSideTimer = setTimeout(() => {
      if (state.ui.sidebar === 'hidden' && state.rt.revealSide && !state.rt.overlay) {
        state.rt.revealSide = false;
        push();
      }
    }, 220);
  }
  function cancelHideSide() { clearTimeout(hideSideTimer); }

  function syncSideSensor() {
    let sensor = document.getElementById('preview-side-sensor');
    if (!sensor) {
      sensor = document.createElement('div');
      sensor.id = 'preview-side-sensor';
      Object.assign(sensor.style, {
        position: 'fixed', left: '0', top: '0', bottom: '0', width: '14px',
        zIndex: '9998', background: 'transparent'
      });
      sensor.addEventListener('mouseenter', () => {
        if (state.ui.sidebar === 'hidden' && !state.rt.revealSide) {
          cancelHideSide();
          state.rt.revealSide = true;
          push();
        }
      });
      document.body.appendChild(sensor);
    }
    sensor.style.display = (state.ui.sidebar === 'hidden' && !state.rt.revealSide) ? 'block' : 'none';
  }

  function activeSplit() {
    const d = spData();
    if (!Array.isArray(d.split) || d.split.length !== 2) return null;
    const all = allItems(d);
    if (!all.find(x => x.id === d.split[0]) || !all.find(x => x.id === d.split[1]) || d.split[0] === d.split[1]) return null;
    return d.split;
  }

  function mountPaneIframe(containerEl, existingEl, id, paneItem, paneIndex) {
    if (!containerEl) return existingEl;
    let el = existingEl;
    if (!el) {
      el = document.createElement('iframe');
      el.id = id;
      Object.assign(el.style, {
        width: '100%', height: '100%', border: '0', display: 'block',
        borderRadius: 'inherit', background: 'transparent',
        position: 'relative', zIndex: '2'
      });
      el.addEventListener('mouseenter', () => {
        if (state.rt.revealLights) scheduleHideLights();
        if (state.ui.sidebar === 'hidden' && state.rt.revealSide && !state.rt.overlay) scheduleHideSide();
      });
      el.addEventListener('load', () => {
        try {
          el.contentWindow.addEventListener('pointerdown', () => {
            const sp = activeSplit();
            if (sp && sp[paneIndex] && spData().activeId !== sp[paneIndex]) {
              spData().activeId = sp[paneIndex];
              push();
            }
          });
        } catch (e) {}
      });
      containerEl.appendChild(el);
    }
    const targetSrc = pageUrlFor(paneItem);
    if (!el.dataset.src || el.dataset.src !== targetSrc) {
      el.dataset.src = targetSrc;
      el.src = targetSrc;
    }
    containerEl.style.overflow = 'hidden';
    containerEl.style.pointerEvents = (state.rt.overlay || state.rt.splitDragging) ? 'none' : 'auto';
    return el;
  }

  function ensureFrameIframe(snap) {
    const d = spData();
    const all = allItems(d);
    const sp = activeSplit();
    const leftItem = sp ? all.find(x => x.id === sp[0]) : currentItem();
    const rightItem = sp ? all.find(x => x.id === sp[1]) : null;
    iframe = mountPaneIframe(document.getElementById('frame'), iframe, 'preview-iframe', leftItem, 0);
    if (rightItem) {
      iframe2 = mountPaneIframe(document.getElementById('frame2'), iframe2, 'preview-iframe-2', rightItem, 1);
    }
  }

  const themeCache = new Map();
  async function computeTheme() {
    const sp = currentSpace();
    const key = [sp.id, sp.color, sp.tint, state.ui.theme].join(':');
    if (themeCache.has(key)) return themeCache.get(key);
    const res = await fetch('/api/theme?space=' + encodeURIComponent(JSON.stringify(sp)) + '&mode=' + encodeURIComponent(state.ui.theme));
    const t = await res.json();
    themeCache.set(key, t);
    return t;
  }

  async function buildSnapshot() {
    const W = window.innerWidth, H = window.innerHeight;
    const ui = state.ui;
    const sideW = ui.sidebar === 'full' ? 252 : ui.sidebar === 'icons' ? 60 : (state.rt.revealSide && ui.toolbar !== false ? 252 : 0);
    const barH = state.ui.toolbar === false ? 0 : 40;
    const panelW = ui.panel ? 340 : 0;
    const GAP = 10;
    const sp = activeSplit();
    const d = spData();
    const x = sideW ? sideW + 2 : GAP;
    const y = barH || GAP;
    const effectivePanel = sp && (W - x - GAP - panelW) < 240 ? 0 : panelW;
    const totalW = Math.max(120, W - x - GAP - effectivePanel);
    const height = Math.max(100, H - y - GAP);
    let frame;
    if (!sp) {
      const left = { x, y, width: totalW, height, r: 12 };
      frame = { ...left, left, right: null, divider: null, sideW, barH, panelW: effectivePanel, W, H };
    } else {
      const ratio = Math.max(0.2, Math.min(0.8, Number(d.splitRatio) || 0.5));
      const avail = Math.max(80, totalW - 6);
      const minPane = Math.min(200, Math.floor(avail / 2));
      const leftW = Math.max(minPane, Math.min(avail - minPane, Math.round(avail * ratio)));
      const rightW = Math.max(40, avail - leftW);
      const left = { x, y, width: leftW, height, r: 12 };
      const divider = { x: x + leftW, y, width: 6, height };
      const right = { x: x + leftW + 6, y, width: rightW, height, r: 12 };
      frame = { ...left, left, divider, right, sideW, barH, panelW: effectivePanel, W, H };
    }

    const cur = currentItem();
    const markOn = (list) => list.map(it => ({ ...it, on: cur && it.id === cur.id }));
    const theme = await computeTheme();
    syncTrafficLights();
    syncSideSensor();

    return {
      active: state.active,
      spaces: state.spaces,
      icons: SPACE_ICONS,
      colours: Object.keys(SPACE_COLOURS),
      pins: markOn(d.pins),
      folders: d.folders.map(f => ({ ...f, items: markOn(f.items) })),
      today: markOn(d.today),
      split: sp,
      splitRatio: d.splitRatio || 0.5,
      ui: { ...ui },
      rt: { ...state.rt },
      full: false,
      saves: (window.__PREVIEW_DATA__ && window.__PREVIEW_DATA__.saves ? window.__PREVIEW_DATA__.saves.length : 4),
      frame,
      theme: Object.assign({}, theme, { textSize: ui.textSize || 'sleek' }),
      page: cur ? {
        id: cur.id,
        url: cur.url,
        title: cur.title,
        secure: true,
        back: false,
        fwd: false,
        loading: false,
        zoom: 100,
        look: lookFor(cur),
        savedLook: !!(window.__PREVIEW_DATA__ && window.__PREVIEW_DATA__.saves && window.__PREVIEW_DATA__.saves.some(x => x.kind === 'look' && x.url === cur.url))
      } : null
    };
  }

  async function push() {
    const snap = await buildSnapshot();
    window.__PREVIEW_STATE__ = snap;
    stateListeners.forEach(fn => fn(snap));
    ensureFrameIframe(snap);
    [iframe, iframe2].forEach(fr => {
      if (fr && fr.contentWindow) fr.contentWindow.postMessage({ type: 'aura-preview-theme', theme: snap.theme }, '*');
    });
  }

  function activeIframeText() {
    const sp = activeSplit();
    const target = (sp && sp[1] === spData().activeId && iframe2) ? iframe2 : iframe;
    try { return (target && target.contentDocument && target.contentDocument.body && target.contentDocument.body.innerText || '').slice(0, 12000); } catch (e) { return ''; }
  }

  async function runPreviewAi(payload, opts = {}) {
    state.ui.panel = true;
    state.ui.panelMode = 'aura';
    const prev = (state.rt.aura && Array.isArray(state.rt.aura.messages)) ? [...state.rt.aura.messages] : [];
    const msgs = prev;
    if (opts && opts.retry && msgs.length) {
      if (msgs[msgs.length - 1].role === 'assistant') msgs.pop();
    } else {
      const userText = payload.kind === 'selection'
        ? (payload.title || 'Selection') + ': "' + String(payload.text || '').slice(0, 120) + '"'
        : (String(payload.question || '').trim() || 'Summarize this page');
      msgs.push({ id: 'u_' + Date.now(), role: 'user', text: userText, question: payload.question || '', ts: Date.now() });
    }
    state.rt.aura = { loading: true, mode: payload.mode || 'summary', title: payload.title || 'Aura Farming', text: payload.text || '', model: 'gemini-2.5-flash', messages: msgs, result: '', error: '' };
    await push();
    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'AI error');
      const nextMsgs = [...msgs, { id: 'a_' + Date.now(), role: 'assistant', text: data.result, model: 'gemini-2.5-flash', ts: Date.now() }];
      state.rt.aura = { ...state.rt.aura, loading: false, messages: nextMsgs, result: data.result, error: '' };
    } catch (e) {
      const nextMsgs = [...msgs, { id: 'a_' + Date.now(), role: 'assistant', text: '', error: e.message, model: 'gemini-2.5-flash', ts: Date.now() }];
      state.rt.aura = { ...state.rt.aura, loading: false, messages: nextMsgs, error: e.message };
    }
    await push();
  }

  window.aura = {
    act: async (type, arg = {}) => {
      const d = spData();
      if (type === 'activate') {
        const sp = activeSplit();
        if (sp && !sp.includes(arg.id)) {
          const idx = sp[1] === d.activeId ? 1 : 0;
          sp[idx] = arg.id;
        }
        d.activeId = arg.id;
      }
      else if (type === 'splitToggle') {
        if (activeSplit()) { d.split = null; }
        else {
          const cur = currentItem();
          const all = allItems(d);
          const other = all.find(x => x.id !== (cur && cur.id)) || { id: 't' + Date.now(), url: 'https://awwwards.com', title: 'Awwwards', live: true };
          if (!all.includes(other)) d.today.push(other);
          if (cur && other) { d.split = [cur.id, other.id]; d.activeId = cur.id; }
        }
      }
      else if (type === 'splitRatio') { d.splitRatio = Math.max(0.2, Math.min(0.8, Number(arg.ratio) || 0.5)); }
      else if (type === 'splitDrag') {
        state.rt.splitDragging = !!arg.on;
        if (window.__auraSplitDragMove) {
          window.removeEventListener('mousemove', window.__auraSplitDragMove);
          window.__auraSplitDragMove = null;
        }
        if (arg.on) {
          window.__auraSplitDragMove = async (e) => {
            const f1 = document.getElementById('frame');
            const f2 = document.getElementById('frame2');
            if (!f1 || !f2) return;
            const r1 = f1.getBoundingClientRect(), r2 = f2.getBoundingClientRect();
            const total = r1.width + 6 + r2.width;
            spData().splitRatio = Math.max(0.2, Math.min(0.8, (e.clientX - r1.left) / Math.max(100, total)));
            await push();
          };
          window.addEventListener('mousemove', window.__auraSplitDragMove);
        }
        await push();
      }
      else if (type === 'clearPicked') {
        if (window.__auraPickCleanup) window.__auraPickCleanup();
        state.rt.picking = false;
        state.rt.pickedCode = null;
        clearFlash();
      }
      else if (type === 'pickElement') {
        const doc = iframe && iframe.contentDocument;
        const win2 = iframe && iframe.contentWindow;
        if (!doc || !win2) return;
        if (window.__auraPickCleanup) window.__auraPickCleanup();
        state.rt.picking = true;
        setFlash({ icon: 'area', title: 'Point and click any section to inspect', text: 'Esc to cancel', saved: false }, 0);
        await push();
        const box = doc.createElement('div');
        box.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;border:2px solid #9EB8D9;border-radius:4px;background:rgba(158,184,217,.1);transition:all .05s';
        const tip = doc.createElement('div');
        tip.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;background:#161616;color:#F2F2F2;font:500 11.5px ui-monospace,monospace;padding:6px 10px;border-radius:8px;border:1px solid #2A2A2A;white-space:nowrap;display:flex;align-items:center;gap:8px;box-shadow:0 10px 28px rgba(0,0,0,.45)';
        doc.documentElement.append(box, tip);
        let cur = null;
        const toHex = (c) => {
          const m = c && c.match(/rgba?\\(([^)]+)\\)/);
          if (!m) return null;
          const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
          if (p.length > 3 && p[3] < 0.15) return null;
          return '#' + p.slice(0, 3).map(v => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
        };
        const labelOf = (el) => {
          let s = el.tagName.toLowerCase();
          if (el.id) s += '#' + el.id;
          if (typeof el.className === 'string' && el.className.trim()) s += '.' + el.className.trim().split(/\\s+/).slice(0, 2).join('.');
          return s;
        };
        const swatch = (hex, lbl) => '<span style="display:inline-flex;align-items:center;gap:4px"><i style="width:9px;height:9px;border-radius:50%;background:' + hex + ';border:1px solid rgba(255,255,255,.25);display:inline-block"></i>' + (lbl ? lbl + ' ' : '') + hex + '</span>';
        const move = (e) => {
          const el = doc.elementFromPoint(e.clientX, e.clientY);
          if (!el || el === box || el === tip || tip.contains(el)) return;
          cur = el;
          const r = el.getBoundingClientRect();
          const cs = win2.getComputedStyle(el);
          const fam = (cs.fontFamily || '').split(',')[0].replace(/["']/g, '').trim();
          const sz = Math.round(parseFloat(cs.fontSize)) + 'px';
          const fg = toHex(cs.color);
          const bg = toHex(cs.backgroundColor);
          Object.assign(box.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
          tip.innerHTML = '<span style="color:#9EB8D9">' + labelOf(el) + '</span><span>' + fam + ' ' + cs.fontWeight + ' ' + sz + '</span>' + (fg ? swatch(fg, '') : '') + (bg ? swatch(bg, 'bg') : '');
          const tipW = tip.offsetWidth || 360;
          tip.style.left = Math.min(Math.max(8, r.left), Math.max(8, win2.innerWidth - tipW - 8)) + 'px';
          tip.style.top = (r.top > 40 ? r.top - 34 : r.bottom + 8) + 'px';
        };
        const cleanup = () => {
          doc.removeEventListener('mousemove', move, true);
          doc.removeEventListener('click', click, true);
          doc.removeEventListener('keydown', key, true);
          box.remove(); tip.remove();
          state.rt.picking = false;
          window.__auraPickCleanup = null;
          clearFlash();
        };
        window.__auraPickCleanup = cleanup;
        const click = (e) => {
          e.preventDefault(); e.stopPropagation();
          const el = cur || e.target;
          cleanup();
          if (el) {
            const r = el.getBoundingClientRect();
            const cs = win2.getComputedStyle(el);
            const toHex = (c) => {
              const m = c && c.match(/rgba?\\(([^)]+)\\)/);
              if (!m) return null;
              const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
              if (p.length > 3 && p[3] < 0.15) return null;
              return '#' + p.slice(0, 3).map(v => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
            };
            const areaColors = [], seenC = new Set(), areaFonts = [], seenF = new Set();
            const addC = (hex, role) => { if (hex && !seenC.has(hex)) { seenC.add(hex); areaColors.push({ hex, role }); } };
            [el, ...el.querySelectorAll('*')].slice(0, 60).forEach(nd => {
              const ncs = win2.getComputedStyle(nd);
              addC(toHex(ncs.backgroundColor), nd === el ? 'Area background' : 'Surface');
              addC(toHex(ncs.color), 'Text');
              if (parseFloat(ncs.borderTopWidth) > 0) addC(toHex(ncs.borderTopColor), 'Border');
              const fam = (ncs.fontFamily || '').split(',')[0].replace(/["']/g, '').trim();
              const fk = fam + '|' + ncs.fontWeight + '|' + Math.round(parseFloat(ncs.fontSize));
              if (fam && !seenF.has(fk) && areaFonts.length < 4) {
                seenF.add(fk);
                areaFonts.push({ family: fam, stack: ncs.fontFamily, weight: ncs.fontWeight, size: Math.round(parseFloat(ncs.fontSize)) + 'px', role: nd === el ? 'Element' : 'Text', licence: 'Pointed area' });
              }
            });
            state.rt.pickedCode = {
              selector: labelOf(el),
              tag: el.tagName.toLowerCase(),
              width: Math.round(r.width),
              height: Math.round(r.height),
              html: (el.outerHTML || '').replace(/\\s+/g, ' ').slice(0, 1200),
              areaColors: areaColors.slice(0, 6),
              areaFonts,
              styles: {
                display: cs.display,
                fontFamily: cs.fontFamily.split(',')[0].replace(/["']/g, ''),
                fontSize: cs.fontSize,
                color: cs.color,
                background: cs.backgroundColor,
                padding: cs.padding,
                borderRadius: cs.borderRadius
              }
            };
            state.ui.panel = true;
            state.ui.panelMode = 'look';
          }
          push();
        };
        const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); cleanup(); push(); } };
        doc.addEventListener('mousemove', move, true);
        doc.addEventListener('click', click, true);
        doc.addEventListener('keydown', key, true);
        return;
      }
      else if (type === 'auraFarm') {
        const cur = currentItem();
        return runPreviewAi({ kind: 'page', mode: arg.question ? 'qa' : 'summary', title: (cur && cur.title) || 'Page summary', url: (cur && cur.url) || '', pageText: activeIframeText(), question: arg.question || '' });
      }
      else if (type === 'auraClear') {
        const cur = currentItem();
        state.rt.aura = { loading: false, mode: 'qa', title: (cur && cur.title) || 'Aura Farming', messages: [], error: '' };
        return push();
      }
      else if (type === 'auraRetry') {
        const cur = currentItem();
        const msgs = (state.rt.aura && state.rt.aura.messages) || [];
        const lastUser = [...msgs].reverse().find(m => m.role === 'user');
        const q = lastUser ? (lastUser.question || '') : '';
        return runPreviewAi({ kind: 'page', mode: q ? 'qa' : 'summary', title: (cur && cur.title) || 'Page summary', url: (cur && cur.url) || '', pageText: activeIframeText(), question: q }, { retry: true });
      }
      else if (type === 'auraSelection') {
        const label = { explain: 'Explain', summarize: 'Summarize', translate: 'Translate' }[arg.action] || 'Explain';
        return runPreviewAi({ kind: 'selection', action: arg.action, mode: arg.action, title: label + ' selection', text: arg.text || '' });
      }
      else if (type === 'newTab') {
        const id = 't' + Date.now();
        d.today.push({ id, url: arg.url || 'aura://newtab/', title: 'Daily', live: true });
        d.activeId = id;
      }
      else if (type === 'close') {
        d.today = d.today.filter(x => x.id !== arg.id);
        if (d.activeId === arg.id) d.activeId = (d.today[0] || d.pins[0] || {}).id || null;
      }
      else if (type === 'space') { state.active = arg.id; }
      else if (type === 'spaceCreate') {
        const id = 'sp' + Date.now();
        state.spaces.push({ id, name: arg.name || 'Space', icon: arg.icon || 'star', color: arg.color || 'green', tint: arg.tint ?? 24 });
        state.sp[id] = { pins: [], folders: [], today: [{ id: 't_' + id, url: 'aura://newtab/', title: 'Daily', live: true }], activeId: 't_' + id };
        state.active = id;
      }
      else if (type === 'spaceUpdate') {
        const sp = state.spaces.find(s => s.id === arg.id);
        if (sp) Object.assign(sp, arg);
      }
      else if (type === 'folderUpdate') {
        const f = d.folders.find(x => x.id === arg.id);
        if (f) Object.assign(f, arg);
      }
      else if (type === 'ui') {
        Object.assign(state.ui, arg);
        if (state.ui.toolbar === false && state.ui.sidebar === 'icons') state.ui.sidebar = 'full';
        if (state.ui.sidebar !== 'hidden') state.rt.revealSide = false;
        if (arg.panel === false) {
          if (window.__auraPickCleanup) window.__auraPickCleanup();
          state.rt.picking = false;
          clearFlash();
        } else if (arg.panel && state.ui.panelMode !== 'aura') {
          setTimeout(() => window.aura.act('pickElement', { mode: state.ui.panelMode || 'look' }), 60);
        }
      }
      else if (type === 'overlay') { state.rt.overlay = !!arg.on; }
      else if (type === 'internal') {
        const url = 'aura://' + arg.page + '/';
        const existing = allItems(d).find(x => x.url === url);
        if (existing) d.activeId = existing.id;
        else {
          const id = 't' + Date.now();
          d.today.push({ id, url, title: arg.page[0].toUpperCase() + arg.page.slice(1), live: true });
          d.activeId = id;
        }
      }
      else if (type === 'save') {
        const kind = arg.kind || 'look';
        const cur = currentItem();
        const url = (cur && cur.url) || 'https://awwwards.com';
        let host = 'aura.design';
        try { const u = new URL(url); host = u.protocol === 'aura:' ? 'daily.aura' : u.hostname.replace(/^www\\./, ''); } catch (_) {}
        const lk = lookFor(cur) || SAMPLE_LOOK;
        const id = 's' + Date.now();
        const titleBase = (cur && cur.title) || host;
        const svgArtwork = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="180" height="120" viewBox="0 0 180 120" fill="none"><rect width="180" height="120" rx="12" fill="#121212"/><circle cx="64" cy="58" r="28" stroke="#9EB8D9" stroke-width="2"/><path d="M90 88L124 32L152 88H90Z" fill="#F57327" fill-opacity="0.88"/><circle cx="124" cy="48" r="6" fill="#F7F6F2"/></svg>');
        const face0 = (lk.faces && lk.faces[0]) || { family: 'Geist', stack: 'Geist, sans-serif', weight: 600 };
        const rec = {
          id, kind, url, host, created: Date.now(), hasShot: false, spaceId: state.active, spaceName: currentSpace().name,
          title: kind === 'illustration' ? (lk.illustration.style + ' — ' + titleBase) : kind === 'type' ? face0.family : kind === 'colour' ? ((lk.colours[2] && lk.colours[2].hex) || '#F57327') : kind === 'image' ? ('Image — ' + titleBase) : titleBase,
          colour: kind === 'colour' ? ((lk.colours[2] && lk.colours[2].hex) || '#F57327') : ((lk.colours[1] && lk.colours[1].hex) || '#9EB8D9'),
          look: lk,
          website: kind === 'website' ? { category: 'Design Showcase', styleName: lk.style && lk.style.name, aiSummary: lk.style && lk.style.reason } : undefined,
          illustration: kind === 'illustration' ? Object.assign({}, lk.illustration, { svgDataUri: svgArtwork }) : undefined,
          image: kind === 'image' ? { src: svgArtwork, alt: titleBase, width: 1200, height: 800 } : undefined,
          previewSvg: (kind === 'website' || kind === 'page' || kind === 'area' || kind === 'image') ? svgArtwork : undefined,
          type: kind === 'type' ? face0 : undefined,
          aiTags: kind === 'illustration' ? [lk.illustration.style, lk.illustration.medium] : kind === 'image' ? ['Editorial', 'Visual'] : undefined,
          tags: [kind, host.split('.')[0], face0.family.toLowerCase(), ...(lk.style ? lk.style.name.toLowerCase().split(/\\s+/) : [])]
        };
        if (window.__PREVIEW_DATA__ && window.__PREVIEW_DATA__.saves) window.__PREVIEW_DATA__.saves.unshift(rec);
        const what = { website: 'Website saved', illustration: 'Illustration saved', image: 'Image saved', look: 'This look saved', page: 'Page saved', type: 'Typeface saved', colour: 'Color saved', area: 'Area saved' }[kind] || 'Saved';
        setFlash({ icon: 'check', saved: true, title: what, text: host + ' · saved to Library', actions: [['Open Library', 'open:aura://library/'], ['Undo', 'undo-save:' + id]] }, 4500);
      }
      else if (type === 'copy') {
        try { navigator.clipboard && navigator.clipboard.writeText(String(arg.text || '')).catch(() => {}); } catch (_) {}
        return true;
      }
      else if (type === 'copyCss') {
        const lk = lookFor(currentItem()) || SAMPLE_LOOK;
        const lines = [':root {'];
        (lk.colours || []).forEach((c, i) => lines.push('  --' + c.role.toLowerCase().replace(/[^a-z]+/g, '-') + '-' + (i + 1) + ': ' + c.hex + ';'));
        lines.push('}');
        try { navigator.clipboard && navigator.clipboard.writeText(lines.join('\\n')).catch(() => {}); } catch (_) {}
        setFlash({ icon: 'check', title: 'Copied as CSS', text: (lk.colours || []).length + ' colours, ' + (lk.faces || []).length + ' faces', saved: true }, 3200);
      }
      else if (type === 'reload') {
        const activeFr = iframe && iframe.contentWindow;
        try { if (activeFr) activeFr.location.reload(); } catch (_) {}
      }
      else if (type === 'back') {
        try { if (iframe && iframe.contentWindow) iframe.contentWindow.history.back(); } catch (_) {}
      }
      else if (type === 'forward') {
        try { if (iframe && iframe.contentWindow) iframe.contentWindow.history.forward(); } catch (_) {}
      }
      else if (type === 'unflash') { clearFlash(); }
      else if (type === 'run') {
        const a = String(arg.action || '');
        clearFlash();
        if (a.startsWith('open:aura://')) {
          const p = a.replace('open:aura://', '').replace(/\\/$/, '');
          return window.aura.act('internal', { page: p });
        }
        if (a.startsWith('save:')) return window.aura.act('save', { kind: a.slice(5) });
        if (a.startsWith('ui:')) { const [, k, v] = a.split(':'); state.ui[k] = v; if (state.ui.sidebar !== 'hidden') state.rt.revealSide = false; }
        if (a.startsWith('undo-save:')) {
          const sid = a.slice(10);
          if (window.__PREVIEW_DATA__ && window.__PREVIEW_DATA__.saves) window.__PREVIEW_DATA__.saves = window.__PREVIEW_DATA__.saves.filter(x => x.id !== sid);
          clearFlash();
        }
        if (a === 'cmd:saveMenu') { cmdListeners.forEach(fn => fn('saveMenu')); return; }
        if (a === 'cmd:newtab') return window.aura.act('newTab', {});
        if (a === 'cmd:split') return window.aura.act('splitToggle', {});
        if (a === 'cmd:aura') return window.aura.act('auraFarm', {});
        if (a === 'cmd:newfolder') { d.folders.push({ id: 'f' + Date.now(), name: 'New folder', open: true, items: [] }); }
      }
      else if (type === 'commands') {
        const q = (arg.q || '').toLowerCase();
        const tabs = allItems(d).map(it => ({ kind: 'tab', id: it.id, title: it.title, sub: it.url, group: 'Open tabs' }));
        const cmds = [
          { kind: 'cmd', action: 'cmd:saveMenu', title: 'Save to Library…', sub: 'Illustration, look, typeface, colour or area', key: '⌘S', group: 'Commands' },
          { kind: 'cmd', action: 'save:illustration', title: 'Save an illustration', sub: 'Pick SVG, artwork or 3D visual + prompt', key: '⌥⌘G', group: 'Commands' },
          { kind: 'cmd', action: 'cmd:split', title: 'Toggle Split View', sub: 'Open two tabs side by side', key: '⌘⇧\\\\', group: 'Commands' },
          { kind: 'cmd', action: 'cmd:aura', title: 'Aura Farming AI', sub: 'Design lessons, summaries & prompts', key: '⌘J', group: 'Commands' },
          { kind: 'cmd', action: 'open:aura://library/', title: 'Open Library', sub: 'Saved illustrations, looks, colours & type', key: '⌘⇧O', group: 'Commands' },
          { kind: 'cmd', action: 'open:aura://settings/', title: 'Open Settings', sub: 'Spaces, history, extensions and appearance', key: '⌘,', group: 'Commands' },
          { kind: 'cmd', action: 'open:aura://newtab/', title: 'Open Daily', sub: 'Design picks', key: '⌘T', group: 'Commands' }
        ];
        const all = [...tabs, ...cmds];
        return q ? all.filter(x => (x.title + ' ' + x.sub).toLowerCase().includes(q)) : all;
      }
      else if (type === 'navigate') {
        const raw = String(arg.url || '').trim();
        if (!raw) return;
        const url = /^(https?|aura):/i.test(raw) ? raw : (!/\\s/.test(raw) && /\\./.test(raw) ? 'https://' + raw : 'https://www.google.com/search?q=' + encodeURIComponent(raw));
        let title = arg.title || '';
        if (!title) { try { title = new URL(url).hostname.replace(/^www\\./, ''); } catch (e) { title = raw; } }
        const cur = currentItem();
        if (arg.newTab || !cur) {
          const existing = allItems(d).find(x => x.url === url);
          if (existing) { d.activeId = existing.id; }
          else {
            const id = 't' + Date.now();
            d.today.push({ id, url, title, live: true });
            d.activeId = id;
          }
        } else {
          cur.url = url;
          cur.title = title;
        }
      }
      await push();
    },
    onState: (fn) => {
      stateListeners.push(fn);
      push();
    },
    onCmd: (fn) => { cmdListeners.push(fn); }
  };

  window.addEventListener('resize', () => push());
  window.addEventListener('mousemove', (e) => {
    if (e.clientY <= 14) {
      cancelHideLights();
      if (!state.rt.revealLights) {
        state.rt.revealLights = true;
        push();
      }
    } else if (state.rt.revealLights) {
      if (e.clientY <= 42 && e.clientX <= 260) cancelHideLights();
      else scheduleHideLights();
    }
    if (state.ui.sidebar !== 'hidden') return;
    if (e.clientX <= 12 && !state.rt.revealSide) {
      cancelHideSide();
      state.rt.revealSide = true;
      push();
    } else if (state.rt.revealSide) {
      if (e.clientX <= 292) cancelHideSide();
      else if (!state.rt.overlay) scheduleHideSide();
    }
  });
  window.addEventListener('mouseleave', () => {
    if (state.rt.revealLights) scheduleHideLights();
    if (state.ui.sidebar === 'hidden' && state.rt.revealSide && !state.rt.overlay) scheduleHideSide();
  });
  const INITIAL_SVG = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200" viewBox="0 0 320 200" fill="none"><rect width="320" height="200" rx="12" fill="#121212"/><circle cx="112" cy="96" r="44" stroke="#9EB8D9" stroke-width="2.5"/><path d="M152 146L212 46L264 146H152Z" fill="#F57327" fill-opacity="0.9"/><circle cx="212" cy="76" r="8" fill="#F7F6F2"/></svg>');
  const WEBSITE_SHOT = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="480" height="300" viewBox="0 0 480 300" fill="none"><rect width="480" height="300" fill="#0B0B0B"/><rect x="24" y="22" width="120" height="10" rx="5" fill="#262626"/><rect x="380" y="20" width="76" height="16" rx="8" fill="#F57327"/><text x="24" y="92" fill="#F2F2F2" font-family="sans-serif" font-weight="700" font-size="30">HUXLEY SAGA</text><text x="24" y="118" fill="#9A9A9A" font-family="sans-serif" font-size="13">Editorial showcase & interactive product world</text><rect x="24" y="144" width="206" height="126" rx="10" fill="#161616" stroke="#262626"/><rect x="244" y="144" width="212" height="126" rx="10" fill="#161616" stroke="#262626"/><circle cx="127" cy="207" r="32" stroke="#9EB8D9" stroke-width="2"/><path d="M316 238L350 176L386 238H316Z" fill="#F57327"/></svg>');
  const PAGE_SHOT = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="540" height="360" viewBox="0 0 540 360" fill="none"><rect width="540" height="360" fill="#F7F6F2"/><rect x="32" y="28" width="476" height="44" rx="8" fill="#EBE9E2"/><text x="48" y="55" fill="#141414" font-family="sans-serif" font-weight="600" font-size="14">godly.website — Curated Web Inspiration</text><rect x="32" y="92" width="150" height="110" rx="10" fill="#141414"/><rect x="195" y="92" width="150" height="110" rx="10" fill="#2563EB"/><rect x="358" y="92" width="150" height="110" rx="10" fill="#DFDCD2"/><rect x="32" y="218" width="476" height="112" rx="10" fill="#FFFFFF" stroke="#E2DFD7"/></svg>');
  const AREA_SHOT = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="240" viewBox="0 0 400 240" fill="none"><rect width="400" height="240" fill="#141416"/><rect x="20" y="20" width="360" height="200" rx="14" fill="#1C1C20" stroke="#2D2D34"/><rect x="40" y="42" width="180" height="14" rx="4" fill="#F2F2F2"/><rect x="40" y="68" width="260" height="10" rx="4" fill="#71717A"/><rect x="40" y="102" width="140" height="90" rx="8" fill="#27272A"/><rect x="196" y="102" width="164" height="90" rx="8" fill="#F57327" fill-opacity="0.22" stroke="#F57327"/></svg>');
  const PHOTO_SVG = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="260" viewBox="0 0 400 260" fill="none"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1D3557"/><stop offset="100%" stop-color="#F57327"/></linearGradient></defs><rect width="400" height="260" fill="url(#g)"/><circle cx="290" cy="76" r="34" fill="#F7F6F2" fill-opacity="0.85"/><path d="M0 210L120 120L220 190L310 110L400 185V260H0Z" fill="#0B0B0B" fill-opacity="0.72"/></svg>');
  window.__PREVIEW_DATA__ = {
    settings: { search: 'google', keepHistory: true },
    history: [
      { url: 'https://awwwards.com', title: 'Awwwards — Website Awards', ts: Date.now() - 420000 },
      { url: 'https://fonts.google.com', title: 'Google Fonts — Variable Specimens', ts: Date.now() - 1200000 },
      { url: 'https://godly.website', title: 'Godly — Web Design Inspiration', ts: Date.now() - 2800000 },
      { url: 'https://huxleysaga.com', title: 'Huxley Saga — Studio Freight', ts: Date.now() - 5400000 },
      { url: 'https://dribbble.com', title: 'Dribbble — Popular Shots', ts: Date.now() - 9600000 }
    ],
    saves: [
      {
        id: 'sw_pavel', kind: 'website', spaceId: 'work', title: 'Pavel Laptev — Digital Designer', host: 'pavellaptev.me', url: 'https://pavellaptev.me', created: Date.now() - 120000, hasShot: false,
        previewSvg: 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500"><rect width="800" height="500" fill="#F5F5F5"/><text x="64" y="48" font-family="-apple-system,sans-serif" font-size="14" fill="#666666">pavellaptev.me</text><text x="580" y="48" font-family="-apple-system,sans-serif" font-size="13" fill="#1A1A1A">GitHub  Figma  Bluesky</text><text x="64" y="130" font-family="-apple-system,sans-serif" font-size="30" font-weight="600" fill="#1A1A1A">Hey! I’m Pavel, a digital designer</text><text x="64" y="168" font-family="-apple-system,sans-serif" font-size="30" font-weight="600" fill="#1A1A1A">based in Berlin.</text><text x="64" y="232" font-family="-apple-system,sans-serif" font-size="16" font-weight="600" fill="#1A1A1A">Figma plugins</text><rect x="64" y="254" width="320" height="54" rx="27" fill="#FFFFFF" stroke="#E5E5E5"/><circle cx="94" cy="281" r="14" fill="#1A1A1A"/><text x="120" y="278" font-family="-apple-system,sans-serif" font-size="14" font-weight="600" fill="#1A1A1A">Tokens Bruecke</text><text x="120" y="295" font-family="-apple-system,sans-serif" font-size="12" fill="#666666">2.6k installs · 140 likes</text><rect x="404" y="254" width="320" height="54" rx="27" fill="#FFFFFF" stroke="#E5E5E5"/><rect x="422" y="267" width="28" height="28" rx="8" fill="#6EE7F9"/><text x="462" y="278" font-family="-apple-system,sans-serif" font-size="14" font-weight="600" fill="#1A1A1A">Warp It</text><text x="462" y="295" font-family="-apple-system,sans-serif" font-size="12" fill="#666666">284.1k installs · 3.5k likes</text></svg>'),
        website: { category: 'Portfolio', madeBy: 'Pavel Laptev', styleName: 'Editorial Minimalism', aiSummary: 'Digital designer portfolio and Figma plugin directory on a light #F5F5F5 ground led by native sans typography and 50px pill containers.' },
        look: {
          style: { name: 'Editorial Minimalism', tags: ['Light ground', '50px radii'], reason: 'Editorial minimalism on a light #F5F5F5 ground led by -apple-system typography, calm spacing, and 50px pill containers.' },
          values: { motion: 'Still' },
          colours: [{ hex: '#F5F5F5', role: 'Background' }, { hex: '#333333', role: 'Surface' }, { hex: '#1A1A1A', role: 'Text' }, { hex: '#666666', role: 'Muted text' }, { hex: '#6EE7F9', role: 'Accent' }],
          faces: [
            { family: '-apple-system', stack: '-apple-system, BlinkMacSystemFont, sans-serif', weight: '600', size: '28px', role: 'Body', licence: 'System', profile: { classification: 'Neo-grotesk Sans-serif', sourceLabel: 'System' } },
            { family: 'Arial', stack: 'Arial, sans-serif', weight: '400', size: '14px', role: 'Fallback', licence: 'System', profile: { classification: 'Sans-serif', sourceLabel: 'System' } }
          ]
        },
        tags: ['website', 'portfolio', 'digital designer', 'minimal', 'light', 'figma plugins', 'pavellaptev']
      },
      {
        id: 'sw1', kind: 'website', spaceId: 'work', title: 'Huxley Saga — Studio Freight', host: 'huxleysaga.com', url: 'https://huxleysaga.com', created: Date.now() - 900000, hasShot: false, previewSvg: WEBSITE_SHOT,
        website: { category: 'Design Studio', madeBy: 'Studio Freight', styleName: 'Dark Obsidian Modern', aiSummary: 'High-contrast obsidian storytelling site with kinetic scroll pacing, oversized grotesk headlines, and warm orange CTAs.' },
        look: {
          style: { name: 'Dark Obsidian Modern', tags: ['Dark ground', '12px radius'], reason: 'High-contrast obsidian storytelling site anchored by #0B0B0B ground, crisp Geist headings, and #F57327 interactive accents.' },
          colours: [{ hex: '#0B0B0B', role: 'Background' }, { hex: '#161616', role: 'Surface' }, { hex: '#F2F2F2', role: 'Text' }, { hex: '#F57327', role: 'Accent' }, { hex: '#9EB8D9', role: 'Highlight' }],
          faces: [
            { family: 'Geist', stack: 'Geist, sans-serif', weight: '700', size: '48px', role: 'Headings', licence: 'Google Fonts, free', url: 'https://fonts.google.com/specimen/Geist', profile: { classification: 'Neo-grotesk Sans-serif' } },
            { family: 'Geist Mono', stack: "'Geist Mono', monospace", weight: '500', size: '12px', role: 'Labels', licence: 'Google Fonts, free', url: 'https://fonts.google.com/specimen/Geist+Mono', profile: { classification: 'Geometric Monospace' } }
          ]
        },
        tags: ['website', 'design studio', 'studio freight', 'huxleysaga', 'dark', 'obsidian', 'geist', 'orange']
      },
      {
        id: 's0', kind: 'illustration', spaceId: 'work', title: 'Geometric Orbit — Two26', host: 'two26.studio', url: 'https://two26.studio', created: Date.now() - 1800000, hasShot: false, colour: '#9EB8D9',
        aiTags: ['Flat Geometric Vector', 'Monoline Vector', 'Minimal Dark Canvas', '2px Stroke'],
        illustration: { style: 'Flat Geometric Vector & Monoline Icons', medium: 'SVG Vector', how: 'Crisp geometric primitives on dark canvas with #F57327 warm accent & #9EB8D9 hairline strokes.', svgDataUri: INITIAL_SVG },
        tags: ['illustration', 'vector', 'monoline', 'geometric', 'svg', 'two26']
      },
      {
        id: 'si1', kind: 'image', spaceId: 'personal', title: 'Alpine Horizon Study', host: 'dribbble.com', url: 'https://dribbble.com', created: Date.now() - 3600000, hasShot: false, previewSvg: PHOTO_SVG,
        image: { src: PHOTO_SVG, alt: 'Alpine gradient landscape composition', width: 1600, height: 1040 },
        aiTags: ['Atmospheric Gradient', 'Landscape Study', 'Warm Contrast'],
        tags: ['image', 'photo', 'gradient', 'dribbble']
      },
      {
        id: 's3_supply', kind: 'type', spaceId: 'work', title: 'Supply', host: 'solea-dj.com', url: 'https://solea-dj.com', created: Date.now() - 43200000, hasShot: false,
        type: { family: 'Supply', stack: "'Geist Mono', ui-monospace, monospace", weight: 400, style: 'normal', size: '32px', lineHeight: '1.1', letterSpacing: '-0.02em', color: '#141414' },
        typeMeta: ${JSON.stringify(Object.assign({ family: 'Supply' }, TYPEFACE_DB.supply || {}))},
        tags: ['type', 'typography', 'supply', 'monospace', 'technical', 'swiss', 'commercial']
      },
      {
        id: 's3', kind: 'type', spaceId: 'research', title: 'Redaction 50', host: 'redaction.us', url: 'https://www.redaction.us/', created: Date.now() - 5200000, hasShot: false,
        type: { family: 'Redaction 50', stack: 'Georgia, serif', weight: 400, style: 'normal', size: '52px', lineHeight: '1.1', letterSpacing: '-0.02em', color: '#F2F2F2' },
        typeMeta: {
          family: 'Redaction 50', classification: 'Editorial Display Serif', tags: ['Serif', 'Display', 'Expressive'],
          creator: 'Titus Kaphar, Reginald Dwayne Betts & Forest Young', year: '2019', whereToFind: 'Redaction.us / GitHub (Open Source)',
          url: 'https://www.redaction.us/',
          usage: 'Expressive distressed editorial serif crafted for evocative hero titles, essays, cultural projects, and storytelling headlines.',
          pairings: ['Geist Mono', 'IBM Plex Mono', 'Inter']
        },
        tags: ['type', 'typography', 'redaction', 'serif', 'display']
      },
      {
        id: 's2', kind: 'colour', spaceId: 'work', title: '#F57327', host: 'two26.studio', url: 'https://two26.studio', created: Date.now() - 7200000, colour: '#F57327',
        complementary: { hex: '#27A9F5', label: 'Complementary (180° opposite)' },
        tags: ['colour', 'color', 'orange', 'warm', 'studio', 'f57327', '27a9f5']
      },
      {
        id: 'sp1', kind: 'area', fullPage: true, spaceId: 'personal', title: 'Godly — Full Page Snapshot', host: 'godly.website', url: 'https://godly.website', created: Date.now() - 9000000, hasShot: false, previewSvg: PAGE_SHOT,
        tags: ['area', 'snapshot', 'godly', 'light', 'curated']
      },
      {
        id: 'sa1', kind: 'area', spaceId: 'research', title: 'Pricing Bento Card Clip', host: 'linear.app', url: 'https://linear.app', created: Date.now() - 10800000, hasShot: false, previewSvg: AREA_SHOT,
        tags: ['area', 'snapshot', 'linear', 'card']
      }
    ],
    state
  };
  window.__PREVIEW_PUSH__ = push;
  window.addEventListener('message', (e) => {
    if (e.data && e.data.type === 'aura-preview-open' && e.data.url) {
      window.aura.act('navigate', { url: e.data.url, title: e.data.title || '', newTab: true });
    }
    if (e.data && e.data.type === 'aura-preview-selection' && e.data.text) {
      window.aura.act('auraSelection', { action: e.data.action || 'explain', text: e.data.text });
    }
    if (e.data && e.data.type === 'aura-preview-cmd') {
      if (e.data.cmd === 'saveMenu') cmdListeners.forEach(fn => fn('saveMenu'));
      else if (e.data.cmd === 'cmd') cmdListeners.forEach(fn => fn('cmd'));
      else if (e.data.cmd === 'inspect') window.aura.act('ui', { panel: !state.ui.panel, panelMode: 'look' });
      else if (e.data.cmd === 'aura') window.aura.act('auraFarm', {});
      else if (e.data.cmd === 'inspoMenu') cmdListeners.forEach(fn => fn('inspoMenu'));
    }
  });
  window.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); cmdListeners.forEach(fn => fn('saveMenu')); }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); cmdListeners.forEach(fn => fn('cmd')); }
    if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'i') { e.preventDefault(); window.aura.act('ui', { panel: !state.ui.panel, panelMode: 'look' }); }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') { e.preventDefault(); window.aura.act('auraFarm', {}); }
    if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key === '\\\\') { e.preventDefault(); window.aura.act('splitToggle', {}); }
  });
})();
`;

const PAGE_SHIM = `
(function () {
  const params = new URLSearchParams(location.search);
  const spaceId = params.get('space') || 'work';
  const mode = params.get('theme') || 'dark';
  const SAMPLE_SAVES = [
    { id: 's1', kind: 'look', title: 'Huxley Saga', host: 'huxleysaga.com', url: 'https://huxleysaga.com', created: Date.now() - 3600000, hasShot: false, colour: '#F57327', tags: ['dark', 'sci-fi', 'geist'], look: { colours: [{ hex: '#0B0B0B', role: 'Background' }, { hex: '#F57327', role: 'Accent' }, { hex: '#F2F2F2', role: 'Ink' }], faces: [{ family: 'Geist', stack: 'Geist, sans-serif', weight: 600, size: '48px', role: 'Display', licence: 'SIL OFL' }], values: { radius: '12px', measure: '64ch', motion: '420ms' } } },
    { id: 's2', kind: 'colour', title: 'Two26 Orange', host: 'two26.studio', url: 'https://two26.studio', created: Date.now() - 7200000, colour: '#F57327', tags: ['orange', 'warm', 'studio'] },
    { id: 's3', kind: 'type', title: 'Redaction 50', host: 'fonts.google.com', url: 'https://fonts.google.com', created: Date.now() - 10800000, hasShot: false, type: { family: 'Redaction 50', stack: 'Georgia, serif', weight: 400, style: 'normal', size: '52px', lineHeight: '1.1', letterSpacing: '-0.02em', color: '#F2F2F2' }, tags: ['serif', 'display'] }
  ];
  const listeners = [];
  window.addEventListener('message', (e) => {
    if (e.data && e.data.type === 'aura-preview-theme') {
      window.__PREVIEW_THEME__ = e.data.theme;
      listeners.forEach(fn => fn('theme'));
    }
  });
  window.aura = {
    call: async (type, arg = {}) => {
      if (type === 'theme') {
        const pd = window.parent.__PREVIEW_DATA__;
        const ts = (pd && pd.state && pd.state.ui && pd.state.ui.textSize) || 'sleek';
        if (window.__PREVIEW_THEME__) return Object.assign({}, window.__PREVIEW_THEME__, { textSize: ts });
        const sp = { id: spaceId, color: spaceId === 'personal' ? 'red' : spaceId === 'research' ? 'blue' : 'graphite', tint: 24 };
        const res = await fetch('/api/theme?space=' + encodeURIComponent(JSON.stringify(sp)) + '&mode=' + encodeURIComponent(mode));
        const th = await res.json();
        return Object.assign(th, { textSize: ts });
      }
      if (type === 'lib:list') {
        const pd = window.parent.__PREVIEW_DATA__;
        const list = (pd && pd.saves) || SAMPLE_SAVES;
        const cols = (pd && pd.collections) || (pd ? (pd.collections = [{ id: 'col_mono', name: 'Mono UI' }, { id: 'col_editorial', name: 'Editorial' }]) : []);
        const cats = (pd && pd.categories) || (pd ? (pd.categories = ['Portfolio', 'Design Studio', 'Product & Dev Tool', 'Product & SaaS', 'Design Showcase', 'Editorial', 'Typography & Type', 'Commerce & Product', 'Web App', '3D & Interactive', 'Web Reference']) : []);
        const q = (arg.q || '').toLowerCase().trim();
        const saves = list.filter(s => {
          if (arg.kind && arg.kind !== 'all' && s.kind !== arg.kind) return false;
          if (arg.space && s.spaceId !== arg.space) return false;
          if (arg.collectionId && !(Array.isArray(s.collectionIds) && s.collectionIds.includes(arg.collectionId))) return false;
          if (!q) return true;
          const hay = [s.title, s.host, s.url, s.note, s.colour, s.website && s.website.category, s.typeMeta && s.typeMeta.classification, ...(s.tags || []), ...(s.userTags || []), ...(s.autoTags || [])].filter(Boolean).join(' ').toLowerCase();
          return hay.includes(q);
        });
        const counts = { all: list.length, website: 0, illustration: 0, image: 0, type: 0, colour: 0, area: 0 };
        list.forEach(s => { counts[s.kind] = (counts[s.kind] || 0) + 1; });
        return { saves, counts, collections: cols, categories: cats, spaces: [{ id: 'personal', name: 'Personal' }, { id: 'work', name: 'Work' }, { id: 'research', name: 'Research' }] };
      }
      if (type === 'lib:css') {
        const pd = window.parent.__PREVIEW_DATA__;
        const list = (pd && pd.saves) || SAMPLE_SAVES;
        const s = list.find(x => x.id === arg.id);
        if (!s || !s.look) return false;
        const lines = [':root {'];
        (s.look.colours || []).forEach((c, i) => lines.push('  --' + c.role.toLowerCase().replace(/[^a-z]+/g, '-') + '-' + (i + 1) + ': ' + c.hex + ';'));
        lines.push('}');
        try { navigator.clipboard && navigator.clipboard.writeText(lines.join('\\n')).catch(() => {}); } catch (_) {}
        return true;
      }
      if (type === 'copy') {
        try { navigator.clipboard && navigator.clipboard.writeText(String(arg.text || '')).catch(() => {}); } catch (_) {}
        return true;
      }
      if (type === 'dl:clear') return true;
      if (type === 'lib:get') {
        const pd = window.parent.__PREVIEW_DATA__;
        const list = (pd && pd.saves) || SAMPLE_SAVES;
        return list.find(s => s.id === arg.id) || null;
      }
      if (type === 'lib:export') {
        const pd = window.parent.__PREVIEW_DATA__;
        const list = (pd && pd.saves) || SAMPLE_SAVES;
        const s = list.find(x => x.id === arg.id);
        if (!s) return null;
        const url = (s.illustration && s.illustration.svgDataUri) || s.previewSvg || (s.image && s.image.src) || '';
        const ext = (arg.format === 'svg' || (url && url.startsWith('data:image/svg'))) ? 'svg' : 'png';
        return url ? { url, filename: (s.title || 'save').replace(/[^\\w-]+/g, '-').toLowerCase() + '.' + ext } : null;
      }
      if (type === 'lib:remove') {
        const pd = window.parent.__PREVIEW_DATA__;
        if (pd && pd.saves) {
          pd.__trash = pd.__trash || {};
          const idx = pd.saves.findIndex(s => s.id === arg.id);
          if (idx >= 0) { pd.__trash[arg.id] = pd.saves[idx]; pd.saves.splice(idx, 1); }
          await window.parent.__PREVIEW_PUSH__();
        }
        return true;
      }
      if (type === 'lib:restore') {
        const pd = window.parent.__PREVIEW_DATA__;
        if (pd && pd.__trash && pd.__trash[arg.id]) {
          pd.saves.unshift(pd.__trash[arg.id]);
          delete pd.__trash[arg.id];
          await window.parent.__PREVIEW_PUSH__();
          return pd.saves[0];
        }
        return null;
      }
      if (type === 'daily:data') return (await fetch('/api/daily')).json();
      if (type === 'daily:refresh') return (await fetch('/api/daily?refresh=1')).json();
      if (type === 'daily:suggest') {
        const q = String((arg && arg.q) || '').toLowerCase();
        if (!q) return [];
        const pop = [
          { kind: 'popular', title: 'YouTube', url: 'https://www.youtube.com', host: 'youtube.com', sub: 'youtube.com' },
          { kind: 'popular', title: 'Spotify', url: 'https://open.spotify.com', host: 'open.spotify.com', sub: 'open.spotify.com' },
          { kind: 'popular', title: 'Facebook', url: 'https://www.facebook.com', host: 'facebook.com', sub: 'facebook.com' },
          { kind: 'popular', title: 'GitHub', url: 'https://github.com', host: 'github.com', sub: 'github.com' },
          { kind: 'popular', title: 'Figma', url: 'https://www.figma.com', host: 'figma.com', sub: 'figma.com' }
        ];
        return pop.filter(x => x.title.toLowerCase().includes(q) || x.host.includes(q));
      }
      if (type === 'daily:saved') {
        const pd = window.parent.__PREVIEW_DATA__;
        const map = {};
        if (pd && pd.saves) pd.saves.forEach(s => { if (s.dailyId) map[s.dailyId] = s.id; });
        return map;
      }
      if (type === 'daily:save') {
        const pd = window.parent.__PREVIEW_DATA__;
        if (!pd) return null;
        const existing = pd.saves.find(s => s.dailyId === arg.id);
        if (existing) return existing;
        const kind = arg.cat === 'type' ? 'type' : arg.cat === 'pal' ? 'colour' : 'website';
        const rec = {
          id: 'sv_' + Date.now(),
          dailyId: arg.id,
          kind,
          url: arg.url || 'https://awwwards.com',
          host: arg.host || 'daily',
          title: kind === 'colour' ? (arg.title + ' Palette') : (arg.title || 'Daily Pick'),
          created: Date.now(),
          colour: kind === 'colour' ? ((arg.pal && arg.pal[0] && arg.pal[0][0]) || '#9EB8D9').toUpperCase() : undefined,
          thumb: arg.thumbDataUrl || undefined,
          shot: arg.thumbDataUrl || undefined,
          aiTags: ['Daily', arg.by].filter(Boolean)
        };
        pd.saves.unshift(rec);
        await window.parent.__PREVIEW_PUSH__();
        return rec;
      }
      if (type === 'daily:unsave') {
        const pd = window.parent.__PREVIEW_DATA__;
        if (pd && pd.saves) {
          pd.saves = pd.saves.filter(s => s.dailyId !== arg.id && s.id !== arg.saveId);
          await window.parent.__PREVIEW_PUSH__();
        }
        return true;
      }
      if (type === 'lib:update') {
        const pd = window.parent.__PREVIEW_DATA__;
        const s = pd && pd.saves && pd.saves.find(x => x.id === arg.id);
        if (s) {
          if (arg.category && s.kind === 'website') {
            s.website = Object.assign({}, s.website || {}, { category: arg.category, userCategory: true });
          }
          Object.assign(s, arg);
        }
        return s || null;
      }
      if (type === 'lib:cat-add') {
        const pd = window.parent.__PREVIEW_DATA__;
        const name = String(arg.name || '').trim();
        if (!pd || !name) return null;
        pd.categories = pd.categories || ['Portfolio', 'Design Studio', 'Product & Dev Tool', 'Product & SaaS', 'Design Showcase', 'Editorial', 'Typography & Type', 'Commerce & Product', 'Web App', '3D & Interactive', 'Web Reference'];
        if (!pd.categories.includes(name)) pd.categories.push(name);
        if (arg.id && pd.saves) {
          const s = pd.saves.find(x => x.id === arg.id);
          if (s) s.website = Object.assign({}, s.website || {}, { category: name, userCategory: true });
        }
        return { category: name, categories: pd.categories };
      }
      if (type === 'lib:col-create') {
        const pd = window.parent.__PREVIEW_DATA__;
        if (!pd) return null;
        pd.collections = pd.collections || [];
        const col = { id: 'col_' + Date.now(), name: String(arg.name || 'Collection').trim() };
        pd.collections.push(col);
        (arg.saveIds || []).forEach(sid => {
          const s = pd.saves && pd.saves.find(x => x.id === sid);
          if (s) { s.collectionIds = s.collectionIds || []; if (!s.collectionIds.includes(col.id)) s.collectionIds.push(col.id); }
        });
        return col;
      }
      if (type === 'lib:col-toggle') {
        const pd = window.parent.__PREVIEW_DATA__;
        if (!pd || !pd.saves) return false;
        (arg.saveIds || []).forEach(sid => {
          const s = pd.saves.find(x => x.id === sid);
          if (!s) return;
          s.collectionIds = s.collectionIds || [];
          const idx = s.collectionIds.indexOf(arg.collectionId);
          if (idx >= 0) s.collectionIds.splice(idx, 1);
          else s.collectionIds.push(arg.collectionId);
        });
        return true;
      }
      if (type === 'settings:get') {
        const pd = window.parent.__PREVIEW_DATA__;
        const st = pd ? pd.state : { ui: { theme: mode, sidebar: 'full', toolbar: true }, spaces: SPACES };
        return {
          isDefault: false, packaged: false, userData: '~/Library/Application Support/Aura',
          version: '2.0.0', electron: '45.5.0', chrome: '146.0',
          engines: [{ id: 'google', name: 'Google' }, { id: 'duckduckgo', name: 'DuckDuckGo' }, { id: 'kagi', name: 'Kagi' }, { id: 'perplexity', name: 'Perplexity' }],
          settings: (pd && pd.settings) || { search: 'google', keepHistory: true },
          ui: st.ui,
          spaces: st.spaces,
          colours: ${JSON.stringify(SPACE_COLOURS)},
          pwOk: true
        };
      }
      if (type === 'ai:models') {
        const prov = (arg && arg.ai && arg.ai.provider) || 'gemini';
        const map = {
          gemini: ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.1-pro-preview', 'gemini-3-pro-preview'],
          openai: ['gpt-6.2-sol', 'gpt-6.2-astra', 'gpt-6.1-terra', 'gpt-6-luna'],
          anthropic: ['claude-sonnet-5-5', 'claude-opus-5-5', 'claude-haiku-5-5', 'claude-fable-5-2']
        };
        return { models: map[prov] || map.gemini, live: false };
      }
      if (type === 'settings:set') {
        const pd = window.parent.__PREVIEW_DATA__;
        if (pd) {
          if (arg.settings) Object.assign(pd.settings, arg.settings);
          if (arg.ui) {
            Object.assign(pd.state.ui, arg.ui);
            if (pd.state.ui.toolbar === false && pd.state.ui.sidebar === 'icons') pd.state.ui.sidebar = 'full';
          }
          window.__PREVIEW_THEME__ = null;
          await window.parent.__PREVIEW_PUSH__();
        }
        return true;
      }
      if (type === 'space:update') {
        const pd = window.parent.__PREVIEW_DATA__;
        if (pd) {
          const sp = pd.state.spaces.find(s => s.id === arg.id);
          if (sp) {
            ['name', 'icon', 'color', 'tint'].forEach(k => { if (arg[k] !== undefined) sp[k] = arg[k]; });
            window.__PREVIEW_THEME__ = null;
            await window.parent.__PREVIEW_PUSH__();
          }
        }
        return true;
      }
      if (type === 'hist:query') {
        const pd = window.parent.__PREVIEW_DATA__;
        const rows = (pd && pd.history) || [];
        const q = String(arg.q || '').toLowerCase().trim();
        return q ? rows.filter(r => (r.title + ' ' + r.url).toLowerCase().includes(q)) : rows;
      }
      if (type === 'hist:remove') {
        const pd = window.parent.__PREVIEW_DATA__;
        if (pd) pd.history = pd.history.filter(r => r.url !== arg.url);
        return true;
      }
      if (type === 'hist:clear') {
        const pd = window.parent.__PREVIEW_DATA__;
        if (pd) pd.history = arg.since ? pd.history.filter(r => Date.now() - r.ts > arg.since) : [];
        return true;
      }
      if (type === 'pw:list' || type === 'dl:list') return [];
      if (type === 'ext:list') {
        const pd = window.parent.__PREVIEW_DATA__;
        return (pd && pd.extensions) || [];
      }
      if (type === 'ext:install') {
        const pd = window.parent.__PREVIEW_DATA__;
        if (pd && !pd.extensions) pd.extensions = [];
        if (arg && arg.pickFile) {
          const item = { path: 'userData/extensions/sample-crx-extension', name: 'Sample Extension (Preview)', version: '1.0.0', loaded: true };
          pd.extensions.push(item);
          return { ok: true, ...item };
        }
        const raw = String((arg && arg.input) || '').trim();
        const m = raw.match(/([a-p]{32})/i);
        if (!m) return { error: 'Paste a Chrome Web Store link (https://chromewebstore.google.com/detail/.../<id>) or a 32-character extension ID.' };
        const id = m[1].toLowerCase();
        const item = { path: 'userData/extensions/' + id, name: 'Extension ' + id.slice(0, 6), version: '1.0.0', loaded: true };
        if (!pd.extensions.some(x => x.path === item.path)) pd.extensions.push(item);
        return { ok: true, id, ...item };
      }
      if (type === 'ext:remove') {
        const pd = window.parent.__PREVIEW_DATA__;
        if (pd && pd.extensions) pd.extensions = pd.extensions.filter(x => x.path !== arg.path);
        return true;
      }
      if (type === 'default:set') return true;
      if (type === 'clear-site-data') return true;
      if (type === 'open' && arg.url) {
        window.parent.postMessage({ type: 'aura-preview-open', url: arg.url, newTab: true }, '*');
        return true;
      }
      return null;
    },
    on: (fn) => listeners.push(fn)
  };
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); window.parent.postMessage({ type: 'aura-preview-cmd', cmd: 'saveMenu' }, '*'); }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); window.parent.postMessage({ type: 'aura-preview-cmd', cmd: 'cmd' }, '*'); }
    if ((e.metaKey || e.ctrlKey) && e.shiftKey && !e.altKey && e.key.toLowerCase() === 'i') { e.preventDefault(); window.parent.postMessage({ type: 'aura-preview-cmd', cmd: 'inspoMenu' }, '*'); }
    else if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'i') { e.preventDefault(); window.parent.postMessage({ type: 'aura-preview-cmd', cmd: 'inspect' }, '*'); }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') { e.preventDefault(); window.parent.postMessage({ type: 'aura-preview-cmd', cmd: 'aura' }, '*'); }
  });
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]');
    if (!a) return;
    const href = a.getAttribute('href') || '';
    if (/^https?:/i.test(href)) {
      e.preventDefault();
      e.stopPropagation();
      const titleEl = a.querySelector('.dm b, b');
      const title = (titleEl && titleEl.textContent) || a.textContent.trim().slice(0, 48);
      window.parent.postMessage({ type: 'aura-preview-open', url: href, title, newTab: true }, '*');
    }
  }, true);
})();
`;

const SELECTION_PILL = `
(function () {
  let pill = null;
  let lastText = '';
  function ensurePill() {
    if (pill) return pill;
    pill = document.createElement('div');
    pill.id = 'aura-sel-pill';
    Object.assign(pill.style, {
      position: 'fixed', zIndex: '99999', display: 'none', alignItems: 'center', gap: '4px',
      padding: '4px', borderRadius: '10px', background: '#161616', border: '1px solid #303030',
      boxShadow: '0 12px 32px rgba(0,0,0,.45)', fontFamily: "'Geist', -apple-system, sans-serif",
      fontSize: '12px', color: '#F2F2F2'
    });
    const mk = (action, label) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      Object.assign(b.style, {
        height: '26px', padding: '0 9px', borderRadius: '7px', border: '0',
        background: 'transparent', color: '#F2F2F2', font: 'inherit', fontWeight: '500', cursor: 'pointer'
      });
      b.addEventListener('mouseenter', () => { b.style.background = '#262626'; });
      b.addEventListener('mouseleave', () => { b.style.background = 'transparent'; });
      b.addEventListener('mousedown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (lastText) {
          window.parent.postMessage({ type: 'aura-preview-selection', action, text: lastText }, '*');
          pill.style.display = 'none';
        }
      });
      return b;
    };
    const badge = document.createElement('span');
    badge.textContent = '✦';
    Object.assign(badge.style, { color: '#9EB8D9', padding: '0 4px 0 6px', fontSize: '12px' });
    pill.append(badge, mk('explain', 'Explain'), mk('summarize', 'Summarize'), mk('translate', 'Translate'));
    document.body.appendChild(pill);
    return pill;
  }
  function updatePill() {
    const sel = window.getSelection();
    const txt = sel ? sel.toString().trim() : '';
    if (txt.length < 3 || !sel.rangeCount) {
      if (pill) pill.style.display = 'none';
      return;
    }
    const r = sel.getRangeAt(0).getBoundingClientRect();
    if (!r || (r.width === 0 && r.height === 0)) return;
    lastText = txt.slice(0, 1200);
    const el = ensurePill();
    el.style.display = 'flex';
    const top = r.top > 44 ? r.top - 40 : r.bottom + 8;
    const left = Math.max(8, Math.min(window.innerWidth - 260, r.left));
    el.style.top = Math.round(top) + 'px';
    el.style.left = Math.round(left) + 'px';
  }
  document.addEventListener('mouseup', () => setTimeout(updatePill, 20));
  document.addEventListener('keyup', () => setTimeout(updatePill, 20));
  document.addEventListener('mousedown', (e) => {
    if (pill && !pill.contains(e.target)) pill.style.display = 'none';
  });
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); window.parent.postMessage({ type: 'aura-preview-cmd', cmd: 'saveMenu' }, '*'); }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); window.parent.postMessage({ type: 'aura-preview-cmd', cmd: 'cmd' }, '*'); }
    if ((e.metaKey || e.ctrlKey) && e.shiftKey && !e.altKey && e.key.toLowerCase() === 'i') { e.preventDefault(); window.parent.postMessage({ type: 'aura-preview-cmd', cmd: 'inspoMenu' }, '*'); }
    else if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'i') { e.preventDefault(); window.parent.postMessage({ type: 'aura-preview-cmd', cmd: 'inspect' }, '*'); }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') { e.preventDefault(); window.parent.postMessage({ type: 'aura-preview-cmd', cmd: 'aura' }, '*'); }
  });
})();
`;

function localPreviewAiResponse(payload) {
  if (payload.kind === 'selection') {
    const t = String(payload.text || '').trim();
    const words = t.split(/\s+/).filter(Boolean).length;
    if (payload.action === 'summarize') {
      return `Summary (${words} words selected):\n• Key point: ${t.slice(0, 140)}${t.length > 140 ? '…' : ''}\n• Context: Extracted for quick scanning inside Aura Farming.`;
    }
    if (payload.action === 'translate') {
      return `Translation (English):\n“${t}”\n\n(Preview mode — add a Gemini, OpenAI, or Anthropic key in Settings to translate between any languages live.)`;
    }
    return `Explanation:\n“${t.slice(0, 160)}${t.length > 160 ? '…' : ''}”\n\nIn context, this highlights a core concept or visual direction on the current page (${words} words analyzed).`;
  }
  const title = payload.title || payload.url || 'Current page';
  const snippet = String(payload.pageText || '').replace(/\s+/g, ' ').trim().slice(0, 220);
  if (payload.question && /style|illustration|prompt/i.test(payload.question)) {
    return `Style & Illustration Breakdown — ${title}\n\n• Visual Style: Dark Obsidian / Editorial Minimalism — relies on high-contrast typography, 1px hairline separation, and restrained accent hues rather than heavy gradients or neomorphic shadows.\n• Illustration Style: Monoline Vector & Flat Geometric — clean 1.6px strokes and flat geometric surfaces.\n\nPrompt to recreate:\n"Design a modern editorial UI on deep #0B0B0B ground, #161616 cards with 1px #232323 borders, Geist typography, 12px radius, paired with flat geometric vector illustrations using #F57327 and #9EB8D9 accents."`;
  }
  if (payload.question) {
    return `Answer for ${title}:\nRegarding “${payload.question}” — ${snippet ? `based on the page (“${snippet}…”), ` : ''}this screen emphasizes clean typographic hierarchy, calm surfaces, and scannable cards.`;
  }
  return `Summary — ${title}\n1. ${title} presents curated design references with structured metadata and crisp visual framing.\n2. Key takeaways:\n• High-contrast typography & restrained surface palette\n• Clear scannable sections and interactive cards\n• Live token inspection available in Inspect (⌘I)`;
}

const NO_STORE = { 'cache-control': 'no-store, must-revalidate' };
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://127.0.0.1');
  const p = decodeURIComponent(u.pathname);

  if (p === '/api/ai' && req.method === 'POST') {
    let raw = '';
    req.on('data', chunk => { raw += chunk; });
    req.on('end', async () => {
      try {
        const payload = JSON.parse(raw || '{}');
        const envKey = process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY || process.env.ANTHROPIC_API_KEY || '';
        const prov = process.env.GEMINI_API_KEY ? 'gemini' : process.env.OPENAI_API_KEY ? 'openai' : process.env.ANTHROPIC_API_KEY ? 'anthropic' : 'gemini';
        let result = '';
        if (envKey) {
          const built = payload.kind === 'selection'
            ? buildSelectionPrompt(payload.action, payload.text, 'English')
            : buildPageSummaryPrompt(payload.title, payload.url, payload.pageText || '', payload.question || '');
          result = await askAi({ provider: prov, apiKey: envKey, system: built.system, prompt: built.prompt });
        } else {
          result = localPreviewAiResponse(payload);
        }
        res.writeHead(200, { ...NO_STORE, 'content-type': 'application/json' });
        res.end(JSON.stringify({ result }));
      } catch (e) {
        res.writeHead(500, { ...NO_STORE, 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: e.message || 'AI error' }));
      }
    });
    return;
  }

  if (p === '/api/embed-abduzeedo') {
    try {
      const r = await fetch('https://abduzeedo.com/tags/branding', { headers: { 'user-agent': 'Mozilla/5.0' } });
      let html = await r.text();
      html = html.replace(/<head[^>]*>/i, '$&<base href="https://abduzeedo.com/">');
      res.writeHead(200, { ...NO_STORE, 'content-type': 'text/html; charset=utf-8' });
      return res.end(html);
    } catch (e) {
      res.writeHead(502, NO_STORE);
      return res.end('Unable to load Abduzeedo');
    }
  }
  if (p === '/api/daily') {
    const force = u.searchParams.get('refresh') === '1';
    const data = await previewDaily.refresh(force);
    res.writeHead(200, { ...NO_STORE, 'content-type': 'application/json' });
    return res.end(JSON.stringify(data));
  }
  if (p === '/api/theme') {
    let sp = { id: 'work', color: 'graphite', tint: 0 };
    try { sp = JSON.parse(u.searchParams.get('space') || '{}'); } catch {}
    const mode = u.searchParams.get('mode') === 'light' ? 'light' : 'dark';
    res.writeHead(200, { ...NO_STORE, 'content-type': 'application/json' });
    return res.end(JSON.stringify(themeFor(sp, mode)));
  }
  if (p === '/preview-shell-shim.js') {
    res.writeHead(200, { ...NO_STORE, 'content-type': 'text/javascript; charset=utf-8' });
    return res.end(SHELL_SHIM);
  }
  if (p === '/preview-page-shim.js') {
    res.writeHead(200, { ...NO_STORE, 'content-type': 'text/javascript; charset=utf-8' });
    return res.end(PAGE_SHIM);
  }
  if (p === '/preview-selection-pill.js') {
    res.writeHead(200, { ...NO_STORE, 'content-type': 'text/javascript; charset=utf-8' });
    return res.end(SELECTION_PILL);
  }

  let file = null;
  if (p === '/' || p === '/index.html') file = path.join(SRC, 'shell', 'index.html');
  else if (p === '/web-preview.html') file = path.join(__dirname, 'web-preview.html');
  else if (p === '/shell.css' || p === '/shell.js' || p === '/icons.js') file = path.join(SRC, 'shell', p.slice(1));
  else if (p.startsWith('/pages/fonts/')) file = path.join(ROOT, 'assets', 'fonts', path.basename(p));
  else if (p.startsWith('/pages/')) file = path.join(SRC, 'pages', path.basename(p));
  else if (p.startsWith('/assets/')) file = path.join(ROOT, p.slice(1));

  if (!file || (!file.startsWith(SRC) && !file.startsWith(path.join(ROOT, 'assets')) && file !== path.join(__dirname, 'web-preview.html'))) {
    res.writeHead(404);
    return res.end('Not found');
  }

  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    const ext = path.extname(file);
    const v = Date.now();
    if (file === path.join(SRC, 'shell', 'index.html')) {
      let html = data.toString('utf8')
        .replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/i, '')
        .replace('href="shell.css"', `href="shell.css?v=${v}"`)
        .replace('<script src="icons.js"></script>', `<script src="/preview-shell-shim.js?v=${v}"></script>\n  <script src="icons.js?v=${v}"></script>`)
        .replace('<script src="shell.js"></script>', `<script src="shell.js?v=${v}"></script>`);
      res.writeHead(200, { ...NO_STORE, 'content-type': 'text/html; charset=utf-8' });
      return res.end(html);
    }
    if (file.startsWith(path.join(SRC, 'pages')) && ext === '.html') {
      let html = data.toString('utf8')
        .replace('<script src="common.js"></script>', `<script src="/preview-page-shim.js?v=${v}"></script>\n<script src="/preview-selection-pill.js?v=${v}"></script>\n<script src="common.js?v=${v}"></script>`)
        .replace(/(href|src)="([^"?]+\.(css|js))"/g, (_, attr, src) => src.startsWith('/') ? `${attr}="${src}"` : `${attr}="${src}?v=${v}"`);
      res.writeHead(200, { ...NO_STORE, 'content-type': 'text/html; charset=utf-8' });
      return res.end(html);
    }
    if (file === path.join(__dirname, 'web-preview.html')) {
      let html = data.toString('utf8')
        .replace('</body>', `<script src="/preview-selection-pill.js?v=${v}"></script>\n</body>`);
      res.writeHead(200, { ...NO_STORE, 'content-type': 'text/html; charset=utf-8' });
      return res.end(html);
    }
    res.writeHead(200, { ...NO_STORE, 'content-type': MIME[ext] || 'application/octet-stream' });
    res.end(data);
  });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log('Aura preview listening at http://127.0.0.1:' + PORT);
});
