// Daily: the new tab. Today's picks of typefaces, sites, identities and palettes.
/* global DSRC, DITEMS, DOTD, DROWS, DTABS, DDIRECTORY, DLIVE, GLYPHS, A, esc, icon, $ */
const SITE_BY_TITLE = {};
DITEMS.forEach(it => { if (it.cat === 'sites') SITE_BY_TITLE[it.title] = it; });

function linkFor(it) {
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
  const st = `height:${H}px;background:${t.bg || 'transparent'};color:${t.fg || '#F2F2F2'}`;
  const face = `font-family:${t.ff || 'Geist'};font-weight:${t.fw || 500};font-style:${t.fst || 'normal'};letter-spacing:${t.ls || '0'}`;
  const k = H / 210;
  if (t.kind === 'font') {
    return `<span class="th" style="${st}"><span class="tf"><span class="tfl"><em>${esc(t.tl)}</em><em>${esc(t.tr)}</em></span>
      <span class="tfw" style="${face};font-size:${Math.round((t.fs || 48) * Math.max(.75, k))}px">${esc(t.word)}</span>
      <span class="tfl"><em>${esc(t.bl)}</em><em>${esc(t.br)}</em></span></span></span>`;
  }
  if (t.kind === 'site') {
    return `<span class="th" style="${st}"><span class="tsi"><span class="tsn"><i></i><i></i><i></i><b style="background:${t.acc}"></b></span>
      ${t.shape ? `<span class="tss ${t.shape}" style="background:${t.acc}"></span>` : ''}
      <span class="tsw" style="${face};font-size:${Math.round((t.fs || 28) * Math.max(.8, k))}px">${esc(t.word)}</span>
      <span class="tsl"><i></i><i></i></span></span></span>`;
  }
  if (t.kind === 'pal' || it.cat === 'pal') {
    const sw = (it.pal || []).map(p => `<i style="background:${p[0]};color:${contrastOn(p[0])}"><em>${p[0].slice(1)}</em></i>`).join('');
    return `<span class="th" style="height:${H}px"><span class="tpl">${sw}</span></span>`;
  }
  return `<span class="th" style="${st}"><span class="tar a-${t.art || 'none'}"><span class="tas" style="background:${t.acc}"></span>
    <span class="taw" style="${face};font-size:${Math.round((t.fs || 28) * Math.max(.8, k))}px">${esc(t.word)}</span></span></span>`;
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

const find = (id) => DITEMS.find(x => x.id === id);
let tab = localStorage.getItem('daily.tab') || 'today';
let showSources = false;
const off = new Set(JSON.parse(localStorage.getItem('daily.off') || '[]'));
const visible = (it) => !off.has(it.src);

const getPins = (k) => { try { return JSON.parse(localStorage.getItem('daily.pins.' + k) || '[]'); } catch { return []; } };
const setPins = (k, arr) => localStorage.setItem('daily.pins.' + k, JSON.stringify(arr));

function render() {
  const now = new Date();
  const dateLine = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const items = DITEMS.filter(visible);
  const counts = { today: items.length, type: 0, sites: 0, brand: 0, dribbble: 0, pal: 0 };
  items.forEach(i => { counts[i.cat] = (counts[i.cat] || 0) + 1; });
  const tabs = DTABS.map(([id, name, m]) => {
    const n = DDIRECTORY[id] ? (DDIRECTORY[id].items.length + getPins(id).length) : (counts[id] || 0);
    return `<button class="dtab ${tab === id ? 'on' : ''}" data-tab="${id}">${m ? mark(m === 'dribbble' ? 'dribbble' : m) : ''}${esc(name)}<em>${n}</em></button>`;
  }).join('');

  let body = '';
  if (tab === 'today') {
    const otd = DOTD.map(([id]) => find(id)).filter(it => it && visible(it));
    body += `<section class="dsec"><div class="dsh"><h2>Of the day</h2><span>A typeface, a site, a palette and an identity</span></div>
      <div class="drow4">${otd.map(it => card(it, 210)).join('')}</div></section>`;
    for (const [name, cat, ids] of DROWS) {
      const list = ids.map(find).filter(it => it && visible(it));
      if (!list.length) continue;
      body += `<section class="dsec"><div class="dsh"><h2>${esc(name)}</h2><a data-tab="${cat}">See all ${counts[cat] || list.length}</a></div>
        <div class="drow4">${list.map(it => card(it, 150)).join('')}</div></section>`;
    }
  } else if (DDIRECTORY[tab]) {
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
  } else {
    const list = items.filter(i => i.cat === tab);
    body += `<div class="dwall">${list.map(it => card(it, it.h)).join('')}</div>`;
  }

  const srcs = ['googlefonts', 'awwwards', 'brandnew', 'dribbble', 'aura'];
  $('#dy').innerHTML = `
    <section class="nt-hero" aria-label="New Tab">
      <div class="nt-brand">
        <img class="nt-logo" src="/assets/icon.png" width="44" height="44" alt="Aura">
        <div class="nt-brand-copy">
          <h1 class="nt-title">Aura</h1>
          <p class="nt-sub">${esc(dateLine)}</p>
        </div>
      </div>
      <label class="dyq nt-search">${icon('search', 18)}<input id="q" placeholder="Search the web or enter an address" autocomplete="off" spellcheck="false" autofocus><kbd>⏎</kbd></label>
      <div class="nt-links">
        <button type="button" class="nt-pill" data-open="aura://library/">${icon('library', 13)}Library</button>
        <button type="button" class="nt-pill" data-open="aura://history/">${icon('clock', 13)}History</button>
        <button type="button" class="nt-pill" data-open="aura://downloads/">${icon('download', 13)}Downloads</button>
        <button type="button" class="nt-pill" data-open="aura://settings/">${icon('sliders', 13)}Settings</button>
      </div>
    </section>
    <div class="dy-feed" id="dailyFeed">
      <div class="dyh">
        <div class="dyt"><h2>Daily Inspiration</h2><p class="dysub">${items.length} picks from Google Fonts, Awwwards, Brand New and Dribbble. Heart any pick to save it to your Library.</p></div>
      </div>
      <nav class="dyn" aria-label="Daily sections">${tabs}<span class="dyr"><span class="dyupd">${esc(DLIVE.stamp)}</span>
        <button class="dsrcb ${showSources ? 'on' : ''}" id="srcBtn">${icon('sliders', 14)}Sources</button></span></nav>
      ${body}
      <p class="dyf">Every pick links to where it came from; Aura keeps only a preview. Daily refreshes each morning in a later version; for now it shows the 26 November snapshot.</p>
    </div>
    ${showSources ? `<div class="dpop" role="dialog" aria-label="Sources"><div class="hdr"><b>Sources</b><span>${srcs.filter(s => !off.has(s)).length} on</span></div>
      ${srcs.map(s => `<button class="dsr ${off.has(s) ? '' : 'on'}" data-src="${s}">${mark(s)}<span><b>${esc(DSRC[s].name)}</b><small>${esc(DSRC[s].what)}</small></span><span class="tog"><i></i></span></button>`).join('')}
      <p>Turn a source off and its picks leave Daily.</p></div>` : ''}`;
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
document.addEventListener('keydown', (e) => {
  if (e.target.id === 'q' && e.key === 'Enter' && e.target.value.trim()) {
    A.call('open', { url: e.target.value.trim(), newTab: e.metaKey });
  }
  if (e.key === 'Escape' && showSources) { showSources = false; render(); }
});
A.on(w => {
  if (w === 'theme') setTimeout(render, 50);
  if (w === 'daily' || w === 'library') syncSaved().then(render);
});
syncSaved().then(render);
render();
window.addEventListener('focus', () => { const q = $('#q'); if (q && !q.value) q.focus(); });
