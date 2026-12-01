// Daily: the new tab. Today's picks of typefaces, sites, identities and palettes.
/* global DSRC, DITEMS, DOTD, DROWS, DTABS, DDIRECTORY, DCURATED_SOURCES, DLIVE, GLYPHS, A, esc, icon, $ */
const SITE_BY_TITLE = {};
DITEMS.forEach(it => { if (it.cat === 'sites') SITE_BY_TITLE[it.title] = it; });

let liveData = null;
const loadedFonts = new Set();
function ensureFont(it) {
  const family = typeof it === 'string' ? it : it.title;
  if (!family || loadedFonts.has(family)) return;
  loadedFonts.add(family);
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  if (typeof it === 'object' && it.src === 'fontshare' && it.slug) {
    link.href = 'https://api.fontshare.com/v2/css?f[]=' + encodeURIComponent(it.slug) + '@400,500,600,700&display=swap';
  } else {
    link.href = 'https://fonts.googleapis.com/css2?family=' + encodeURIComponent(family).replace(/%20/g, '+') + ':wght@400;500;700&display=swap';
  }
  document.head.appendChild(link);
}

function activeItems() {
  if (liveData && Array.isArray(liveData.items) && liveData.items.length) {
    const liveIds = new Set(liveData.items.map(x => x.id));
    const liveTitles = new Set(liveData.items.map(x => String(x.title || '').toLowerCase().trim()));
    return [
      ...liveData.items,
      ...DITEMS.filter(x => !liveIds.has(x.id) && !liveTitles.has(String(x.title || '').toLowerCase().trim()))
    ];
  }
  return DITEMS;
}

function linkFor(it) {
  if (it.url) return it.url;
  if (it.cat === 'type') return 'https://fonts.google.com/specimen/' + it.title.replace(/ /g, '+');
  if (it.cat === 'sites') return 'https://' + it.host;
  if (it.cat === 'brand') return 'https://www.underconsideration.com/brandnew/';
  if (it.cat === 'dribbble') return 'https://dribbble.com/shots/popular';
  if (it.cat === 'pal') { const s = SITE_BY_TITLE[it.title]; return s ? 'https://' + s.host : 'https://www.awwwards.com/websites/sites_of_the_day/'; }
  return 'https://' + (it.host || 'awwwards.com');
}

function mark(key) {
  const d = DSRC[key] || {};
  if (d.icon && GLYPHS[d.icon]) {
    const g = GLYPHS[d.icon];
    const light = document.documentElement.classList.contains('lightmode');
    const fill = (d.icon === 'x' || g.hex === '#000000') ? (light ? '#111111' : '#F2F2F2') : g.hex;
    return `<span class="fav"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${g.path}" fill="${fill}"/></svg></span>`;
  }
  if (d.aura) return `<span class="fav" style="color:var(--accent)">${icon('drop', 13)}</span>`;
  return `<span class="fav"><span class="mono">${esc(d.mono || '')}</span></span>`;
}

function contrastOn(hex) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? '#141414' : '#F2F2F2';
}

