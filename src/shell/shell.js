// Aura chrome: sidebar, collapsed strip, toolbar, This page panel and popovers.
/* global icon, IC */
const $ = (s) => document.querySelector(s);
const act = (t, a) => window.aura.act(t, a);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isMac = navigator.platform.startsWith('Mac');

let S = null;          // last state from the main process
let pop = null;        // open popover id
let cmdMode = 'find';  // 'find' (⌘K) or 'address' (⌘L)
let cmdItems = [], cmdSel = 0, cmdSeq = 0;
let findOn = false;
let ed = null;         // Space editor draft
let dragId = null;
const last = {};       // last rendered html per region

function put(el, key, html) { if (last[key] !== html) { last[key] = html; el.innerHTML = html; } }

// ---------- helpers ----------
const INTERNAL = { newtab: ['daily', 'Daily'], welcome: ['sparkles', 'Welcome'], library: ['library', 'Library'], history: ['clock', 'History'], downloads: ['download', 'Downloads'], settings: ['gear', 'Settings'], error: ['info', 'Page didn’t load'] };
function internalOf(url) { const m = /^aura:\/\/([a-z]+)/.exec(url || ''); return m ? m[1] : null; }
function brandMark(size = 24) {
  return `<img class="brand-mark" src="../../assets/icon.png" width="${size}" height="${size}" alt="" aria-hidden="true">`;
}
function hostOf(url) { try { return new URL(url).hostname.replace(/^www\./, '').toLowerCase(); } catch (e) { return ''; } }
function brandIcon(url) {
  const h = hostOf(url);
  if (!h) return '';
  if (h === 'spotify.com' || h.endsWith('.spotify.com')) {
    return '<svg class="brand" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#1DB954"/><path d="M6.8 9.2c3.7-1.1 7.8-.8 10.9 1" fill="none" stroke="#0B0B0B" stroke-width="2" stroke-linecap="round"/><path d="M7.6 12.6c3-.9 6.3-.6 8.9.8" fill="none" stroke="#0B0B0B" stroke-width="1.8" stroke-linecap="round"/><path d="M8.4 15.8c2.3-.6 4.8-.4 6.8.6" fill="none" stroke="#0B0B0B" stroke-width="1.6" stroke-linecap="round"/></svg>';
  }
  if (h === 'mail.google.com' || h === 'gmail.com') {
    return '<svg class="brand" viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" rx="5" fill="#FFFFFF"/><path d="M4.5 18V8.8l3 2.3V18H5.6a1.1 1.1 0 0 1-1.1-1.1z" fill="#4285F4"/><path d="M19.5 18V8.8l-3 2.3V18h1.9a1.1 1.1 0 0 0 1.1-1.1z" fill="#34A853"/><path d="M16.5 11.1V6.5l3 2.3v2.3z" fill="#FBBC04"/><path d="M7.5 11.1V6.5L12 10l4.5-3.5v4.6L12 14.6z" fill="#EA4335"/><path d="M4.5 8.8l3-2.3v4.6z" fill="#C5221F"/></svg>';
  }
  if (h === 'fonts.google.com') {
    return '<svg class="brand" viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" rx="5" fill="#18181B"/><circle cx="7.5" cy="16" r="2.2" fill="#FBBC04"/><path d="M10.5 6.5h7.2v2.4h-4.5v2.6h3.8v2.3h-3.8V18h-2.7z" fill="#FFFFFF"/><path d="M13.2 6.5h4.5v2.4h-4.5z" fill="#EA4335"/></svg>';
  }
  if (h === 'google.com' || h.endsWith('.google.com')) {
    return '<svg class="brand" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#FFFFFF"/><path d="M18.6 12.2c0-.5-.05-1-.14-1.5H12v2.9h3.7a3.2 3.2 0 0 1-1.4 2.1v1.7h2.3c1.3-1.2 2-3 2-5.2z" fill="#4285F4"/><path d="M12 19c1.9 0 3.4-.6 4.6-1.6l-2.3-1.7c-.6.4-1.4.7-2.3.7-1.8 0-3.3-1.2-3.8-2.8H5.8v1.8A6.9 6.9 0 0 0 12 19z" fill="#34A853"/><path d="M8.2 13.6A4.1 4.1 0 0 1 8 12c0-.5.1-1.1.2-1.6V8.6H5.8A6.9 6.9 0 0 0 5 12c0 1.2.3 2.3.8 3.4z" fill="#FBBC05"/><path d="M12 7.6c1 0 1.9.3 2.6 1l2-2A6.8 6.8 0 0 0 12 5a6.9 6.9 0 0 0-6.2 3.6l2.4 1.8c.5-1.6 2-2.8 3.8-2.8z" fill="#EA4335"/></svg>';
  }
  if (h === 'dribbble.com') {
    return '<svg class="brand" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5" fill="#EA4C89"/><path d="M8.7 3.6c2.6 3.5 4.4 7.7 5.6 15.8M3.3 10.6c5.3 0 10.7-.8 15.4-3.7M4.8 17.5c3.5-3.4 8-5.1 15.6-4.1" fill="none" stroke="#9B1B53" stroke-width="1.6" stroke-linecap="round"/></svg>';
  }
  if (h === 'awwwards.com') {
    return '<svg class="brand" viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" rx="5" fill="#222222"/><path d="M4.8 8.2l2.1 7.6 2.1-5.1 2.1 5.1 2.1-7.6" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="17.8" cy="15.2" r="1.4" fill="#F57327"/></svg>';
  }
  if (h === 'godly.website') {
    return '<svg class="brand" viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" rx="6" fill="#18181B"/><circle cx="12" cy="12" r="5.5" fill="none" stroke="#6CA6F5" stroke-width="1.8"/><circle cx="12" cy="12" r="2" fill="#FFFFFF"/></svg>';
  }
  if (h === 'figma.com') {
    return '<svg class="brand" viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" rx="5" fill="#1E1E1E"/><circle cx="14" cy="12" r="2.2" fill="#1ABCFE"/><path d="M9.8 6h2.2v4.4H9.8a2.2 2.2 0 1 1 0-4.4z" fill="#F24E1E"/><path d="M12 6h2.2a2.2 2.2 0 1 1 0 4.4H12z" fill="#FF7262"/><path d="M9.8 10.4H12v4.4H9.8a2.2 2.2 0 1 1 0-4.4z" fill="#A259FF"/><path d="M9.8 14.8H12v2.2a2.2 2.2 0 1 1-2.2-2.2z" fill="#0ACF83"/></svg>';
  }
  if (h === 'github.com') {
    return '<svg class="brand" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5" fill="#24292F"/><path d="M9.5 18.5v-2.2c0-.6.2-1 .5-1.3-1.8-.2-3.6-.9-3.6-4 0-.9.3-1.6.8-2.2-.1-.2-.4-1 .1-2.1 0 0 .7-.2 2.2.8a7.4 7.4 0 0 1 4 0c1.5-1 2.2-.8 2.2-.8.5 1.1.2 1.9.1 2.1.5.6.8 1.3.8 2.2 0 3.1-1.9 3.8-3.7 4 .4.3.6.9.6 1.7v2.5" fill="#FFFFFF"/></svg>';
  }
  if (h === 'youtube.com' || h.endsWith('.youtube.com')) {
    return '<svg class="brand" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="4.2" fill="#FF0000"/><path d="M10 9.2l5.5 2.8-5.5 2.8z" fill="#FFFFFF"/></svg>';
  }
  if (h === 'notion.so' || h.endsWith('.notion.so')) {
    return '<svg class="brand" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3.5" fill="#F2F2F2"/><path d="M7.5 17V7.2h2.1l4.8 6.4V7.2h2.1V17h-2l-4.9-6.6V17z" fill="#141414"/></svg>';
  }
  if (h === 'behance.net') {
    return '<svg class="brand" viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" rx="5" fill="#1769FF"/><text x="4" y="16" fill="#FFFFFF" font-family="system-ui,sans-serif" font-weight="800" font-size="10.5">Bē</text></svg>';
  }
  return '';
}
function fav(it, cls = '') {
  const k = internalOf(it.url);
  if (k && INTERNAL[k]) return `<span class="fav ${k === 'newtab' ? 'daily' : ''} ${cls}">${icon(INTERNAL[k][0], 15)}</span>`;
  const brand = brandIcon(it.url);
  if (brand) return `<span class="fav ${cls}">${brand}</span>`;
  if (it.fav && /^(https?|data):/.test(it.fav)) return `<span class="fav ${cls}"><img src="${esc(it.fav)}" width="18" height="18" alt=""></span>`;
  const h = hostOf(it.url);
  if (h) return `<span class="fav ${cls}"><img src="https://www.google.com/s2/favicons?domain=${encodeURIComponent(h)}&sz=64" width="18" height="18" alt=""></span>`;
  return `<span class="fav ${cls}">${icon('globe', 15)}</span>`;
}
function titleOf(it) { const k = internalOf(it.url); return k && INTERNAL[k] ? INTERNAL[k][1] : (it.title || it.url); }
function allItems() { if (!S) return []; const out = [...S.pins]; S.folders.forEach(f => out.push(...f.items)); out.push(...S.today); return out; }
function keyFor(id) { const i = allItems().findIndex(x => x.id === id); return i >= 0 && i < 8 ? (isMac ? '⌘' : 'Ctrl+') + (i + 1) : ''; }
function status(it) {
  if (it.loading) return '<span class="spin"></span>';
  if (it.audible) return '<span class="eq"><i></i><i></i><i></i></span>';
  if (it.on) return '<span class="led"></span>';
  return '';
}

// ---------- theme ----------
function applyTheme(t) {
  const r = document.documentElement.style;
  const map = { body: 'body', plate: 'plate', key: 'key', keylit: 'keylit', keyhov: 'keyhov', well: 'well', alu: 'alu', ink: 'ink', mute: 'mute', line: 'line', accent: 'accent', accent30: 'accent30', onaccent: 'onaccent', pop: 'pop', savebg: 'savebg', savefg: 'savefg', savehi: 'savehi' };
  for (const k in map) if (t[k]) r.setProperty('--' + map[k], t[k]);
  document.documentElement.classList.toggle('lightmode', !!t.light);
  document.body.classList.toggle('lightmode', !!t.light);
  document.body.classList.toggle('ts-normal', t.textSize === 'normal');
  document.body.classList.toggle('ts-large', t.textSize === 'large');
}

// ---------- sidebar ----------
const SIDEBAR_STATES = {
  hidden: { icon: 'sidebarHidden', label: 'Hidden', next: 'icons', nextLabel: 'Collapsed' },
  icons: { icon: 'sidebarCollapsed', label: 'Collapsed', next: 'full', nextLabel: 'Sticky' },
  full: { icon: 'sidebar', label: 'Sticky', next: 'hidden', nextLabel: 'Hidden' }
};
function sidebarMeta() {
  const noBar = S && S.ui && S.ui.toolbar === false;
  const cur = (S && S.ui && S.ui.sidebar) || 'full';
  if (noBar) {
    return cur === 'hidden'
      ? { icon: 'sidebarHidden', label: 'Hidden', next: 'full', nextLabel: 'Sticky' }
      : { icon: 'sidebar', label: 'Sticky', next: 'hidden', nextLabel: 'Hidden' };
  }
  return SIDEBAR_STATES[cur] || SIDEBAR_STATES.full;
}
function cycleSidebar() {
  act('ui', { sidebar: sidebarMeta().next });
}

