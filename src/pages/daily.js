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

function render() {
  const now = new Date();
  const dateLine = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const items = activeItems().filter(visible);
  const counts = { type: 0, sites: 0, components: 0, articles: 0, brand: 0, dribbble: 0, pal: 0 };
  items.forEach(i => { counts[i.cat] = (counts[i.cat] || 0) + 1; });
  const visibleTabs = DTABS.filter(([id]) => DDIRECTORY[id] || counts[id] > 0);
  if (!DDIRECTORY[tab] && !(counts[tab] > 0)) {
    tab = (visibleTabs[0] && visibleTabs[0][0]) || 'sites';
    localStorage.setItem('daily.tab', tab);
  }
  const tabs = visibleTabs.map(([id, name, m]) => {
    const n = DDIRECTORY[id] ? (DDIRECTORY[id].items.length + getPins(id).length) : (counts[id] || 0);
    return `<button class="dtab ${tab === id ? 'on' : ''}" data-tab="${id}">${m ? mark(m === 'dribbble' ? 'dribbble' : m) : ''}${esc(name)}<em>${n}</em></button>`;
  }).join('');

  let body = '';
  if (DDIRECTORY[tab]) {
    const dir = DDIRECTORY[tab];
    const pinned = getPins(tab).map(h => ({ handle: h, name: '@' + h, role: 'Pinned studio / creator', pinned: true }));
    const all = [...pinned, ...dir.items.filter(x => !pinned.some(p => p.handle.toLowerCase() === x.handle.toLowerCase()))];
    body += `<section class="ddir">
      <div class="ddir-hd">
        <div><h2>${esc(dir.title)}</h2><p>${esc(dir.sub)}</p></div>
        <form class="dpin-form" id="pinForm"><input id="pinIn" placeholder="Pin @handle you follow…" autocomplete="off" spellcheck="false"><button type="submit">Pin</button></form>
      </div>
      <div class="dgrid">${all.map(item => `<a class="dhandle" href="${esc(dir.base + item.handle)}" data-url="${esc(dir.base + item.handle)}">
        <span class="dh-av">${esc(item.name.slice(0, 2).toUpperCase())}</span>
        <span class="dh-meta"><b class="trunc">${esc(item.name)}${item.pinned ? '<span class="dh-pin">Pinned</span>' : ''}</b><small class="trunc">@${esc(item.handle)}</small><span class="trunc">${esc(item.role)}</span></span>
        ${item.pinned ? `<button type="button" class="dh-unpin" data-unpin="${esc(item.handle)}" title="Unpin">${icon('x', 13)}</button>` : icon('ext', 14)}
      </a>`).join('')}</div>
    </section>`;
  } else if (tab === 'articles') {
    const list = items.filter(i => i.cat === 'articles');
    body += `<div class="darts">${list.map((it, idx) => {
      const isSaved = !!savedMap[it.id];
      const href = linkFor(it);
      return `<div class="dart-row">
        <span class="dart-num">${String(idx + 1).padStart(2, '0')}</span>
        <a class="dart-link" href="${esc(href)}" data-url="${esc(href)}">
          <b>${esc(it.title)}</b>
          <span class="dart-meta">${mark(it.src)}<span>${esc(it.host || it.by || '')}</span>${icon('ext', 11)}</span>
        </a>
        <button type="button" class="dfav dart-fav ${isSaved ? 'on' : ''}" data-fav="${esc(it.id)}" aria-pressed="${isSaved}" title="${isSaved ? 'Saved in Library' : 'Save to Library'}">${icon('heart', 13)}${isSaved ? '<span>Saved</span>' : ''}</button>
      </div>`;
    }).join('')}</div>`;
  } else {
    const list = items.filter(i => i.cat === tab);
    body += `<div class="dwall">${list.map(it => card(it, it.h)).join('')}</div>`;
  }

  const srcs = ['muzli', 'bestdesigns', 'sidebar', 'fontshare', 'googlefonts', 'onepagelove', 'httpster', 'awwwards', 'saved', 'codrops', 'abduzeedo', 'brandnew', 'dribbble', 'aura'];
  const stamp = (liveData && liveData.updatedAt)
    ? 'Updated ' + new Date(liveData.updatedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
    : DLIVE.stamp;
  const EMBEDS = {
    ddr: { name: 'Designer Daily Report', url: 'https://app.designerdailyreport.com/' },
    muzli: { name: 'Muzli', url: 'https://me.muz.li/' },
    fwa: { name: 'The FWA', url: 'https://thefwa.com/' },
    seesaw: { name: 'Seesaw', url: 'https://www.seesaw.website/' },
    recent: { name: 'Recent.design', url: 'https://recent.design/' },
    abduzeedo: { name: 'Abduzeedo', url: 'https://abduzeedo.com/tags/branding', frameUrl: location.protocol === 'aura:' ? 'https://abduzeedo.com/tags/branding' : '/api/embed-abduzeedo' },
    onepagelove: { name: 'One Page Love', url: 'https://onepagelove.com/inspiration' }
  };
  const activeEmbed = EMBEDS[dailyView];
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
    <div class="dy-feed" id="dailyFeed">
      <div class="ddr-bar">
        <div class="ddr-left">
          <div class="dyt"><h2>Daily Inspiration</h2></div>
        </div>
        <div class="ddr-actions" style="flex-wrap:wrap">
          <button class="dtab ${dailyView === 'aura' ? 'on' : ''}" data-dview="aura">Aura Picks</button>
          <button class="dtab ${dailyView === 'ddr' ? 'on' : ''}" data-dview="ddr">Designer Daily Report</button>
          <button class="dtab ${dailyView === 'muzli' ? 'on' : ''}" data-dview="muzli">Muzli</button>
          <button class="dtab ${dailyView === 'fwa' ? 'on' : ''}" data-dview="fwa">The FWA</button>
          <button class="dtab ${dailyView === 'seesaw' ? 'on' : ''}" data-dview="seesaw">Seesaw</button>
          <button class="dtab ${dailyView === 'recent' ? 'on' : ''}" data-dview="recent">Recent.design</button>
          <button class="dtab ${dailyView === 'abduzeedo' ? 'on' : ''}" data-dview="abduzeedo">Abduzeedo</button>
          <button class="dtab ${dailyView === 'onepagelove' ? 'on' : ''}" data-dview="onepagelove">One Page Love</button>
          ${activeEmbed ? `<button class="dref" data-open="${activeEmbed.url}" title="Open ${esc(activeEmbed.name)} in full tab" aria-label="Open in full tab">${icon('ext', 14)}</button>` : ''}
        </div>
      </div>
      ${activeEmbed
        ? `<iframe class="ddr-frame" src="${activeEmbed.frameUrl || activeEmbed.url}" title="${esc(activeEmbed.name)}" allow="clipboard-write"></iframe>`
        : `<nav class="dyn" aria-label="Daily sections">${tabs}<span class="dyr"><span class="dyupd">${esc(stamp)}</span>
            <button class="dref" id="dailyRefresh" title="Refresh picks now" aria-label="Refresh picks now">${icon('reload', 14)}</button>
            <button class="dsrcb ${showSources ? 'on' : ''}" id="srcBtn">${icon('sliders', 14)}Sources</button>
            ${showSources ? `<div class="dpop" role="dialog" aria-label="Sources"><div class="hdr"><b>Sources</b><span>${srcs.filter(s => !off.has(s)).length} on</span></div>
              ${srcs.map(s => `<button class="dsr ${off.has(s) ? '' : 'on'}" data-src="${s}">${mark(s)}<span><b>${esc(DSRC[s].name)}</b><small>${esc(DSRC[s].what)}</small></span><span class="tog"><i></i></span></button>`).join('')}
              <p>Turn a source off and its picks leave Daily.</p></div>` : ''}</span></nav>
          ${body}
          <p class="dyf">Every pick links to where it came from; Aura keeps only a preview. Refreshes daily at 06:00 local time.</p>`}
    </div>`;
  const q = $('#q');
  if (q && document.hasFocus()) q.focus();
}

document.addEventListener('click', async (e) => {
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