function thumb(it, h) {
  const t = it.th || {};
  const H = Math.round(h);
  const st = `height:${H}px;background:${t.bg || '#161616'};color:${t.fg || '#F2F2F2'}`;
  const face = `font-family:'${esc(it.title)}', ${t.ff || 'Geist, sans-serif'};font-weight:${t.fw || 500};font-style:${t.fst || 'normal'};letter-spacing:${t.ls || '0'}`;
  const k = H / 210;
  if (t.kind === 'font' || it.cat === 'type') {
    ensureFont(it);
    return `<span class="th" style="${st}"><span class="tf"><span class="tfl"><em>${esc(t.tl || 'Aa')}</em><em>${esc(t.tr || it.by || '')}</em></span>
      <span class="tfw" style="${face};font-size:${Math.round((t.fs || 34) * Math.max(.75, k))}px">${esc(it.title)}</span>
      <span class="tfl"><em>${esc(t.bl || (it.src === 'fontshare' ? 'Fontshare' : 'Google Fonts'))}</em><em>${esc(t.br || '')}</em></span></span></span>`;
  }
  if (t.kind === 'pal' || it.cat === 'pal') {
    const sw = (it.pal || []).map(p => `<i style="background:${p[0]};color:${contrastOn(p[0])}"><em>${p[0].slice(1)}</em></i>`).join('');
    return `<span class="th" style="height:${H}px"><span class="tpl">${sw}</span></span>`;
  }
  const hero = it.imageUrl || '';
  const fallback = `<span class="tf"><span class="tfl"><em>${esc(DCATS[it.cat] || 'Pick')}</em><em>${esc(it.host || '')}</em></span><span class="tfw" style="${face};font-size:${Math.round((t.fs || 22) * Math.max(.85, k))}px;line-height:1.15">${esc(t.word || it.title)}</span><span class="tfl"><em>${esc(it.by || '')}</em><em></em></span></span>`;
  if (hero) {
    return `<span class="th" style="${st}"><img class="th-img" src="${esc(hero)}" alt="${esc(it.title)}" loading="lazy" onload="if(this.nextElementSibling)this.nextElementSibling.style.display='none'" onerror="this.remove()">${fallback}</span>`;
  }
  return `<span class="th" style="${st}">${fallback}</span>`;
}

let savedMap = {};
async function syncSaved() {
  try { savedMap = (await A.call('daily:saved')) || {}; } catch (_) { savedMap = {}; }
}