function rowHtml(it, where, folderId) {
  return `<div class="row ${it.on ? 'on' : ''} ${it.live ? '' : 'asleep'}" draggable="true" data-id="${it.id}" data-where="${where}" ${folderId ? `data-folder="${folderId}"` : ''} title="${esc(titleOf(it))}\n${esc(it.url)}">
    <button class="rmain" data-act="activate" data-id="${it.id}">${fav(it)}<span class="trunc">${esc(titleOf(it))}</span></button>
    ${status(it)}<span class="tk">${keyFor(it.id)}</span>
    <button class="rx" data-act="${where === 'today' ? 'close' : 'sleep'}" data-id="${it.id}" title="${where === 'today' ? 'Close tab' : 'Put to sleep'}">${icon('x', 13)}</button>
  </div>`;
}

function renderSide() {
  const pins = $('#pins');
  if (!S.pins.length) {
    pins.classList.add('empty');
    put(pins, 'pins', `<div class="pinhint" data-drop="pins">Drag a tab here to pin it</div>`);
  } else {
    pins.classList.remove('empty');
    put(pins, 'pins', S.pins.map(p => `<button class="pin ${p.on ? 'on' : ''} ${p.live ? '' : 'asleep'}" draggable="true" data-act="activate" data-id="${p.id}" data-where="pins" title="${esc(titleOf(p))}">${fav(p)}</button>`).join(''));
  }

  let h = '';
  for (const f of S.folders) {
    const renaming = S.rt.renameFolder === f.id;
    h += `<div class="list"><div class="frow ${f.open ? 'open' : ''}" data-folder-row="${f.id}" data-act="folder" data-id="${f.id}">
      <span class="chv">${icon('chevr', 13)}</span>${icon(f.open ? 'folderOpen' : 'folder', 17)}
      ${renaming ? `<input class="frename" data-id="${f.id}" value="${esc(f.name)}" spellcheck="false">` : `<span class="trunc">${esc(f.name)}</span>`}<small>${f.items.length}</small></div>`;
    if (f.open) h += `<div class="fkids" data-folder="${f.id}">${f.items.length ? f.items.map(it => rowHtml(it, 'folder', f.id)).join('') : '<span class="fempty">Drag tabs here</span>'}</div>`;
    h += `</div>`;
  }
  const webToday = S.today.filter(it => !/^aura:/i.test(it.url || ''));
  const sysToday = S.today.filter(it => /^aura:/i.test(it.url || ''));
  h += `<div class="list today" data-drop="today"><div class="lab"><span>Today</span><span>${webToday.length}</span></div>`;
  h += webToday.map(it => rowHtml(it, 'today')).join('');
  h += `<button class="newt" data-act="newtab">${icon('plus', 17)}<span>New tab</span><kbd>${isMac ? '⌘T' : 'Ctrl+T'}</kbd></button></div>`;
  if (sysToday.length) {
    h += `<div class="list sys-list"><div class="lab"><span>System</span><span>${sysToday.length}</span></div>`;
    h += sysToday.map(it => rowHtml(it, 'today')).join('');
    h += `</div>`;
  }
  put($('#scroll'), 'scroll', h);
  const inp = document.querySelector('.frename');
  if (inp && document.activeElement !== inp) { inp.focus(); inp.select(); }

  put($('#sbar'), 'sbar', `<div class="sps">${S.spaces.map((sp, i) => `<button class="spi ${sp.id === S.active ? 'on' : ''}" data-act="space" data-id="${sp.id}" title="${esc(sp.name)}${i < 4 ? '  ⌃' + (i + 1) : ''}" aria-label="${esc(sp.name)}">${icon(sp.icon, 18)}</button>`).join('')}</div>
    <button class="sbk ${pop === 'nmenu' ? 'open' : ''}" data-act="nmenu" title="New" aria-label="New tab, folder or Space">${icon('plus', 18)}</button>`);
  const curSpace = S.spaces.find(s => s.id === S.active) || {};
  put($('#sbrand'), 'sbrand', `${brandMark(24)}<span class="brand-name">Aura</span><span class="brand-sep">/</span><span class="brand-space trunc">${esc(curSpace.name || 'Work')}</span>`);
  const sb = sidebarMeta();
  const sbBtn = $('#sbBtn');
  sbBtn.innerHTML = icon(sb.icon, 19);
  sbBtn.title = `Sidebar: ${sb.label} · Click for ${sb.nextLabel}`;
  sbBtn.setAttribute('aria-label', sbBtn.title);

  const noBar = S.ui.toolbar === false;
  const p = S.page || {};
  if (noBar) {
    const w = wellHtml();
    const navHtml = `<button class="snav-key ${p.back ? '' : 'dim'}" data-act="back" title="Back" aria-label="Back">${icon('back', 14)}</button>
      <button class="snav-key ${p.fwd ? '' : 'dim'}" data-act="forward" title="Forward" aria-label="Forward">${icon('fwd', 14)}</button>
      <button class="snav-key" data-act="reload" title="${p.loading ? 'Stop' : 'Reload'}" aria-label="${p.loading ? 'Stop loading' : 'Reload'}">${icon(p.loading ? 'stop' : 'reload', 13)}</button>`;
    put($('#stopNav'), 'stopNav', navHtml);
    $('#stopSep').classList.remove('off');
    put($('#sideWellWrap'), 'sideWellWrap', `<div class="well ${w.cls}" role="button" tabindex="0" aria-label="Address bar" data-act="${w.cls === 'flash' && S.rt.flash && S.rt.flash.pw ? 'noop' : 'address'}">${w.html}</div>${p.loading ? '<span class="loadline"></span>' : ''}`);
    const look = p.look;
    const sw = look && look.colours && look.colours.length ? look.colours.slice(0, 4) : null;
    const topFace = look && look.faces && look.faces.length ? look.faces[0] : null;
    const hasInspect = !!(sw || topFace);
    put($('#sideTools'), 'sideTools', `<button class="pal ${S.ui.panel ? 'on' : ''}" data-act="panel" title="Inspect & Aura Farming  ${isMac ? '⌘I' : ''}">
        <span class="pal-main">${hasInspect ? `${sw ? `<span class="pal-cols">${sw.map(c => `<i style="background:${esc(c.hex)}"></i>`).join('')}</span>` : ''}${sw && topFace ? '<span class="pal-sep"></span>' : ''}${topFace ? `<span class="pal-type"><b>Aa</b>${esc(topFace.family)}</span>` : ''}` : `${icon('area', 16)}<span>Inspect</span>`}</span>
        <em>${isMac ? '⌘I' : 'Inspect'}</em>
      </button>
      <button class="barbtn ${S.split ? 'on' : ''}" data-act="splitToggle" title="${S.split ? 'Close Split View' : 'Split View'}">${icon('split', 17)}</button>`);
    put($('#sideUtil'), 'sideUtil', `<button class="libbtn ${internalOf(p.url) === 'library' ? 'on' : ''}" data-act="library" title="Library  ${isMac ? '⌘⇧O' : ''}">${icon('library', 15)}<span>Library</span></button>
      <button class="key ${internalOf(p.url) === 'downloads' ? 'on' : ''}" data-act="downloads" title="Downloads  ${isMac ? '⌥⌘L' : ''}" aria-label="Downloads">${icon('download', 16)}${S.rt.downloads ? '<span class="badge"></span>' : ''}</button>
      <button class="key ${internalOf(p.url) === 'settings' ? 'on' : ''}" data-act="settings" title="Settings  ${isMac ? '⌘,' : ''}" aria-label="Settings">${icon('gear', 16)}</button>
      <button class="key ${pop === 'moreMenu' ? 'on' : ''}" data-act="moreMenu" title="Show Toolbar, Zoom & More" aria-label="More">${icon('more', 16)}</button>`);
  } else {
    put($('#stopNav'), 'stopNav', '');
    $('#stopSep').classList.add('off');
    ['sideWellWrap', 'sideTools', 'sideUtil'].forEach(id => put($('#' + id), id, ''));
  }
}

function renderStrip() {
  let n = 0;
  const k = (it, pinned) => { n++; return `<button class="tkey ${pinned ? 'pinned' : ''} ${it.on ? 'on' : ''} ${it.live ? '' : 'asleep'}" data-act="activate" data-id="${it.id}" title="${esc(titleOf(it))}">${fav(it)}${n <= 9 ? `<span class="num">${n}</span>` : ''}</button>`; };
  const sb = sidebarMeta();
  let h = `<div class="sttop"><button class="sbk" data-act="cycleSidebar" title="Sidebar: ${sb.label} · Click for ${sb.nextLabel}" aria-label="Sidebar: ${sb.label} · Click for ${sb.nextLabel}">${icon(sb.icon, 19)}</button></div><div class="sc">`;
  S.pins.forEach(p => { h += k(p, true); });
  if (S.pins.length) h += `<span class="sep"></span>`;
  S.folders.forEach(f => { h += `<div class="sfold"><button class="fic" data-act="folder" data-id="${f.id}" title="${esc(f.name)}">${icon(f.open ? 'folderOpen' : 'folder', 18)}</button>${f.open ? f.items.map(it => k(it)).join('') : ''}</div>`; });
  if (S.folders.length) h += `<span class="sep"></span>`;
  const webToday = S.today.filter(it => !/^aura:/i.test(it.url || ''));
  const sysToday = S.today.filter(it => /^aura:/i.test(it.url || ''));
  webToday.forEach(it => { h += k(it); });
  h += `<button class="tkey" data-act="newtab" title="New tab" aria-label="New tab">${icon('plus', 18)}</button>`;
  if (sysToday.length) {
    h += `<span class="sep"></span>`;
    sysToday.forEach(it => { h += k(it); });
  }
  h += `</div>`;
  h += `<div class="sspaces">${S.spaces.map(sp => `<button class="spi ${sp.id === S.active ? 'on' : ''}" data-act="space" data-id="${sp.id}" title="${esc(sp.name)}" aria-label="${esc(sp.name)}">${icon(sp.icon, 19)}</button>`).join('')}</div>`;
  h += `<button class="sbk" data-act="nmenu" title="New" aria-label="New tab, folder or Space">${icon('plus', 18)}</button>`;
  put($('#strip'), 'strip', h);
}

