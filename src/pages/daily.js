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
  { name: 'Muzli', tag: 'Visuals & Feed', url: 'https://me.muz.li/', x: '16%', y: '24%', sz: '68px', dur: '8.2s', del: '0s', svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="4" fill="#FFFFFF"/><path d="M6.8 16V8h2.3l2.9 4.5L14.9 8h2.3v8h-2.1v-4.6l-2.3 3.4h-1.6l-2.3-3.4V16z" fill="#111111"/></svg>' },
  { name: 'Designer Daily Report', tag: 'Daily Briefing', url: 'https://app.designerdailyreport.com/', x: '33%', y: '16%', sz: '64px', dur: '9.4s', del: '-2s', svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="#F5E6C8"/><path d="M9 7.5h3.6a4.5 4.5 0 0 1 0 9H9V7.5zm2 1.8v5.4h1.5a2.7 2.7 0 0 0 0-5.4H11z" fill="#141414"/></svg>' },
  { name: 'Sidebar', tag: 'Design Articles', url: 'https://sidebar.io/', x: '67%', y: '16%', sz: '58px', dur: '8.8s', del: '-4s', svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="3" rx="1.5" fill="#EA4C89"/><rect x="4" y="10.5" width="12" height="3" rx="1.5" fill="#F2F2F2"/><rect x="4" y="16" width="14" height="3" rx="1.5" fill="#9EB8D9"/></svg>' },
  { name: 'The FWA', tag: 'Cutting-Edge Web', url: 'https://thefwa.com/', x: '84%', y: '25%', sz: '66px', dur: '10.1s', del: '-1.5s', svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="4.5" width="19" height="15" rx="3" fill="#111111" stroke="#3A3A3A"/><path d="M5.5 9.2h3.8v1.6H7.2v1.3h1.8v1.5H7.2V16H5.5zm4.8 0h1.7l.9 4.1 1-4.1h1.5l1 4.1.9-4.1H19L17.2 16h-1.6l-.9-3.9L13.8 16h-1.6z" fill="#FFFFFF"/></svg>' },
  { name: 'Seesaw', tag: 'Curated Sites', url: 'https://www.seesaw.website/', x: '11%', y: '53%', sz: '60px', dur: '9.0s', del: '-3.2s', svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="#18181B" stroke="#52525B"/><path d="M6.5 14.5l11-5" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="14.5" r="2" fill="#9EB8D9"/></svg>' },
  { name: 'Recent.design', tag: 'Fresh Web Picks', url: 'https://recent.design/', x: '27%', y: '72%', sz: '58px', dur: '8.5s', del: '-5s', svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="#F2F2F2" stroke-width="2"/><circle cx="12" cy="12" r="3.5" fill="#6CA6F5"/></svg>' },
  { name: 'Abduzeedo', tag: 'Branding & Craft', url: 'https://abduzeedo.com/tags/branding', x: '73%', y: '72%', sz: '64px', dur: '9.6s', del: '-2.6s', svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4L4.5 19h3.4l1.5-3.2h5.2l1.5 3.2h3.4L12 4zm0 5.1l1.8 4h-3.6l1.8-4z" fill="#F57327"/></svg>' },
  { name: 'One Page Love', tag: 'Landing Pages', url: 'https://onepagelove.com/inspiration', x: '89%', y: '53%', sz: '62px', dur: '8.1s', del: '-4.4s', svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4" fill="#E5484D"/><path d="M12 16.2s-4.2-2.7-5.5-5.2c-.9-1.8.2-3.8 2.2-3.8 1.2 0 2.3.6 3.3 1.8 1-1.2 2.1-1.8 3.3-1.8 2 0 3.1 2 2.2 3.8-1.3 2.5-5.5 5.2-5.5 5.2z" fill="#FFFFFF"/></svg>' },
  { name: 'SiteSee', tag: 'Clean Web Gallery', url: 'https://sitesee.co/', x: '18%', y: '85%', sz: '56px', dur: '9.8s', del: '-1.1s', svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 12s3.5-5.5 8.5-5.5S20.5 12 20.5 12s-3.5 5.5-8.5 5.5S3.5 12 3.5 12z" fill="none" stroke="#F2F2F2" stroke-width="1.8"/><circle cx="12" cy="12" r="2.6" fill="#39C5BB"/></svg>' },
  { name: 'Godly', tag: 'Web & Motion', url: 'https://godly.website/', x: '40%', y: '86%', sz: '66px', dur: '8.6s', del: '-3.7s', svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="6" fill="#18181B" stroke="#3F3F46"/><circle cx="12" cy="12" r="5" fill="none" stroke="#6CA6F5" stroke-width="1.9"/><circle cx="12" cy="12" r="1.9" fill="#FFFFFF"/></svg>' },
  { name: '60fps.design', tag: 'Micro-interactions', url: 'https://60fps.design/', x: '60%', y: '86%', sz: '58px', dur: '9.2s', del: '-0.8s', svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="#1E293B"/><path d="M9.5 8.5v7l6-3.5-6-3.5z" fill="#38BDF8"/></svg>' },
  { name: 'Fontshare', tag: 'Free Typefaces', url: 'https://www.fontshare.com/', x: '82%', y: '85%', sz: '60px', dur: '8.4s', del: '-2.9s', svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="4" fill="#F2F2F2"/><path d="M8.5 17V7h7.2v2.1h-4.9v2.1h4.1v2h-4.1V17z" fill="#111111"/></svg>' }
];

function render() {
  const now = new Date();
  const dateLine = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const radius = 216;
  const ringTiles = ORBIT_SITES.map((s, i) => {
    const angle = (i / ORBIT_SITES.length) * Math.PI * 2 - Math.PI / 2;
    const tx = Math.round(Math.cos(angle) * radius) + 'px';
    const ty = Math.round(Math.sin(angle) * radius) + 'px';
    return `<button type="button" class="orbit-bub" data-name="${esc(s.name)}" data-orbit-url="${esc(s.url)}" data-orbit-cap="${esc(s.name)} · ${esc(s.tag)}" style="--tx:${tx};--ty:${ty}" aria-label="${esc(s.name)} — ${esc(s.tag)}"><span class="orbit-bub-in">${s.svg}</span></button>`;
  }).join('');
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
    <section class="orbit-sec" aria-label="Inspiration Ring">
      <div class="orbit-stage">
        <div class="orbit-center-copy">
          <h2>Design inspiration, one click away</h2>
          <button type="button" class="orbit-rand-btn" id="orbitRand">${icon('sparkles', 14)}Pick randomly</button>
          <span class="orbit-cap" id="orbitCap">Opens in a new tab</span>
        </div>
        <div class="orbit-ring-wrap">${ringTiles}</div>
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