function renderCardThumbPng(it) {
  try {
    const c = document.createElement('canvas');
    c.width = 320; c.height = 220;
    const ctx = c.getContext('2d');
    const t = it.th || {};
    if ((t.kind === 'pal' || it.cat === 'pal') && Array.isArray(it.pal) && it.pal.length) {
      const w = 320 / it.pal.length;
      it.pal.forEach((p, i) => {
        ctx.fillStyle = p[0] || '#262626';
        ctx.fillRect(i * w, 0, Math.ceil(w), 220);
      });
    } else {
      ctx.fillStyle = t.bg && !String(t.bg).includes('gradient') ? t.bg : '#161616';
      ctx.fillRect(0, 0, 320, 220);
      if (t.acc) {
        ctx.fillStyle = t.acc;
        ctx.globalAlpha = 0.28;
        ctx.beginPath();
        ctx.arc(255, 70, 56, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = t.fg || '#F2F2F2';
      ctx.font = `700 ${Math.min(44, Math.max(22, t.fs || 32))}px ${t.ff || 'Geist, sans-serif'}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(t.word || it.title || '').slice(0, 14), 160, 110);
    }
    return c.toDataURL('image/png');
  } catch (_) {
    return '';
  }
}

function card(it, h) {
  const isSaved = !!savedMap[it.id];
  return `<div class="dcard">
    <a class="dcard-link" href="${esc(linkFor(it))}" data-url="${esc(linkFor(it))}">
      ${thumb(it, h || it.h || 190)}
      <span class="dm"><b class="trunc">${esc(it.title)}</b><span class="dsrc">${mark(it.src)}<span class="trunc">${esc(it.by)}</span></span></span>
    </a>
    <button type="button" class="dfav ${isSaved ? 'on' : ''}" data-fav="${esc(it.id)}" aria-pressed="${isSaved}" title="${isSaved ? 'Saved in Library (click to remove)' : 'Save to Library'}">${icon('heart', 13)}${isSaved ? '<span>Saved</span>' : ''}</button>
  </div>`;
}

const find = (id) => activeItems().find(x => x.id === id);
let tab = localStorage.getItem('daily.tab') || 'sites';
if (tab === 'today') tab = 'sites';
let dailyView = localStorage.getItem('daily.view') || 'aura';
let showSources = false;
const off = new Set(JSON.parse(localStorage.getItem('daily.off') || '[]'));
const visible = (it) => !off.has(it.src) && !(off.has('aura') && it.cat === 'pal');

const getPins = (k) => { try { return JSON.parse(localStorage.getItem('daily.pins.' + k) || '[]'); } catch { return []; } };
const setPins = (k, arr) => localStorage.setItem('daily.pins.' + k, JSON.stringify(arr));

const ORBIT_SITES = [
  { name: 'Muzli', mono: 'Mz', tag: 'Visuals & Feed', url: 'https://me.muz.li/', x: '16%', y: '24%', dur: '8.2s', del: '0s' },
  { name: 'Designer Daily', mono: 'DD', tag: 'Daily Briefing', url: 'https://app.designerdailyreport.com/', x: '32%', y: '16%', dur: '9.4s', del: '-2s' },
  { name: 'Sidebar', mono: 'Sb', tag: 'Design Articles', url: 'https://sidebar.io/', x: '68%', y: '16%', dur: '8.8s', del: '-4s' },
  { name: 'The FWA', mono: 'FW', tag: 'Cutting-Edge Web', url: 'https://thefwa.com/', x: '84%', y: '25%', dur: '10.1s', del: '-1.5s' },
  { name: 'Seesaw', mono: 'Sw', tag: 'Curated Sites', url: 'https://www.seesaw.website/', x: '10%', y: '52%', dur: '9.0s', del: '-3.2s' },
  { name: 'Recent', mono: 'Rc', tag: 'Fresh Web Picks', url: 'https://recent.design/', x: '26%', y: '72%', dur: '8.5s', del: '-5s' },
  { name: 'Abduzeedo', mono: 'Ab', tag: 'Branding & Craft', url: 'https://abduzeedo.com/tags/branding', x: '74%', y: '72%', dur: '9.6s', del: '-2.6s' },
  { name: 'One Page', mono: 'OP', tag: 'Landing Pages', url: 'https://onepagelove.com/inspiration', x: '90%', y: '52%', dur: '8.1s', del: '-4.4s' },
  { name: 'SiteSee', mono: 'SS', tag: 'Clean Web Gallery', url: 'https://sitesee.co/', x: '17%', y: '84%', dur: '9.8s', del: '-1.1s' },
  { name: 'Godly', mono: 'Go', tag: 'Web & Motion', url: 'https://godly.website/', x: '41%', y: '86%', dur: '8.6s', del: '-3.7s' },
  { name: '60fps', mono: '60', tag: 'Micro-interactions', url: 'https://60fps.design/', x: '59%', y: '86%', dur: '9.2s', del: '-0.8s' },
  { name: 'Fontshare', mono: 'FS', tag: 'Free Typefaces', url: 'https://www.fontshare.com/', x: '83%', y: '84%', dur: '8.4s', del: '-2.9s' }
];

function render() {
  const now = new Date();
  const dateLine = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  $('#dy').innerHTML = `
    <section class="nt-hero" aria-label="New Tab">
      <div class="nt-brand">
        <img class="nt-logo" src="/assets/icon.png" width="44" height="44" alt="Aura">
        <div class="nt-brand-copy">
          <h1 class="nt-title">Aura</h1>
          <p class="nt-sub">${esc(dateLine)}</p>
        </div>
      </div>
      <div class="nt-search-wrap">
        <label class="dyq nt-search">${icon('search', 18)}<input id="q" placeholder="Search the web or enter an address" autocomplete="off" spellcheck="false" autofocus><kbd>⏎</kbd></label>
        <div class="nt-sug" id="ntSug" hidden></div>
      </div>
      <div class="nt-links">
        <button type="button" class="nt-pill" data-open="aura://library/">${icon('library', 13)}Library</button>
        <button type="button" class="nt-pill" data-open="aura://history/">${icon('clock', 13)}History</button>
        <button type="button" class="nt-pill" data-open="aura://downloads/">${icon('download', 13)}Downloads</button>
        <button type="button" class="nt-pill" data-open="aura://settings/">${icon('sliders', 13)}Settings</button>
      </div>
    </section>
    <section class="orbit-sec" aria-label="Inspiration Orbit">
      <div class="orbit-hd">
        <h2>Inspiration Orbit</h2>
        <span class="orbit-cap" id="orbitCap">Click any bubble to open in a new tab, or pick randomly</span>
      </div>
      <div class="orbit-stage">
        <span class="orbit-ring r1" aria-hidden="true"></span>
        <span class="orbit-ring r2" aria-hidden="true"></span>
        <span class="orbit-ring r3" aria-hidden="true"></span>
        <button type="button" class="orbit-center" id="orbitRand" title="Open a random inspiration site in a new tab">
          ${icon('sparkles', 18)}
          <b>Pick randomly</b>
          <small>12 curated sites</small>
        </button>
        ${ORBIT_SITES.map(s => `<button type="button" class="orbit-bub" data-orbit-url="${esc(s.url)}" data-orbit-cap="${esc(s.name)} · ${esc(s.tag)} — opens in new tab" style="--x:${s.x};--y:${s.y};--dur:${s.dur};--del:${s.del}" title="${esc(s.name)} — ${esc(s.tag)}">
          <span class="ob-m">${esc(s.mono)}</span>
          <span class="ob-n">${esc(s.name)}</span>
        </button>`).join('')}
      </div>
    </section>`;
  const q = $('#q');
  if (q && document.hasFocus()) q.focus();
}

document.addEventListener('mouseover', (e) => {
  const b = e.target.closest('[data-orbit-cap]');
  const cap = $('#orbitCap');
  if (b && cap) cap.textContent = b.dataset.orbitCap;
});
document.addEventListener('click', async (e) => {
  const ob = e.target.closest('[data-orbit-url]');
  if (ob) {
    e.preventDefault();
    A.call('open', { url: ob.dataset.orbitUrl, newTab: true });
    return;
  }
  if (e.target.closest('#orbitRand')) {
    e.preventDefault();
    const pick = ORBIT_SITES[Math.floor(Math.random() * ORBIT_SITES.length)];
    if (pick) A.call('open', { url: pick.url, newTab: true });
    return;
  }
  const favBtn = e.target.closest('[data-fav]');
  if (favBtn) {
    e.preventDefault(); e.stopPropagation();
    const id = favBtn.dataset.fav;
    const it = find(id);
    if (!it) return;
    if (savedMap[id]) {
      const saveId = savedMap[id];
      delete savedMap[id];
      render();
      await A.call('daily:unsave', { id, saveId });
    } else {
      const thumbDataUrl = renderCardThumbPng(it);
      const url = linkFor(it);
      let host = it.host || '';
      if (!host) { try { host = new URL(url).hostname.replace(/^www\./, ''); } catch (_) {} }
      savedMap[id] = 'pending';
      render();
      const rec = await A.call('daily:save', { id: it.id, cat: it.cat, title: it.title, by: it.by, url, host, th: it.th, pal: it.pal, thumbDataUrl });
      if (rec && rec.id) savedMap[id] = rec.id;
      render();
    }
    return;
  }
  const openBtn = e.target.closest('[data-open]');
  if (openBtn) {
    e.preventDefault();
    A.call('open', { url: openBtn.dataset.open, newTab: false });
    return;
  }
  if (e.target.closest('#scrollDaily')) {
    const feed = document.getElementById('dailyFeed');
    if (feed) feed.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }
  const un = e.target.closest('[data-unpin]');
  if (un) {
    e.preventDefault(); e.stopPropagation();
    const h = un.dataset.unpin;
    setPins(tab, getPins(tab).filter(x => x !== h));
    render();
    return;
  }
  const dv = e.target.closest('[data-dview]');
  if (dv) {
    dailyView = dv.dataset.dview;
    localStorage.setItem('daily.view', dailyView);
    render();
    return;
  }
  const dh = e.target.closest('a.dhandle[data-url]');
  if (dh) { e.preventDefault(); A.call('open', { url: dh.dataset.url, newTab: true }); return; }
  const t = e.target.closest('[data-tab]');
  if (t) {
    e.preventDefault();
    tab = t.dataset.tab;
    localStorage.setItem('daily.tab', tab);
    render();
    const feed = document.getElementById('dailyFeed');
    if (feed) feed.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }
  if (e.target.closest('#dailyRefresh')) {
    A.call('daily:refresh').then(d => { if (d) { liveData = d; render(); } }).catch(() => {});
    return;
  }
  const sug = e.target.closest('.nt-sug-item');
  if (sug) {
    A.call('open', { url: sug.dataset.url, newTab: e.metaKey });
    return;
  }
  if (e.target.closest('#srcBtn')) { showSources = !showSources; render(); return; }
  const s = e.target.closest('[data-src]');
  if (s) { const k = s.dataset.src; off.has(k) ? off.delete(k) : off.add(k); localStorage.setItem('daily.off', JSON.stringify([...off])); render(); return; }
  if (showSources && !e.target.closest('.dpop')) { showSources = false; render(); }
});
document.addEventListener('submit', (e) => {
  if (e.target.id === 'pinForm') {
    e.preventDefault();
    const inp = $('#pinIn');
    const raw = (inp && inp.value || '').trim().replace(/^@+/, '').replace(/\s+/g, '');
    if (!raw || !DDIRECTORY[tab]) return;
    const cur = getPins(tab);
    if (!cur.some(x => x.toLowerCase() === raw.toLowerCase())) {
      setPins(tab, [raw, ...cur]);
    }
    render();
  }
});
let sugItems = [], sugIdx = -1, sugTimer = null;
function renderSug() {
  const box = $('#ntSug');
  if (!box) return;
  if (!sugItems.length) { box.classList.remove('on'); box.hidden = true; box.innerHTML = ''; return; }
  box.hidden = false;
  box.classList.add('on');
  box.innerHTML = sugItems.map((it, i) => `<button type="button" class="nt-sug-item ${i === sugIdx ? 'on' : ''}" data-url="${esc(it.url)}">${icon(it.kind === 'history' ? 'clock' : it.kind === 'library' ? 'library' : 'globe', 14)}<span class="trunc">${esc(it.title)}</span><small class="trunc">${esc(it.host || '')}</small><span class="tag">${esc(it.sub || '')}</span></button>`).join('');
}
document.addEventListener('input', (e) => {
  if (e.target.id !== 'q') return;
  const val = e.target.value.trim();
  clearTimeout(sugTimer);
  if (!val) { sugItems = []; sugIdx = -1; renderSug(); return; }
  sugTimer = setTimeout(async () => {
    try { sugItems = (await A.call('daily:suggest', { q: val })) || []; } catch (_) { sugItems = []; }
    sugIdx = -1;
    renderSug();
  }, 80);
});
document.addEventListener('keydown', (e) => {
  if (e.target.id === 'q') {
    if (e.key === 'ArrowDown' && sugItems.length) { e.preventDefault(); sugIdx = (sugIdx + 1) % sugItems.length; renderSug(); return; }
    if (e.key === 'ArrowUp' && sugItems.length) { e.preventDefault(); sugIdx = (sugIdx - 1 + sugItems.length) % sugItems.length; renderSug(); return; }
    if (e.key === 'Escape') { sugItems = []; sugIdx = -1; renderSug(); return; }
    if (e.key === 'Enter' && e.target.value.trim()) {
      const pick = sugIdx >= 0 && sugItems[sugIdx] ? sugItems[sugIdx].url : e.target.value.trim();
      A.call('open', { url: pick, newTab: e.metaKey });
    }
  }
  if (e.key === 'Escape' && showSources) { showSources = false; render(); }
});
async function loadDaily() {
  try { liveData = await A.call('daily:data'); } catch (_) {}
  await syncSaved();
  render();
}
A.on(w => {
  if (w === 'theme') setTimeout(render, 50);
  if (w === 'daily') loadDaily();
  if (w === 'library') syncSaved().then(render);
});
loadDaily();
render();
window.addEventListener('focus', () => { const q = $('#q'); if (q && !q.value) q.focus(); });