// ---------- toolbar ----------
const BRAND_NAMES = {
  youtube: 'YouTube', github: 'GitHub', gitlab: 'GitLab', openai: 'OpenAI',
  chatgpt: 'ChatGPT', x: 'X', figma: 'Figma', dribbble: 'Dribbble',
  awwwards: 'Awwwards', gmail: 'Gmail', spotify: 'Spotify', notion: 'Notion',
  vercel: 'Vercel', linear: 'Linear', codepen: 'CodePen', webflow: 'Webflow',
  framer: 'Framer', spline: 'Spline', behance: 'Behance', linkedin: 'LinkedIn',
  reddit: 'Reddit', stackoverflow: 'Stack Overflow', npmjs: 'npm', mdn: 'MDN'
};
function siteLabel(host) {
  if (!host) return '';
  if (host === 'localhost' || /^\d+\.\d+\.\d+\.\d+/.test(host)) return host;
  const clean = host.replace(/^(www|m|app|web|mobile|accounts|mail|docs|drive)\./i, '');
  const parts = clean.split('.').filter(Boolean);
  if (!parts.length) return host;
  let core = parts[0];
  if (parts.length >= 3 && /^(co|com|org|net|ac|edu|gov)$/i.test(parts[parts.length - 2])) {
    core = parts[parts.length - 3];
  } else if (parts.length >= 2) {
    core = parts[parts.length - 2];
  }
  const key = core.toLowerCase();
  if (BRAND_NAMES[key]) return BRAND_NAMES[key];
  return core.split(/[-_]+/).filter(Boolean).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

function wellHtml() {
  const p = S.page;
  const f = S.rt.flash;
  if (f && !f.saved && !f.bottom) {
    const ic = { check: 'check', download: 'download', key: 'key', info: 'info', area: 'area', type: 'type' }[f.icon] || 'info';
    let acts = (f.actions || []).map(([label, a]) => `<button data-act="run" data-action="${esc(a)}">${esc(label)}</button>`).join('');
    if (f.pw) acts = `<button class="pri" data-act="pwSave">Save</button><button data-act="pwNever">Never for this site</button><button data-act="unflash">Not now</button>`;
    return { cls: 'flash', html: `<span class="${f.saved ? 'ok' : 'wi'}">${icon(ic, 15)}</span><b>${esc(f.title)}</b><span class="trunc">${esc(f.text || '')}</span><span class="acts">${acts}</span>` };
  }
  if (!p) return { cls: '', html: '' };
  const k = internalOf(p.url);
  if (k) {
    let sub = '';
    if (k === 'newtab') { const d = new Date(); sub = d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' }) + ', 40 picks'; }
    if (k === 'library') sub = S.saves + (S.saves === 1 ? ' save' : ' saves');
    if (k === 'error') { try { sub = new URL(p.url).searchParams.get('url') || ''; } catch (e) {} }
    return { cls: '', html: `<span class="wi">${icon(INTERNAL[k] ? INTERNAL[k][0] : 'info', 14)}</span><span class="host">${esc(INTERNAL[k] ? INTERNAL[k][1] : k)}</span><span class="trunc path">${esc(sub)}</span><kbd class="tag">${isMac ? '⌘K' : 'Ctrl+K'}</kbd>` };
  }
  let host = p.url, label = p.url;
  try {
    const u = new URL(p.url);
    host = u.hostname.replace(/^www\./, '');
    label = u.protocol === 'file:' ? decodeURI(u.pathname.split('/').pop() || 'file') : siteLabel(u.hostname);
  } catch (e) {}
  return { cls: '', html: `<span class="wi">${icon(p.secure ? 'lock' : 'info', 14)}</span><span class="host" title="${esc(p.url)}">${esc(label || host)}</span>${p.zoom !== 100 ? `<span class="zoom">${p.zoom}%</span>` : ''}<kbd class="tag">${isMac ? '⌘K' : 'Ctrl+K'}</kbd>` };
}

function renderBar() {
  const p = S.page || {};
  const look = p.look;
  const sw = look && look.colours && look.colours.length ? look.colours.slice(0, 4) : null;
  const topFace = look && look.faces && look.faces.length ? look.faces[0] : null;
  const hasInspect = !!(sw || topFace);
  const w = wellHtml();
  const sbHidden = S.ui.sidebar === 'hidden' && !(S.rt && S.rt.revealSide);
  const h = `<div class="dock quiet nodrag" aria-label="Navigation">
      ${sbHidden ? `<button class="key" data-act="cycleSidebar" data-tip="Sidebar: Hidden · Click for Collapsed" data-kbd="${isMac ? '⌘\\' : ''}" title="Sidebar: Hidden · Click for Collapsed" aria-label="Sidebar: Hidden · Click for Collapsed">${icon('sidebarHidden', 18)}</button>` : ''}
      <button class="key ${p.back ? '' : 'dim'}" data-act="back" data-tip="Back" data-kbd="${isMac ? '⌘[' : 'Alt+←'}" title="Back  ${isMac ? '⌘[' : ''}" aria-label="Back">${icon('back', 18)}</button>
      <button class="key ${p.fwd ? '' : 'dim'}" data-act="forward" data-tip="Forward" data-kbd="${isMac ? '⌘]' : 'Alt+→'}" title="Forward  ${isMac ? '⌘]' : ''}" aria-label="Forward">${icon('fwd', 18)}</button>
      <button class="key" data-act="reload" data-tip="${p.loading ? 'Stop' : 'Reload'}" data-kbd="${isMac ? '⌘R' : 'Ctrl+R'}" title="${p.loading ? 'Stop' : 'Reload  ⌘R'}" aria-label="${p.loading ? 'Stop loading' : 'Reload'}">${icon(p.loading ? 'stop' : 'reload', 18)}</button>
    </div>
    <div class="wellwrap nodrag">
      <div class="well ${w.cls}" id="well" role="button" tabindex="0" aria-label="Address bar" data-act="${w.cls === 'flash' && S.rt.flash && S.rt.flash.pw ? 'noop' : 'address'}" style="${findOn ? 'display:none' : ''}">${w.html}</div>
      <div class="well find" id="findWell" style="${findOn ? '' : 'display:none'}"><span class="wi">${icon('search', 15)}</span><input id="findIn" placeholder="Find in page" aria-label="Find in page" spellcheck="false"><span class="cnt" id="findCnt"></span><button class="key" data-act="findPrev" title="Previous  ⇧⏎" aria-label="Previous match">${icon('back', 15)}</button><button class="key" data-act="findNext" title="Next  ⏎" aria-label="Next match">${icon('fwd', 15)}</button><button class="key" data-act="findStop" title="Done  esc" aria-label="Close find">${icon('x', 15)}</button></div>
      ${p.loading ? '<span class="loadline"></span>' : ''}
    </div>
    <div class="bar-drag drag" aria-hidden="true"></div>
    <div class="bar-right nodrag">
      <div class="bar-group" aria-label="Page workspace">
        <button class="barbtn ${S.split ? 'on' : ''}" data-act="splitToggle" data-tip="${S.split ? 'Close Split View' : 'Split View'}" data-kbd="${isMac ? '⌘⇧\\' : ''}" title="${S.split ? 'Close Split View' : 'Split View'}">${icon('split', 18)}</button>
        <button class="pal ${S.ui.panel ? 'on' : ''}" data-act="panel" data-tip="Inspect & Aura Farming" data-kbd="${isMac ? '⌘I' : 'Ctrl+I'}" title="Inspect page & Aura Farming  ${isMac ? '⌘I' : ''}">${hasInspect ? `${sw ? `<span class="pal-cols">${sw.map(c => `<i style="background:${esc(c.hex)}"></i>`).join('')}</span>` : ''}${sw && topFace ? '<span class="pal-sep"></span>' : ''}${topFace ? `<span class="pal-type"><b>Aa</b>${esc(topFace.family)}</span>` : ''}` : `${icon('area', 16)}`}<em>${isMac ? '⌘I' : 'Inspect'}</em></button>
      </div>
      <span class="bar-sep" aria-hidden="true"></span>
      <div class="bar-group" aria-label="Browser destinations">
        <button class="libbtn ${internalOf(p.url) === 'library' ? 'on' : ''}" data-act="library" data-tip="Open Library" data-kbd="${isMac ? '⌘⇧O' : ''}" title="Library  ${isMac ? '⌘⇧O' : ''}">${icon('library', 16)}<span>Library</span></button>
        <div class="dock quiet" aria-label="Browser pages">
          <button class="key ${internalOf(p.url) === 'downloads' ? 'on' : ''}" data-act="downloads" data-tip="Downloads" data-kbd="${isMac ? '⌥⌘L' : ''}" title="Downloads  ${isMac ? '⌥⌘L' : ''}" aria-label="Downloads">${icon('download', 18)}${S.rt.downloads ? '<span class="badge"></span>' : ''}</button>
          <button class="key ${internalOf(p.url) === 'settings' ? 'on' : ''}" data-act="settings" data-tip="Extensions & Settings" data-kbd="${isMac ? '⌘,' : ''}" title="Extensions & Settings  ${isMac ? '⌘,' : ''}" aria-label="Extensions & Settings">${icon('gear', 18)}</button>
          <button class="key ${pop === 'moreMenu' ? 'on' : ''}" data-act="moreMenu" data-tip="Zoom, Help & More" title="Zoom, Help & More" aria-label="Zoom, Help & More">${icon('more', 18)}</button>
        </div>
      </div>
    </div>
    <div class="bartip" id="barTip" role="tooltip"></div>`;
  put($('#bar'), 'bar', h);
  if (findOn && p.find) $('#findCnt').textContent = p.find.text ? (p.find.matches ? `${p.find.active} of ${p.find.matches}` : 'No matches') : '';
}

// ---------- This page panel ----------
function faceUrl(f) {
  if (f.url && !/fontsinuse\.com\/search/i.test(f.url) && !/\.(woff2?|ttf|otf|eot)(\?|$)/i.test(f.url)) return f.url;
  if (/System/i.test(f.licence || '')) return '';
  if (/Google Fonts/i.test(f.licence || '')) return 'https://fonts.google.com/specimen/' + encodeURIComponent(f.family).replace(/%20/g, '+');
  return 'https://www.google.com/search?q=' + encodeURIComponent('"' + (f.family || '') + '" font typeface');
}
function renderMd(src) {
  const inline = (s) => esc(s)
    .replace(/`([^`]+)`/g, '<code class="md-code">$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  const lines = String(src || '').replace(/\r\n/g, '\n').split('\n');
  let out = '';
  let listType = null;
  let para = [];
  const flushPara = () => {
    if (para.length) { out += `<p class="md-p">${para.map(inline).join('<br>')}</p>`; para = []; }
  };
  const flushList = () => {
    if (listType) { out += `</${listType}>`; listType = null; }
  };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { flushPara(); flushList(); continue; }
    const h = /^#{1,3}\s+(.+)$/.exec(line);
    if (h) { flushPara(); flushList(); out += `<h4 class="md-h">${inline(h[1])}</h4>`; continue; }
    const ul = /^[*\-•]\s+(.+)$/.exec(line);
    if (ul) {
      flushPara();
      if (listType !== 'ul') { flushList(); listType = 'ul'; out += '<ul class="md-ul">'; }
      out += `<li>${inline(ul[1])}</li>`;
      continue;
    }
    const ol = /^\d+\.\s+(.+)$/.exec(line);
    if (ol) {
      flushPara();
      if (listType !== 'ol') { flushList(); listType = 'ol'; out += '<ol class="md-ol">'; }
      out += `<li>${inline(ol[1])}</li>`;
      continue;
    }
    flushList();
    para.push(line);
  }
  flushPara();
  flushList();
  return out;
}

function renderPanel() {
  const p = S.page || {};
  const look = p.look;
  const mode = S.ui.panelMode === 'aura' ? 'aura' : 'look';
  const a = S.rt && S.rt.aura;
  const msgs = (a && Array.isArray(a.messages) && a.messages.length)
    ? a.messages
    : (a && (a.result || a.error) ? [{ id: 'legacy', role: 'assistant', text: a.result || '', error: a.error || '', model: a.model || '' }] : []);
  const hd = `<div class="hd">
    <div class="ptabs" role="tablist">
      <button class="ptab ${mode === 'look' ? 'on' : ''}" data-act="panelMode" data-mode="look">Inspect</button>
      <button class="ptab ${mode === 'aura' ? 'on' : ''}" data-act="panelMode" data-mode="aura">${icon('planet', 13)}Aura Farming</button>
    </div>
    <div style="display:flex;align-items:center;gap:4px">
      ${mode === 'aura'
        ? (msgs.length ? `<button class="aura-mbtn" data-act="auraClear" title="Clear conversation">Clear</button>` : '')
        : `<button class="key ${(S.rt && (S.rt.picking || S.rt.pickedCode)) ? 'on' : ''}" data-act="pickElement" aria-pressed="${!!(S.rt && (S.rt.picking || S.rt.pickedCode))}" title="${(S.rt && (S.rt.picking || S.rt.pickedCode)) ? 'Exit element inspect (back to full page)' : 'Point at element on page'}" aria-label="Point at element on page">${icon('area', 15)}</button>`}
      <button class="key" data-act="panelClose" title="Close  ⌘I" aria-label="Close Inspect panel">${icon('x', 15)}</button>
    </div>
  </div>`;

  if (mode === 'aura') {
    const cur = (S.tabs || []).find(x => x.id === S.activeId) || {};
    const pageTitle = (a && a.title) || cur.title || p.title || 'Current page';
    const analysingBadge = (sm) => `<span class="aura-planet${sm ? ' sm' : ''}" aria-hidden="true">${icon('sparkles', sm ? 12 : 15)}</span>`;
    const thinkingBadge = () => `<span class="aura-think sm" aria-hidden="true">${icon('sparkles', 13)}</span>`;

    const ctxSummary = [
      look && look.faces && look.faces[0] ? look.faces[0].family : '',
      look && look.colours && look.colours[0] ? look.colours[0].hex : '',
      look && look.techTags && look.techTags.length ? look.techTags.slice(0, 2).join(' · ') : ''
    ].filter(Boolean).join(' · ') || 'Ready to analyze';
    const actionCards = `<div class="aura-actions-grid">
      <button class="aura-act-card" data-act="auraPrompt" data-q="Identify the visual style (e.g. Editorial Minimalism, Brutalist, Glassmorphic, Neomorphism), explain why the layout & typography work, and teach the key design vocabulary."><b>Style &amp; Vocabulary</b><span>Movement &amp; design terms</span></button>
      <button class="aura-act-card" data-act="auraPrompt" data-q="Deconstruct this website's layout grid, typographic scale, color hierarchy, and pacing."><b>Deconstruct design</b><span>Layout, grid &amp; type choices</span></button>
      <button class="aura-act-card" data-act="auraPrompt" data-q="List the 3 most important takeaways from this page."><b>Summarize page</b><span>Key takeaways in 3 bullets</span></button>
      <button class="aura-act-card" data-act="auraPrompt" data-q="Write a detailed prompt to recreate this website's visual style and illustration aesthetic."><b>Recreate prompt</b><span>Copy-ready build prompt</span></button>
    </div>`;

    let threadHtml = '';
    if (!msgs.length && !(a && a.loading)) {
      threadHtml = `<div class="aura-ctx-card">
        <div class="aura-planet-head">${analysingBadge(false)}<div style="min-width:0;flex:1"><b>${esc(pageTitle)}</b><small>${esc(ctxSummary)}</small></div><span class="aura-ctx-dot"></span></div>
        <p>Aura has read this page's layout, typography, and motion stack. Pick an analysis or ask anything below.</p>
      </div>${actionCards}`;
    } else {
      threadHtml = msgs.map((m, idx) => {
        if (m.role === 'user') {
          return `<div class="aura-msg user"><div class="aura-bubble">${esc(m.text)}</div></div>`;
        }
        const isLast = idx === msgs.length - 1;
        if (m.error) {
          return `<div class="aura-msg assistant">
            <div class="aura-meta">${analysingBadge(true)}<b>Aura</b>${m.model ? `<span>${esc(m.model)}</span>` : ''}</div>
            <div class="aerr">${esc(m.error)}</div>
            <div class="aura-mactions">
              <button class="aura-mbtn" data-act="auraRetry">Retry</button>
              <button class="aura-mbtn" data-act="aiSettings">AI Settings</button>
            </div>
          </div>`;
        }
        return `<div class="aura-msg assistant">
          <div class="aura-meta">${analysingBadge(true)}<b>Aura</b>${m.model ? `<span>${esc(m.model)}</span>` : ''}</div>
          <div class="aura-md">${renderMd(m.text)}</div>
          <div class="aura-mactions">
            <button class="aura-mbtn" data-act="auraCopy" data-idx="${idx}">${icon('copy', 11)}Copy</button>
            ${isLast ? `<button class="aura-mbtn" data-act="auraRetry">Retry</button>` : ''}
          </div>
        </div>`;
      }).join('');
      if (a && a.loading) {
        threadHtml += `<div class="aura-msg assistant thinking">
          <div class="aura-think-row">${thinkingBadge()}<div><b>Thinking…</b><small>Reading page &amp; conversation</small></div></div>
        </div>`;
      }
    }

    put($('#panel'), 'panel', `${hd}
      ${msgs.length ? `<div class="aura-top"><div class="aura-ctx"><span class="aura-ctx-dot"></span><span class="aura-ctx-title" title="${esc(pageTitle)}">${esc(pageTitle)}</span><span class="aura-ctx-tag">Page</span></div></div>` : ''}
      <div class="aura-thread">${threadHtml}</div>
      <form class="auraform aura-composer" id="auraForm">
        <input id="auraIn" placeholder="Ask a follow-up about this page…" aria-label="Ask Aura about this page" autocomplete="off" spellcheck="false">
        <div class="aura-comp-foot">
          <span class="aura-comp-ctx">@ Page</span>
          <button type="submit">Ask ⏎</button>
        </div>
      </form>`);
    const th = $('#panel .aura-thread');
    if (th) th.scrollTop = th.scrollHeight;
    return;
  }

  const picked = S.rt && S.rt.pickedCode;
  if (!look && !picked) {
    put($('#panel'), 'panel', `${hd}<div class="empty">${icon('drop', 22)}<b>Nothing to inspect yet</b><span>Open a website or point at an area on the page to inspect its colors and typography.</span><button class="btn" data-act="pickElement" data-mode="look">${icon('area', 14)}Point at area</button></div>`);
    return;
  }
  const st = (look && look.style) || {};
  const hay = `${(look && look.host) || ''} ${(look && look.title) || ''} ${(look && look.description) || ''}`.toLowerCase();
  const siteType = /awwwards|godly|dribbble|behance|siteinspire|mobbin/.test(hay) ? 'Design Showcase'
    : /fonts\.google|fontsinuse|type|foundry|redaction/.test(hay) ? 'Typography & Type'
    : /portfolio|digital designer|product designer|independent designer|personal site/.test(hay) ? 'Portfolio'
    : /github|vercel|stripe|linear|figma|docs|api/.test(hay) ? 'Product & Dev Tool'
    : /studio|agency|design|creative/.test(hay) ? 'Design Studio'
    : /blog|journal|magazine|news|editorial/.test(hay) ? 'Editorial'
    : 'Web Reference';
  const motionRaw = String((look && look.values && look.values.motion) || '').trim().toLowerCase();
  const motionText = (!motionRaw || motionRaw === 'still') ? 'Static' : motionRaw === 'subtle' ? 'Subtle' : (motionRaw === 'rich' || motionRaw === 'kinetic') ? 'Rich' : look.values.motion;
  const cleanReason = st.reason ? String(st.reason).replace(/\band still pacing\b/gi, 'and a calm static layout') : '';
  const groundHex = (look && look.colours && look.colours[0] && look.colours[0].hex) || '—';
  const radiiVal = (look && look.values && look.values.radius) || ((st.tags && st.tags.find(x => /px|radius|sharp/i.test(x))) || '0px');
  const measureVal = (look && look.values && look.values.measure) || 'Fluid';
  const bgHex = (look && look.colours && look.colours[0] && look.colours[0].hex) || '';
  const fgCol = (look && look.colours && look.colours.find(c => /text/i.test(c.role || ''))) || (look && look.colours && look.colours[1]);
  const fgHex = fgCol ? fgCol.hex : '';
  let contrastStr = '—';
  let contrastGood = false;
  if (/^#[0-9a-f]{6}$/i.test(bgHex) && /^#[0-9a-f]{6}$/i.test(fgHex)) {
    const lum = (hx) => [1, 3, 5].map(i => { const v = parseInt(hx.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    const [r1, g1, b1] = lum(bgHex), [r2, g2, b2] = lum(fgHex);
    const l1 = 0.2126 * r1 + 0.7152 * g1 + 0.0722 * b1;
    const l2 = 0.2126 * r2 + 0.7152 * g2 + 0.0722 * b2;
    const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    const grade = ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : 'Low';
    contrastGood = ratio >= 4.5;
    contrastStr = `${grade} ${ratio.toFixed(1)}:1`;
  }
  const hasCredits = !!(look && (look.madeBy || look.origin));
  const creditsHtml = hasCredits
    ? `<div class="insp-credits">
        ${look.madeBy ? `<div><label>Designer / Studio</label><b>${esc(look.madeBy)}</b></div>` : ''}
        ${look.origin ? `<div><label>Origin</label><b>${esc(look.origin)}</b></div>` : ''}
      </div>`
    : '';
  const stackTags = (look && Array.isArray(look.techTags) && look.techTags.length) ? look.techTags.slice(0, 4) : [];
  const stackHtml = stackTags.length
    ? `<div class="insp-stack"><span>Stack:</span>${stackTags.map(tg => `<em>${esc(tg)}</em>`).join('')}</div>`
    : '';
  const areaBanner = picked
    ? `<div class="insp-card">
        <div class="insp-card-hd"><span class="insp-card-title">${esc(picked.selector)}</span><span class="insp-card-sub">${picked.width} × ${picked.height}</span></div>
        <p class="insp-site-desc">Showing colors and typography from this pointed section.</p>
        <div class="insp-site-ft"><span>Pointed Area</span><button class="flink" data-act="clearPicked">Back to full page</button></div>
      </div>`
    : `<div class="insp-card">
        <div class="insp-site-hd">
          <div class="insp-site-ico">${icon('globe', 14)}</div>
          <div class="insp-site-meta">
            <div class="insp-site-top"><b>${esc((look && look.host) || st.name || 'Website')}</b><span class="insp-site-pill">${esc(siteType)}</span></div>
            <span class="insp-site-sub">${esc(st.name || 'Visual Style')}</span>
          </div>
        </div>
        ${cleanReason ? `<p class="insp-site-desc">${esc(cleanReason)}</p>` : ''}
        ${creditsHtml}
        <div class="insp-arch">
          <div><label>Contrast</label><b class="${contrastGood ? 'good' : ''}">${esc(contrastStr)}</b></div>
          <div><label>Measure</label><b>${esc(measureVal)}</b></div>
          <div><label>Radii</label><b>${esc(radiiVal)}</b></div>
        </div>
        ${stackHtml}
      </div>`;
  const rawCols = (picked && picked.areaColors && picked.areaColors.length) ? picked.areaColors : ((look && look.colours) || []);
  const rawFaces = (picked && picked.areaFonts && picked.areaFonts.length) ? picked.areaFonts : ((look && look.faces) || []);
  const colours = rawCols.map(c => `<button class="col" data-act="copy" data-text="${esc(c.hex)}" title="Copy ${esc(c.hex)}"><i style="background:${esc(c.hex)}"></i><b>${esc(c.hex.slice(1))}</b><span>${esc(c.role)}</span></button>`).join('');
  const faces = rawFaces.map(f => {
    const prof = f.profile || {};
    const link = (prof.url && !/fontsinuse\.com\/search/i.test(prof.url)) ? prof.url : faceUrl(f);
    const linkLabel = prof.sourceLabel || (/Google Fonts/i.test(f.licence || '') ? 'Google Fonts' : /Fontshare/i.test(f.licence || '') ? 'Fontshare' : /Fontsource/i.test(f.licence || '') ? 'Fontsource' : (prof.foundry || 'Find font'));
    const cls = prof.classification || 'Typeface';
    const isFree = !!(prof.free || /Google Fonts|Fontsource|Fontshare|Open source|System|free/i.test(f.licence || ''));
    const alts = (prof.freeAlternatives || []).filter(Boolean);
    const altHtml = alts.length && !isFree
      ? `<div class="falts"><span>Free alt:</span>${alts.map(a => { const nm = typeof a === 'string' ? a : a.name; const u = (typeof a === 'object' && a.url) ? a.url : `https://fonts.google.com/?query=${encodeURIComponent(nm)}`; return `<button class="flink" data-act="openUrl" data-url="${esc(u)}">${esc(nm)}</button>`; }).join('')}</div>`
      : '';
    return `<div class="face"><div class="fh"><span class="s" style="font-family:${esc(f.stack)};font-weight:${esc(f.weight)}">${esc(f.family)}</span>${link ? `<button class="flink" data-act="openUrl" data-url="${esc(link)}" title="Open ${esc(link)}">${esc(linkLabel)}${icon('ext', 11)}</button>` : ''}</div><div class="d"><span>${esc(f.role || 'Body')} · ${esc(cls)}</span><span>${esc(f.licence || '')}</span></div>${altHtml}</div>`;
  }).join('');
  put($('#panel'), 'panel', `${hd}
    <div class="body">
      ${areaBanner}
      <div class="insp-card">
        <div class="insp-card-hd"><span class="insp-card-title">Palette (${rawCols.length})</span><span class="insp-card-sub">Click swatch to copy</span></div>
        ${colours || '<span class="fempty">No colors sampled</span>'}
      </div>
      <div class="insp-card">
        <div class="insp-card-hd"><span class="insp-card-title">Typography (${rawFaces.length})</span><span class="insp-card-sub">Extracted</span></div>
        ${faces || '<span class="fempty">No text in area</span>'}
      </div>
    </div>
    <div class="act">${p.savedLook ? `<button class="btn pri" data-act="library">${icon('check', 15)}Saved to Library</button>` : `<button class="btn pri" data-act="save" data-kind="website">${icon('camera', 15)}Save Website</button>`}<button class="btn" data-act="copyCss">Copy CSS tokens</button></div>`);
}

// ---------- layout ----------
function layout() {
  const f = S.frame;
  const ui = S.ui;
  const isReveal = ui.sidebar === 'hidden' && !!(S.rt.revealSide || S.rt.hidingReveal) && ui.toolbar === false;
  document.documentElement.classList.toggle('reveal-live', !!(isReveal || (S.rt && S.rt.overlay)));
  const sideShown = ui.sidebar === 'full' || (ui.sidebar === 'hidden' && !!S.rt.revealSide);
  $('#side').classList.toggle('off', !sideShown);
  $('#side').classList.toggle('reveal', isReveal);
  $('#side').style.width = (ui.sidebar === 'full' && f.sideW) ? (f.sideW + 'px') : '';
  $('#strip').classList.toggle('off', ui.sidebar !== 'icons');
  const barShown = f.barH > 0;
  const bar = $('#bar');
  bar.classList.toggle('off', !barShown);
  let left = f.sideW;
  if (isMac && !S.full && (ui.sidebar === 'icons' || !f.sideW)) {
    left = Math.max(left, 78);
  }
  bar.style.left = left + 'px';
  bar.style.right = '0px';
  bar.classList.toggle('inset', !f.sideW || ui.sidebar !== 'full');
  const fr = $('#frame');
  const fl = f.left || f;
  Object.assign(fr.style, { left: fl.x + 'px', top: fl.y + 'px', width: fl.width + 'px', height: fl.height + 'px' });
  fr.classList.toggle('calm', fl.r === 0);
  fr.classList.toggle('split-focus', !!(S.split && S.page && S.split[0] === S.page.id));
  const fr2 = $('#frame2');
  const div = $('#splitDivider');
  if (f.right && f.divider) {
    fr2.classList.remove('off');
    div.classList.remove('off');
    Object.assign(fr2.style, { left: f.right.x + 'px', top: f.right.y + 'px', width: f.right.width + 'px', height: f.right.height + 'px' });
    fr2.classList.toggle('split-focus', !!(S.split && S.page && S.split[1] === S.page.id));
    Object.assign(div.style, { left: f.divider.x + 'px', top: f.divider.y + 'px', width: f.divider.width + 'px', height: f.divider.height + 'px' });
  } else {
    fr2.classList.add('off');
    div.classList.add('off');
  }
  const pn = $('#panel');
  pn.classList.toggle('off', !ui.panel);
  pn.style.top = (f.barH || 10) + 'px';
  $('#still').style.backgroundImage = S.rt.still ? `url(${S.rt.still})` : 'none';
  syncShade();
}

function render(s) {
  S = s;
  document.body.classList.toggle('mac', isMac);
  document.body.classList.toggle('full', !!(S && S.full));
  document.body.classList.toggle('notoolbar', S.ui.toolbar === false);
  document.body.classList.toggle('side-hidden', S.ui.sidebar === 'hidden');
  if (S && S.rt && S.rt.splitDragging === false && splitDrag) {
    splitDrag = false;
    document.body.classList.remove('split-dragging');
    const div = $('#splitDivider');
    if (div) div.classList.remove('drag');
  }
  applyTheme(S.theme);
  renderSide();
  if (S.ui.sidebar === 'icons') renderStrip();
  renderBar();
  if (S.ui.panel) renderPanel();
  layout();
  if (pop === 'spaceEd') renderSpaceEd();
  if (pop === 'moreMenu') renderMoreMenu();
}

const MODAL_SCRIM_POPS = new Set(['cmd', 'saveMenu', 'typeMenu', 'inspoMenu']);
function syncShade() {
  const on = !!(S && S.rt && S.rt.overlay && pop);
  const dim = on && MODAL_SCRIM_POPS.has(pop);
  document.querySelectorAll('.shade').forEach(el => {
    el.classList.toggle('on', on);
    el.classList.toggle('dim', dim);
  });
}

// ---------- popovers ----------
async function openPop(id) {
  if (pop === id) return closePop();
  if (pop) hidePop();
  pop = id;
  syncShade();
  if (id === 'saveMenu') renderSaveMenu();
  if (id === 'typeMenu') renderTypeMenu();
  if (id === 'nmenu') renderNMenu();
  if (id === 'inspoMenu') renderInspoMenu();
  if (id === 'moreMenu') renderMoreMenu();
  if (id === 'spaceEd') renderSpaceEd();
  const el = document.getElementById(id);
  const sideOpenW = (S.ui.sidebar === 'hidden' && S.rt && S.rt.revealSide) ? 294 : 262;
  if (id === 'nmenu' || id === 'spaceEd') {
    if (S.ui.sidebar === 'icons') {
      Object.assign(el.style, { left: '64px', bottom: '12px', right: 'auto', top: 'auto' });
    } else if (S.ui.sidebar === 'hidden' && !(S.rt && S.rt.revealSide)) {
      Object.assign(el.style, { left: '16px', bottom: '16px', right: 'auto', top: 'auto' });
    } else {
      Object.assign(el.style, { left: sideOpenW + 'px', bottom: '12px', right: 'auto', top: 'auto' });
    }
  }
  if (id === 'moreMenu') {
    if (S && S.ui && S.ui.toolbar === false) {
      if (S.ui.sidebar === 'hidden' && !(S.rt && S.rt.revealSide)) {
        Object.assign(el.style, { left: (isMac && !S.full ? 84 : 18) + 'px', top: '48px', right: 'auto', bottom: 'auto' });
      } else if (S.ui.sidebar === 'icons') {
        Object.assign(el.style, { left: '64px', bottom: '12px', right: 'auto', top: 'auto' });
      } else {
        Object.assign(el.style, { left: sideOpenW + 'px', bottom: '54px', right: 'auto', top: 'auto' });
      }
    } else {
      Object.assign(el.style, { right: '12px', top: ((S && S.frame && S.frame.barH) || 46) + 'px', left: 'auto', bottom: 'auto' });
    }
  }
  if (id === 'inspoMenu' || id === 'typeMenu') {
    Object.assign(el.style, { left: '50%', top: '50%', right: 'auto', bottom: 'auto', transform: 'translate(-50%, -50%)' });
  }
  await act('overlay', { on: true });
  el.classList.add('on');
  layout();
  if (id === 'cmd') { const i = $('#cmdIn'); i.focus(); i.select(); }
  if (id === 'spaceEd') { const i = $('#spName'); if (i) { i.focus(); i.select(); } }
  if (['saveMenu', 'nmenu', 'moreMenu'].includes(id)) {
    const mrows = [...el.querySelectorAll('button.mrow')];
    const btns = mrows.length ? mrows : [...el.querySelectorAll('button')];
    btns.forEach((b, idx) => b.classList.toggle('on', idx === 0));
    if (btns[0]) requestAnimationFrame(() => btns[0].focus());
  }
  if (id === 'typeMenu') {
    const b = $('#tmSaveBtn');
    if (b) requestAnimationFrame(() => b.focus());
  }
  if (id === 'inspoMenu') { const b = el.querySelector('.orbit-rand-btn'); if (b) b.focus(); }
}
function hidePop() { if (pop) document.getElementById(pop).classList.remove('on'); }
function closePop(keepOverlay) {
  if (!pop) return;
  hidePop();
  pop = null;
  ed = null;
  syncShade();
  if (!keepOverlay) act('overlay', { on: false });
  renderSide();
}

let typeMenuData = { faces: [], host: '' }, typeMenuFilter = 'web';
function prettyFontName(fam) {
  const s = String(fam || '').trim();
  if (!s) return 'Sans-serif';
  return s === s.toLowerCase() ? s.replace(/\b\w/g, c => c.toUpperCase()) : s;
}
function syncTypeMenuCount() {
  const chks = [...document.querySelectorAll('#typeMenu .tm-chk')];
  const n = chks.filter(c => c.checked).length;
  const btn = $('#tmSaveBtn');
  if (btn) {
    btn.disabled = n === 0;
    btn.textContent = n ? `Save selected (${n})` : 'Select fonts';
  }
  chks.forEach(c => { const r = c.closest('.tm-row'); if (r) r.classList.toggle('on', c.checked); });
  const bAll = $('#tmAllBtn'), bWeb = $('#tmWebBtn');
  if (bAll) bAll.classList.toggle('on', typeMenuFilter === 'all');
  if (bWeb) bWeb.classList.toggle('on', typeMenuFilter === 'web');
}
document.addEventListener('change', (e) => {
  if (e.target && e.target.classList && e.target.classList.contains('tm-chk')) {
    typeMenuFilter = 'custom';
    syncTypeMenuCount();
  }
});
function renderTypeMenu() {
  const faces = typeMenuData.faces || [];
  const hasWeb = faces.some(f => !/^System$/i.test(f.licence || ''));
  typeMenuFilter = hasWeb ? 'web' : 'all';
  const rows = faces.map((f, idx) => {
    const checked = hasWeb ? !/^System$/i.test(f.licence || '') : idx === 0;
    const prof = f.profile || {};
    const displayName = prettyFontName(prof.family || f.family);
    const metaParts = [f.role, f.weight, f.size, f.sample ? `“${f.sample}”` : ''].filter(Boolean);
    const badge = (prof.sourceLabel && prof.sourceLabel !== 'Find font') ? prof.sourceLabel : (f.licence || 'Web font');
    return `<label class="tm-row ${checked ? 'on' : ''}">
      <input type="checkbox" class="tm-chk" data-fam="${esc(f.family)}" ${checked ? 'checked' : ''}>
      <span class="tm-box" aria-hidden="true"><svg viewBox="0 0 16 16" fill="none"><path d="M3.5 8.5L6.5 11.5L12.5 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
      <span class="tm-info">
        <span class="tm-fam" style="font-family:${esc(f.stack || f.family)};font-weight:${esc(f.weight || 500)}">${esc(displayName)}</span>
        <span class="tm-meta">${esc(metaParts.join(' · '))}</span>
      </span>
      <span class="tm-badge">${esc(badge)}</span>
    </label>`;
  }).join('');
  $('#typeMenu').innerHTML = `
    <div class="tm-hd">
      <div class="tm-title">
        <b>Typography on ${esc(typeMenuData.host || 'this page')}</b>
        <span>${faces.length} ${faces.length === 1 ? 'typeface' : 'typefaces'} detected · Choose which to save</span>
      </div>
      <div class="tm-quick">
        <button type="button" class="tm-qbtn" id="tmAllBtn" data-act="tmAll">All</button>
        <button type="button" class="tm-qbtn on" id="tmWebBtn" data-act="tmWeb">Webfonts</button>
      </div>
    </div>
    <div class="tm-list">${rows || '<span class="fempty">No fonts detected on this page.</span>'}</div>
    <div class="tm-ft">
      <button type="button" class="tm-btn" data-act="tmPick">${icon('type', 13)}Pick on page</button>
      <div style="display:flex;gap:8px">
        <button type="button" class="tm-btn ghost" data-act="tmCancel">Cancel</button>
        <button type="button" class="tm-btn pri" id="tmSaveBtn" data-act="tmSave">Save selected</button>
      </div>
    </div>`;
  syncTypeMenuCount();
}

function renderSaveMenu() {
  const r = (idx, kind, ic, b, s, k) => `<button class="mrow" data-act="save" data-kind="${kind}" data-num="${idx}"><span class="ic">${icon(ic, 15)}</span><span><b>${b}</b><small>${s}</small></span><kbd>${idx}${k ? ' · ' + k : ''}</kbd></button>`;
  $('#saveMenu').innerHTML = `<div class="shdr"><b>Save to Library</b><span>Press 1–6 or click</span></div>` +
    r(1, 'website', 'globe', 'Website', 'Category, studio, style summary, typography & colors', isMac ? '⌘⇧S' : '') +
    r(2, 'illustration', 'sparkles', 'Illustration', 'Pick an SVG, artwork or 3D graphic + AI style tags', isMac ? '⌥⌘G' : '') +
    r(3, 'image', 'image', 'Image', 'Save any photo or image from the page', '') +
    '<hr>' +
    r(4, 'type', 'type', 'Typeface', 'Save font family, origin, usage & pairings', isMac ? '⌥⌘T' : '') +
    r(5, 'colour', 'drop', 'Color', 'Eyedropper swatch + complementary pair', isMac ? '⌥⌘C' : '') +
    r(6, 'area', 'area', 'Area snapshot', 'Drag-capture a visual snapshot', isMac ? '⌘⇧A' : '');
}
function renderNMenu() {
  const r = (a, ic, b, k) => `<button class="mrow simple" data-act="run" data-action="${a}"><span class="ic">${icon(ic, 16)}</span><span><b>${b}</b></span>${k ? `<kbd>${k}</kbd>` : ''}</button>`;
  $('#nmenu').innerHTML = r('cmd:newtab', 'plus', 'New tab', '⌘T') + r('cmd:newfolder', 'folder', 'New folder', '') + r('newspace', 'star', 'New Space', '⌘⇧N') + '<hr>' +
    r('open:aura://library/', 'library', 'Library', '⌘⇧O') + r('open:aura://history/', 'clock', 'History', '⌘Y') + r('open:aura://downloads/', 'download', 'Downloads', '⌥⌘L') + r('open:aura://settings/', 'gear', 'Settings', '⌘,');
}
const INSPO_SITES = [
  { name: 'Muzli', tag: 'Visuals & Feed', url: 'https://me.muz.li/', logo: 'https://me.muz.li/icon.png?v=12' },
  { name: 'Designer Daily', tag: 'Daily Briefing', url: 'https://app.designerdailyreport.com/', logo: 'https://app.designerdailyreport.com/favicon.png' },
  { name: 'Sidebar', tag: 'Design Articles', url: 'https://sidebar.io/', logo: 'https://sidebar.io/img/sidebar_favicon.svg' },
  { name: 'The FWA', tag: 'Cutting-Edge Web', url: 'https://thefwa.com/', logo: 'https://thefwa.com/favicon.svg' },
  { name: 'Awwwards', tag: 'Site of the Day', url: 'https://www.awwwards.com/', logo: 'https://www.awwwards.com/apple-touch-icon.png' },
  { name: 'Seesaw', tag: 'Curated Sites', url: 'https://www.seesaw.website/', logo: 'https://www.seesaw.website/favicon.ico' },
  { name: 'Recent.design', tag: 'Fresh Web Picks', url: 'https://recent.design/', logo: 'https://recent.design/favicon.svg', lightBg: true },
  { name: 'Abduzeedo', tag: 'Branding & Craft', url: 'https://abduzeedo.com/tags/branding', logo: 'https://abduzeedo.com/favicon-32x32.png' },
  { name: 'One Page Love', tag: 'Landing Pages', url: 'https://onepagelove.com/inspiration', logo: 'https://onepagelove.com/wp-content/themes/onepagelove/frontend/img/favicon/favicon-32x32.png' },
  { name: 'SiteSee', tag: 'Clean Web Gallery', url: 'https://sitesee.co/', logo: 'https://sitesee.co/apple-touch-icon.png' },
  { name: 'Godly', tag: 'Web & Motion', url: 'https://godly.website/', logo: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%230B0B0D'/%3E%3Cellipse cx='16' cy='7.5' rx='6.5' ry='2.1' fill='none' stroke='%23FFFFFF' stroke-width='1.7'/%3E%3Cpath d='M21.2 14.2a5.8 5.8 0 1 0 0 8.2V18h-4.8v2.2h2.4v1.3a3.6 3.6 0 1 1 0-5.4l1.7-1.6a5.8 5.8 0 0 0 .7-.3Z' fill='%23FFFFFF'/%3E%3C/svg%3E" },
  { name: '60fps.design', tag: 'Micro-interactions', url: 'https://60fps.design/', logo: 'https://framerusercontent.com/images/MH0qBokQNWpSkheyfyMq1iiHdM.png' },
  { name: 'Fontshare', tag: 'Free Typefaces', url: 'https://www.fontshare.com/', logo: 'https://www.fontshare.com/static/favicon.png' }
];
function renderInspoMenu() {
  const radius = 208;
  const ringTiles = INSPO_SITES.map((s, i) => {
    const angle = (i / INSPO_SITES.length) * Math.PI * 2 - Math.PI / 2;
    const tx = Math.round(Math.cos(angle) * radius) + 'px';
    const ty = Math.round(Math.sin(angle) * radius) + 'px';
    return `<button type="button" class="orbit-bub" data-act="openUrl" data-url="${esc(s.url)}" data-name="${esc(s.name)}" style="--tx:${tx};--ty:${ty}" aria-label="${esc(s.name)} — ${esc(s.tag)}"><span class="orbit-bub-in"><img src="${esc(s.logo)}" alt="${esc(s.name)}" width="32" height="32"${s.lightBg ? ' class="on-light"' : ''}></span></button>`;
  }).join('');
  $('#inspoMenu').innerHTML = `<div class="inspo-modal">
    <div class="orbit-stage">
      <div class="orbit-center-copy">
        <button type="button" class="orbit-rand-btn" data-act="inspoRandom">Pick randomly</button>
      </div>
      <div class="orbit-ring-wrap">${ringTiles}</div>
    </div>
  </div>`;
}
function renderMoreMenu() {
  const ts = (S && S.ui && S.ui.textSize) || 'sleek';
  const curTheme = (S && S.ui && S.ui.theme) || 'system';
  const isLight = (S && S.theme && typeof S.theme.light === 'boolean') ? S.theme.light : document.body.classList.contains('lightmode');
  const resolvedMode = isLight ? 'light' : 'dark';
  const noBar = S && S.ui && S.ui.toolbar === false;
  const r = (a, ic, b, k) => `<button class="mrow simple" data-act="${a}"><span class="ic">${icon(ic, 16)}</span><span><b>${b}</b></span>${k ? `<kbd>${k}</kbd>` : ''}</button>`;
  const tsBtn = (v, label) => `<button class="zopt ${ts === v ? 'on' : ''}" data-act="textSize" data-v="${v}">${label}</button>`;
  const thBtn = (v, label, ic) => `<button class="zopt ${curTheme === v ? 'on' : ''}" data-act="themeMode" data-v="${v}">${ic ? icon(ic, 11) : ''}${label}</button>`;
  $('#moreMenu').innerHTML = `<div class="zoom-row"><span class="ic">${icon('type', 15)}</span><b>Text size</b>
    <div class="zoom-ctrls">${tsBtn('sleek', 'Sleek')}${tsBtn('normal', 'Normal')}${tsBtn('large', 'Bumped Up')}</div></div>
    <div class="zoom-row"><span class="ic">${icon(resolvedMode === 'light' ? 'sun' : 'moon', 15)}</span><b>Theme</b>
    <div class="zoom-ctrls">${thBtn('light', 'Light', 'sun')}${thBtn('dark', 'Dark', 'moon')}${thBtn('system', 'Auto', '')}</div></div><hr>` +
    r('toggleToolbar', 'sidebar', noBar ? 'Show Top Toolbar' : 'Hide Top Toolbar', isMac ? '⌥⌘B' : 'Alt+Ctrl+B') +
    r('findOpen', 'search', 'Find in page…', isMac ? '⌘F' : 'Ctrl+F') +
    r('print', 'camera', 'Print…', isMac ? '⌘P' : 'Ctrl+P') +
    r('devtools', 'code', 'Developer Tools', isMac ? '⌥⌘I' : 'F12');
}

// Create or edit a Space: name, icon, colour and tint. Editing previews live.
function startSpaceEd(id) {
  const sp = id && S.spaces.find(s => s.id === id);
  ed = sp ? { mode: 'edit', id: sp.id, name: sp.name, icon: sp.icon, color: sp.color, tint: sp.tint ?? 24 } : { mode: 'create', name: '', icon: 'star', color: 'green', tint: 24 };
  openPop('spaceEd');
}
const COLOUR_HEX = { graphite: '#9EB8D9', red: '#E5534B', orange: '#F0883E', yellow: '#E3B341', green: '#3FB950', teal: '#39C5BB', blue: '#6CA6F5', slate: '#8B9BB4' };
function renderSpaceEd() {
  if (!ed) return;
  const el = $('#spaceEd');
  const focused = document.activeElement && document.activeElement.id;
  el.innerHTML = `<h3>${ed.mode === 'create' ? 'New Space' : 'Edit Space'}</h3>
    <p class="lead">${ed.mode === 'create' ? 'A Space keeps its own tabs, logins and theme, like a separate account.' : 'Changes show in the window as you make them.'}</p>
    <label class="name"><span class="ib">${icon(ed.icon, 16)}</span><input id="spName" value="${esc(ed.name)}" placeholder="Name it, for example Clients" maxlength="40" spellcheck="false"></label>
    <div class="igrid">${(S.icons || []).map(i => `<button class="cell ${ed.icon === i ? 'on' : ''}" data-act="edIcon" data-v="${i}" title="${i}">${icon(i, 16)}</button>`).join('')}</div>
    <div class="cols">${(S.colours || []).map(c => `<button class="chip ${ed.color === c ? 'on' : ''}" data-act="edColour" data-v="${c}"><i style="background:${COLOUR_HEX[c]}"></i>${c[0].toUpperCase() + c.slice(1)}</button>`).join('')}</div>
    ${ed.color !== 'graphite' ? `<label class="tint">Tint<input type="range" id="spTint" min="0" max="100" value="${ed.tint}"><b>${ed.tint}</b></label>` : ''}
    <button class="cbtn" data-act="edDone" ${ed.name.trim() ? '' : 'disabled'}>${ed.mode === 'create' ? 'Create Space' : 'Done'}</button>
    <button class="cancel" data-act="edCancel">${ed.mode === 'create' ? 'Cancel' : 'Close'}</button>`;
  if (focused === 'spName') { const i = $('#spName'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
}
function edLive() { if (ed && ed.mode === 'edit') act('spaceUpdate', { id: ed.id, name: ed.name || 'Space', icon: ed.icon, color: ed.color, tint: ed.tint }); }

// ---------- command bar ----------
function openCmd(mode) {
  cmdMode = mode;
  const i = $('#cmdIn');
  const p = S.page;
  i.value = mode === 'address' && p && !internalOf(p.url) ? p.url : '';
  i.placeholder = mode === 'address' ? 'Enter an address or search' : 'Search, enter an address, or describe a save';
  $('#cmdIc').innerHTML = icon('search', 18);
  queryCmd();
  openPop('cmd');
}
async function queryCmd() {
  const q = $('#cmdIn').value;
  const seq = ++cmdSeq;
  const isUneditedUrl = !!(cmdMode === 'address' && S.page && q && q === S.page.url);
  const res = await act('commands', { q: isUneditedUrl ? '' : q });
  if (seq !== cmdSeq) return;
  cmdItems = res || [];
  cmdSel = isUneditedUrl ? -1 : 0;
  drawCmd();
}
function drawCmd() {
  let h = '', g = null;
  cmdItems.forEach((r, i) => {
    if (r.group !== g) { g = r.group; if (g !== 'Go') h += `<div class="grp">${esc(g)}</div>`; }
    let t;
    if (r.kind === 'save') t = r.thumb ? `<span class="t" style="background-image:url('${esc(r.thumb)}')"></span>` : `<span class="t" style="background:${esc(r.colour || 'var(--body)')}"></span>`;
    else if (r.kind === 'tab') t = `<span class="t">${fav({ url: r.sub.startsWith('aura') ? r.sub : 'https://' + r.sub, fav: r.fav })}</span>`;
    else if (r.kind === 'cmd') t = `<span class="t">${icon('chevr', 15)}</span>`;
    else t = `<span class="t">${icon(r.kind === 'search' ? 'search' : 'globe', 15)}</span>`;
    h += `<button class="res ${i === cmdSel ? 'on' : ''}" data-act="cmdPick" data-i="${i}">${t}<span class="trunc"><b class="trunc">${esc(r.title)}</b><small class="trunc">${esc(r.sub || '')}</small></span><kbd>${esc(r.key || (r.kind === 'tab' ? 'Switch' : i === cmdSel ? '⏎' : ''))}</kbd></button>`;
  });
  $('#cmdRes').innerHTML = h;
  const on = $('#cmdRes .res.on');
  if (on) on.scrollIntoView({ block: 'nearest' });
}
function pickCmd(i, newTab) {
  const r = i >= 0 ? cmdItems[i] : null;
  if (!r) {
    const raw = ($('#cmdIn') && $('#cmdIn').value || '').trim();
    if (!raw) return;
    closePop();
    const inPlace = cmdMode === 'address' || (S.page && internalOf(S.page.url) === 'newtab');
    return act('navigate', { url: raw, newTab: newTab ? inPlace : !inPlace });
  }
  closePop();
  if (r.kind === 'tab') return act('activate', { id: r.id });
  if (r.kind === 'save') return act('internal', { page: 'library', hash: '#' + r.id });
  if (r.kind === 'cmd') return runAction(r.action);
  const inPlace = cmdMode === 'address' || (S.page && internalOf(S.page.url) === 'newtab');
  act('navigate', { url: r.url, newTab: newTab ? inPlace : !inPlace });
}

function runAction(a) {
  if (!a) return;
  if (a === 'cmd') return openCmd('find');
  if (a === 'newspace') { closePop(true); return startSpaceEd(); }
  if (a.startsWith('ui:')) { const [, k, v] = a.split(':'); closePop(); return act('ui', { [k]: v }); }
  closePop();
  act('run', { action: a });
}

// ---------- find ----------
function openFind() {
  findOn = true;
  renderBar();
  const i = $('#findIn');
  const p = S.page;
  if (p && p.find && p.find.text) i.value = p.find.text;
  i.focus(); i.select();
}
function stopFind() { findOn = false; act('findStop'); renderBar(); }

// ---------- events ----------
document.addEventListener('mouseover', (e) => {
  const b = e.target.closest('[data-inspo-cap]');
  const cap = $('#inspoOrbitCap');
  if (b && cap) cap.textContent = b.dataset.inspoCap;
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (pop && !e.target.closest('.pop') && !(b && ['saveMenu', 'nmenu', 'moreMenu', 'inspoMenu'].includes(b.dataset.act))) { closePop(); if (!b) return; }
  if (!b) return;
  const a = b.dataset.act, id = b.dataset.id;
  switch (a) {
    case 'activate': act('activate', { id }); break;
    case 'close': act('close', { id }); break;
    case 'sleep': act('tabMenu', { id }); break;
    case 'newtab': act('newTab', {}); break;
    case 'space': act('space', { id }); break;
    case 'folder': if (!e.target.closest('input')) { const f = S.folders.find(x => x.id === id); if (f) act('folderUpdate', { id, open: !f.open }); } break;
    case 'library': act('internal', { page: 'library' }); break;
    case 'history': act('internal', { page: 'history' }); break;
    case 'openUrl': if (b.dataset.url) { act('navigate', { url: b.dataset.url, newTab: true }); closePop(); } break;
    case 'downloads': act('internal', { page: 'downloads' }); break;
    case 'settings': act('internal', { page: 'settings' }); closePop(); break;
    case 'aiSettings': act('internal', { page: 'settings', hash: '#ai' }); closePop(); break;
    case 'shortcuts': act('internal', { page: 'settings', hash: '#shortcuts' }); closePop(); break;
    case 'welcome': act('internal', { page: 'welcome' }); closePop(); break;
    case 'about': act('internal', { page: 'settings', hash: '#about' }); closePop(); break;
    case 'feedback': act('internal', { page: 'settings', hash: '#feedback' }); closePop(); break;
    case 'moreMenu': openPop('moreMenu'); break;
    case 'inspoMenu': openPop('inspoMenu'); break;
    case 'closeInspo': closePop(); break;
    case 'tmAll':
      typeMenuFilter = 'all';
      document.querySelectorAll('#typeMenu .tm-chk').forEach(c => { c.checked = true; });
      syncTypeMenuCount();
      break;
    case 'tmWeb': {
      typeMenuFilter = 'web';
      const faces = typeMenuData.faces || [];
      document.querySelectorAll('#typeMenu .tm-chk').forEach((c, i) => {
        c.checked = !/^System$/i.test((faces[i] && faces[i].licence) || '');
      });
      syncTypeMenuCount();
      break;
    }
    case 'tmCancel': closePop(); break;
    case 'tmPick': closePop(); act('pickType', {}); break;
    case 'tmSave': {
      const families = [...document.querySelectorAll('#typeMenu .tm-chk:checked')].map(c => c.dataset.fam).filter(Boolean);
      if (!families.length) break;
      closePop();
      act('saveTypes', { families });
      break;
    }
    case 'inspoRandom': {
      const pick = INSPO_SITES[Math.floor(Math.random() * INSPO_SITES.length)];
      if (pick) act('navigate', { url: pick.url, newTab: true });
      closePop();
      break;
    }
    case 'textSize': {
      const v = b.dataset.v || 'sleek';
      act('ui', { textSize: v });
      if (S && S.ui) { S.ui.textSize = v; renderMoreMenu(); }
      break;
    }
    case 'themeMode': {
      const v = b.dataset.v || 'system';
      act('ui', { theme: v });
      if (S && S.ui) { S.ui.theme = v; renderMoreMenu(); }
      break;
    }
    case 'zoomIn': act('zoom', { delta: 0.5 }); break;
    case 'zoomOut': act('zoom', { delta: -0.5 }); break;
    case 'zoomReset': act('zoom', { delta: 0 }); break;
    case 'fullscreen': act('fullscreen'); closePop(); break;
    case 'print': closePop(); act('print'); break;
    case 'findOpen': closePop(); act('findOpen'); break;
    case 'devtools': closePop(); act('devtools'); break;
    case 'toggleToolbar': act('ui', { toolbar: S.ui.toolbar === false }); closePop(); break;
    case 'back': act('back'); break;
    case 'forward': act('forward'); break;
    case 'reload': act('reload'); break;
    case 'address': if (S.rt && S.rt.flash && !S.rt.flash.pw) act('unflash'); openCmd('address'); break;
    case 'panel':
      act('ui', (S.ui.panel && S.ui.panelMode !== 'aura') ? { panel: false } : { panel: true, panelMode: 'look' });
      break;
    case 'panelClose': act('ui', { panel: false }); break;
    case 'panelMode': act('ui', { panel: true, panelMode: b.dataset.mode }); break;
    case 'auraPanel':
      if (S.ui.panel && S.ui.panelMode === 'aura') act('ui', { panel: false });
      else act('auraFarm', { question: '' });
      break;
    case 'auraPrompt': act('auraFarm', { question: b.dataset.q || '' }); break;
    case 'auraClear': act('auraClear'); break;
    case 'auraRetry': act('auraRetry'); break;
    case 'auraCopy': {
      const m = S.rt && S.rt.aura && Array.isArray(S.rt.aura.messages) && S.rt.aura.messages[Number(b.dataset.idx)];
      if (m && m.text) {
        act('copy', { text: m.text });
        const orig = b.innerHTML;
        b.textContent = 'Copied';
        setTimeout(() => { b.innerHTML = orig; }, 1200);
      }
      break;
    }
    case 'auraSel': if (S.rt.aura && S.rt.aura.text) act('auraSelection', { action: b.dataset.sact, text: S.rt.aura.text }); break;
    case 'splitToggle': act('splitToggle'); break;
    case 'pickElement':
      b.blur();
      if (S.rt && (S.rt.picking || S.rt.pickedCode)) act('clearPicked');
      else act('pickElement', { mode: b.dataset.mode || 'look' });
      break;
    case 'clearPicked': act('clearPicked'); break;
    case 'splitPreset': {
      if (!S || !S.frame || !S.frame.left || !S.frame.right) break;
      const avail = S.frame.left.width + S.frame.right.width;
      const w = b.dataset.w;
      const ratio = w === 'half' ? 0.5 : Math.max(0.1, Math.min(0.9, (avail - Number(w)) / avail));
      act('splitRatio', { ratio });
      break;
    }
    case 'save': closePop(); act('save', { kind: b.dataset.kind }); break;
    case 'saveMenu': openPop('saveMenu'); break;
    case 'cycleSidebar': cycleSidebar(); break;
    case 'nmenu': openPop('nmenu'); break;
    case 'run': runAction(b.dataset.action); break;
    case 'copy': act('copy', { text: b.dataset.text }); { const s = document.createElement('small'); s.textContent = 'Copied'; b.querySelector('small') || b.appendChild(s); setTimeout(() => s.remove(), 1200); } break;
    case 'copyCss': act('copyCss'); break;
    case 'findNext': act('find', { text: $('#findIn').value, forward: true }); break;
    case 'findPrev': act('find', { text: $('#findIn').value, forward: false }); break;
    case 'findStop': stopFind(); break;
    case 'cmdPick': pickCmd(Number(b.dataset.i), e.metaKey); break;
    case 'pwSave': act('pwSave', S.rt.flash.pw); break;
    case 'pwNever': act('pwNever', { origin: S.rt.flash.pw.origin }); break;
    case 'unflash': act('unflash'); break;
    case 'edIcon': ed.icon = b.dataset.v; renderSpaceEd(); edLive(); break;
    case 'edColour': ed.color = b.dataset.v; renderSpaceEd(); edLive(); break;
    case 'edDone':
      if (ed.mode === 'create') act('spaceCreate', { name: ed.name.trim(), icon: ed.icon, color: ed.color, tint: ed.tint });
      else edLive();
      closePop(); break;
    case 'edCancel': closePop(); break;
  }
});
document.addEventListener('contextmenu', (e) => {
  const row = e.target.closest('[data-id]');
  if (!row) return;
  e.preventDefault();
  if (row.dataset.act === 'space') return act('menuSpace', { id: row.dataset.id });
  if (row.dataset.folderRow || row.dataset.act === 'folder') return act('folderMenu', { id: row.dataset.id || row.dataset.folderRow });
  act('tabMenu', { id: row.dataset.id });
});
document.addEventListener('auxclick', (e) => {
  if (e.button !== 1) return;
  const row = e.target.closest('.row[data-where=today]');
  if (row) act('close', { id: row.dataset.id });
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'cmdIn') queryCmd();
  if (e.target.id === 'findIn') act('find', { text: e.target.value });
  if (e.target.id === 'spName') { ed.name = e.target.value; const btn = document.querySelector('#spaceEd .cbtn'); btn.disabled = !ed.name.trim(); edLive(); }
  if (e.target.id === 'spTint') { ed.tint = Number(e.target.value); e.target.nextElementSibling.textContent = ed.tint; edLive(); }
});
document.addEventListener('keydown', (e) => {
  const t = e.target;
  if (t.id === 'cmdIn') {
    if (e.key === 'ArrowDown' || (e.key === 'Tab' && !e.shiftKey)) { e.preventDefault(); cmdSel = cmdSel < 0 ? 0 : Math.min(cmdItems.length - 1, cmdSel + 1); drawCmd(); }
    else if (e.key === 'ArrowUp' || (e.key === 'Tab' && e.shiftKey)) { e.preventDefault(); cmdSel = Math.max(0, cmdSel - 1); drawCmd(); }
    else if (e.key === 'Enter') { e.preventDefault(); pickCmd(cmdSel, e.metaKey || e.ctrlKey); }
    else if (e.key === 'Escape') { e.preventDefault(); closePop(); }
    return;
  }
  if (t.id === 'findIn') {
    if (e.key === 'Enter') { e.preventDefault(); act('find', { text: t.value, forward: !e.shiftKey }); }
    else if (e.key === 'Escape') { e.preventDefault(); stopFind(); }
    return;
  }
  if (t.classList && t.classList.contains('frename')) {
    if (e.key === 'Enter') { e.preventDefault(); act('folderUpdate', { id: t.dataset.id, name: t.value }); }
    else if (e.key === 'Escape') { e.preventDefault(); act('folderUpdate', { id: t.dataset.id, name: t.defaultValue }); }
    return;
  }
  if (t.id === 'well' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); t.click(); return; }
  if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'i') { e.preventDefault(); openPop('inspoMenu'); return; }
  if (e.key === 'Escape' && pop) { e.preventDefault(); closePop(); return; }
  if (e.key === 'Escape' && !pop && !findOn && ((S.rt && S.rt.picking) || (S.ui && S.ui.panel))) { e.preventDefault(); act('closeInspect'); return; }
  if (pop === 'saveMenu' && /^[1-6]$/.test(e.key)) {
    e.preventDefault();
    const btn = document.querySelector(`#saveMenu button[data-num="${e.key}"]`);
    if (btn) btn.click();
    return;
  }
  if (pop && ['saveMenu', 'nmenu', 'moreMenu'].includes(pop)) {
    const mrows = [...document.querySelectorAll('#' + pop + ' button.mrow')];
    const items = mrows.length ? mrows : [...document.querySelectorAll('#' + pop + ' button')];
    if (items.length) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Tab') {
        e.preventDefault();
        const curIdx = Math.max(items.indexOf(document.activeElement), items.findIndex(b => b.classList.contains('on')));
        const delta = (e.key === 'ArrowUp' || (e.key === 'Tab' && e.shiftKey)) ? -1 : 1;
        const nextIdx = (Math.max(0, curIdx) + delta + items.length) % items.length;
        items.forEach((b, idx) => b.classList.toggle('on', idx === nextIdx));
        items[nextIdx].focus();
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        const activeBtn = (document.activeElement && document.activeElement.closest('#' + pop + ' button')) || document.querySelector('#' + pop + ' button.mrow.on') || items[0];
        if (activeBtn) activeBtn.click();
        return;
      }
    }
  }
});
document.addEventListener('focusout', (e) => {
  if (e.target.classList && e.target.classList.contains('frename')) act('folderUpdate', { id: e.target.dataset.id, name: e.target.value });
});

// Drag tabs between pins, folders and Today.
document.addEventListener('dragstart', (e) => {
  const el = e.target.closest('[data-id][draggable]');
  if (!el) return;
  dragId = el.dataset.id;
  el.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', dragId);
});
document.addEventListener('dragend', () => { dragId = null; clearDrop(); document.querySelectorAll('.dragging').forEach(x => x.classList.remove('dragging')); });
function clearDrop() { document.querySelectorAll('.dropbefore,.dropafter,.drop').forEach(x => x.classList.remove('dropbefore', 'dropafter', 'drop')); }
function dropTarget(e) {
  const row = e.target.closest('.row[data-id]');
  if (row && row.dataset.id !== dragId) {
    const r = row.getBoundingClientRect();
    const after = e.clientY > r.top + r.height / 2;
    const where = row.dataset.where, folderId = row.dataset.folder;
    const list = where === 'today' ? S.today : (S.folders.find(f => f.id === folderId) || { items: [] }).items;
    let index = list.findIndex(x => x.id === row.dataset.id) + (after ? 1 : 0);
    return { el: row, cls: after ? 'dropafter' : 'dropbefore', to: { where, folderId, index } };
  }
  const pin = e.target.closest('.pin[data-id], .pinhint, #pins');
  if (pin) {
    let index = S.pins.length;
    const p = e.target.closest('.pin[data-id]');
    if (p) { const i = S.pins.findIndex(x => x.id === p.dataset.id); const r = p.getBoundingClientRect(); index = i + (e.clientX > r.left + r.width / 2 ? 1 : 0); }
    return { el: $('#pins'), cls: 'drop', to: { where: 'pins', index } };
  }
  const fr = e.target.closest('[data-folder-row]');
  if (fr) return { el: fr, cls: 'drop', to: { where: 'folder', folderId: fr.dataset.folderRow } };
  const kids = e.target.closest('.fkids');
  if (kids) return { el: kids, cls: 'drop', to: { where: 'folder', folderId: kids.dataset.folder } };
  const today = e.target.closest('.today');
  if (today) return { el: today, cls: 'drop', to: { where: 'today' } };
  return null;
}
document.addEventListener('dragover', (e) => {
  if (!dragId) return;
  const t = dropTarget(e);
  clearDrop();
  if (!t) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
  t.el.classList.add(t.cls);
});
document.addEventListener('drop', (e) => {
  if (!dragId) return;
  const t = dropTarget(e);
  clearDrop();
  if (!t) return;
  e.preventDefault();
  act('move', { id: dragId, to: t.to });
  dragId = null;
});

// Commands from the menu bar.
window.aura.onCmd((c, a) => {
  if (c === 'cmd') openCmd('find');
  else if (c === 'address') openCmd('address');
  else if (c === 'find') openFind();
  else if (c === 'saveMenu') openPop('saveMenu');
  else if (c === 'typeMenu') { typeMenuData = a || { faces: [], host: '' }; openPop('typeMenu'); }
  else if (c === 'inspoMenu') openPop('inspoMenu');
  else if (c === 'newspace') startSpaceEd();
  else if (c === 'editspace') startSpaceEd(a);
  else if (c === 'deletespace') act('spaceDelete', { id: a });
});
// Favicons that fail to load fall back to the globe.
document.addEventListener('error', (e) => {
  if (e.target.tagName === 'IMG' && e.target.closest('.fav')) { const f = e.target.closest('.fav'); f.innerHTML = icon('globe', 15); }
}, true);
// Toolbar hover tooltips (kept inside the 40px bar so Electron WebContentsView never clips them).
let tipTimer = null;
function showBarTip(btn) {
  const tip = $('#barTip');
  if (!tip || pop || !btn || !btn.dataset.tip) return;
  const kbd = btn.dataset.kbd ? `<kbd>${esc(btn.dataset.kbd)}</kbd>` : '';
  tip.innerHTML = `<span>${esc(btn.dataset.tip)}</span>${kbd}`;
  const barRight = btn.closest('.bar-right');
  const anchor = (barRight || btn.closest('.dock, .save, .pal, .libbtn') || btn).getBoundingClientRect();
  const w = tip.offsetWidth || 120;
  const left = barRight ? Math.max(8, anchor.left - w - 10) : Math.min(window.innerWidth - w - 8, anchor.right + 8);
  tip.style.left = Math.round(left) + 'px';
  tip.classList.add('on');
}
function hideBarTip() {
  clearTimeout(tipTimer);
  const tip = $('#barTip');
  if (tip) tip.classList.remove('on');
}
$('#bar').addEventListener('mouseover', (e) => {
  const btn = e.target.closest('[data-tip]');
  if (!btn || (e.relatedTarget && btn.contains(e.relatedTarget))) return;
  clearTimeout(tipTimer);
  tipTimer = setTimeout(() => showBarTip(btn), 160);
});
$('#bar').addEventListener('mouseout', (e) => {
  const btn = e.target.closest('[data-tip]');
  if (!btn) return;
  const to = e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('[data-tip]');
  if (!to) hideBarTip();
});
$('#bar').addEventListener('mousedown', hideBarTip);

document.addEventListener('submit', (e) => {
  if (e.target && e.target.id === 'auraForm') {
    e.preventDefault();
    const inp = $('#auraIn');
    const q = inp && inp.value.trim();
    if (q) { inp.value = ''; act('auraFarm', { question: q }); }
  }
});

// Split View draggable divider (keeps both panes live and visible).
let splitDrag = false;
function stopSplitDrag() {
  if (!splitDrag) return;
  splitDrag = false;
  document.body.classList.remove('split-dragging');
  $('#splitDivider').classList.remove('drag');
  act('splitDrag', { on: false });
}
$('#splitDivider').addEventListener('mousedown', (e) => {
  if (!S || !S.split || !S.frame) return;
  e.preventDefault();
  splitDrag = true;
  document.body.classList.add('split-dragging');
  $('#splitDivider').classList.add('drag');
  act('splitDrag', { on: true });
});
// No mousemove handler: the main process polls screen.getCursorScreenPoint()
// globally via setSplitDrag(), which works even when the cursor is over a
// WebContentsView (tab content). Shell-side mousemove only fires within the
// shell webview and would fight the main-process calculation.
let sideDrag = false;
function stopSideDrag() {
  if (!sideDrag) return;
  sideDrag = false;
  const sr = $('#sideResize');
  if (sr) sr.classList.remove('drag');
  act('sideDrag', { on: false });
}
const sideResizer = $('#sideResize');
if (sideResizer) {
  sideResizer.addEventListener('mousedown', (e) => {
    if (e.button !== 0 || !S || !S.ui || S.ui.sidebar !== 'full') return;
    e.preventDefault();
    sideDrag = true;
    sideResizer.classList.add('drag');
    act('sideDrag', { on: true });
  });
  sideResizer.addEventListener('dblclick', (e) => {
    e.preventDefault();
    act('sideReset');
  });
}
window.addEventListener('mouseup', () => { stopSplitDrag(); stopSideDrag(); });
window.addEventListener('blur', () => { stopSplitDrag(); stopSideDrag(); });

window.aura.onState(render);
