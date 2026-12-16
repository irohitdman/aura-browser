// Library: Websites, Illustrations, Looks, Pages, Typography, Colors, Areas & Images.
/* global A, esc, icon, $, ago */
const KINDS = [
  ['all', 'All Saves'],
  ['website', 'Websites'],
  ['illustration', 'Illustrations'],
  ['image', 'Images'],
  ['type', 'Typography'],
  ['colour', 'Colors'],
  ['area', 'Areas']
];
const KIND_ONE = {
  website: 'Website',
  illustration: 'Illustration',
  image: 'Image',
  type: 'Typeface',
  colour: 'Color',
  area: 'Area'
};
function parseHash() {
  const h = location.hash.slice(1);
  if (h.startsWith('col:')) return { sel: null, col: h.slice(4), kind: null };
  const idx = h.indexOf(':');
  if (idx > 0) {
    const k = h.slice(0, idx);
    if (KINDS.some(x => x[0] === k)) return { sel: h.slice(idx + 1) || null, col: null, kind: k };
  }
  return { sel: h || null, col: null, kind: null };
}
const initHash = parseHash();
let kind = initHash.kind || (initHash.col || initHash.sel ? 'all' : 'website'), space = '', collectionId = initHash.col || '', sel = initHash.sel, addingCol = false;
let data = { saves: [], counts: {}, spaces: [], collections: [] };
let seq = 0;
let tpState = { id: null, surf: 'light', size: 28, pairIdx: 0, showCol: false, showTag: false, addingCat: false, customText: '' };
$('#qic').innerHTML = icon('search', 18);

function compHex(hex) {
  const clean = /^#?[0-9a-fA-F]{6}$/.test(String(hex || '')) ? String(hex).replace('#', '') : '9EB8D9';
  const [r, g, b] = [0, 2, 4].map(i => parseInt(clean.slice(i, i + 2), 16) / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  const l = (mx + mn) / 2;
  let h = 0, s = 0;
  if (d) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (mx === r) h = 60 * (((g - b) / d) % 6);
    else if (mx === g) h = 60 * ((b - r) / d + 2);
    else h = 60 * ((r - g) / d + 4);
    if (h < 0) h += 360;
  }
  const hslToHex = (hh, ss, ll) => {
    const c = (1 - Math.abs(2 * ll - 1)) * ss;
    const hp = ((hh % 360) + 360) % 360 / 60;
    const x = c * (1 - Math.abs((hp % 2) - 1));
    let r1 = 0, g1 = 0, b1 = 0;
    if (hp < 1) [r1, g1, b1] = [c, x, 0];
    else if (hp < 2) [r1, g1, b1] = [x, c, 0];
    else if (hp < 3) [r1, g1, b1] = [0, c, x];
    else if (hp < 4) [r1, g1, b1] = [0, x, c];
    else if (hp < 5) [r1, g1, b1] = [x, 0, c];
    else [r1, g1, b1] = [c, 0, x];
    const m = ll - c / 2;
    return '#' + [r1 + m, g1 + m, b1 + m].map(v => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
  };
  if (s < 0.08) {
    const invL = l < 0.5 ? Math.min(0.94, l + 0.72) : Math.max(0.08, l - 0.72);
    return { hex: hslToHex(h, s, invL), label: l < 0.5 ? 'High-contrast light pair' : 'High-contrast dark pair' };
  }
  return { hex: hslToHex((h + 180) % 360, s, l), label: 'Complementary (180° opposite)' };
}

function previewUrl(s) {
  if (s.hasShot) return `aura://library/shot/${s.id}/shot.png`;
  if (s.previewSvg) return s.previewSvg;
  if (s.illustration && s.illustration.svgDataUri) return s.illustration.svgDataUri;
  if (s.image && s.image.src) return s.image.src;
  return '';
}

function cardTitle(s) {
  if (s.kind === 'type') return (s.typeMeta && s.typeMeta.family) || (s.type && s.type.family) || s.title || s.host;
  return s.title || s.host;
}

function cardSub(s) {
  if (s.kind === 'website') {
    const cat = s.website && s.website.category;
    return `${cat || 'Website'} · ${s.host || ''}`;
  }
  if (s.kind === 'type') {
    const cls = (s.typeMeta && s.typeMeta.classification) || 'Typeface';
    return `${cls} · ${s.host || ''}`;
  }
  if (s.kind === 'colour') {
    const comp = s.complementary || compHex(s.colour);
    return `Complementary ${comp.hex} · ${s.host || ''}`;
  }
  if (s.kind === 'illustration') {
    const st = (s.aiTags && s.aiTags[0]) || (s.illustration && s.illustration.style) || 'Illustration';
    return `${st} · ${s.host || ''}`;
  }
  if (s.kind === 'image' && s.image && s.image.width) {
    return `${s.image.width}×${s.image.height} · ${s.host || ''}`;
  }
  return `${KIND_ONE[s.kind] || 'Save'} from ${s.host || ''}, ${ago(s.created)}`;
}

async function load() {
  const s = ++seq;
  const r = await A.call('lib:list', { q: $('#q').value, kind, space, collectionId: collectionId || '' });
  if (s !== seq || !r) return;
  data = r;
  if (collectionId && !(data.collections || []).some(c => c.id === collectionId)) {
    collectionId = '';
  }
  draw();
}

function thumb(s) {
  if (s.kind === 'colour') {
    const comp = s.complementary || compHex(s.colour);
    return `<span class="t" style="background:${esc(s.colour)}"><i class="comp-dot" style="background:${esc(comp.hex)}" title="Complementary ${esc(comp.hex)}"></i></span>`;
  }
  if (s.kind === 'type' && !s.hasShot) {
    const fam = (s.type && s.type.stack) || 'Geist, sans-serif';
    const wt = (s.type && s.type.weight) || 500;
    return `<span class="t type" style="font-family:${esc(fam)};font-weight:${esc(wt)};font-size:22px;padding:14px;text-align:center;line-height:1.15">${esc(cardTitle(s))}</span>`;
  }
  if (s.kind === 'image' && !s.hasShot && s.image && s.image.src) {
    return `<span class="t" style="padding:0"><img src="${esc(s.image.src)}" alt="" style="width:100%;height:100%;object-fit:cover"></span>`;
  }
  if (s.kind === 'illustration' && !s.hasShot && s.illustration && s.illustration.svgDataUri) {
    return `<span class="t" style="padding:18px"><img src="${esc(s.illustration.svgDataUri)}" alt="" style="max-width:100%;max-height:100%;object-fit:contain"></span>`;
  }
  if ((s.kind === 'website' || s.kind === 'page' || s.kind === 'area' || s.kind === 'image') && !s.hasShot && (s.mshotUrl || s.previewSvg)) {
    const pill = s.kind === 'website' && s.website && s.website.category ? `<span class="cat-pill">${esc(s.website.category)}</span>` : '';
    return `<span class="t" style="padding:0"><img src="${esc(s.mshotUrl || s.previewSvg)}" alt="" style="width:100%;height:100%;object-fit:cover">${pill}</span>`;
  }
  if (!s.hasShot && s.look && s.look.colours && s.look.colours.length) {
    const pill = s.kind === 'website' && s.website && s.website.category ? `<span class="cat-pill">${esc(s.website.category)}</span>` : '';
    return `<span class="t"><span class="sw">${s.look.colours.slice(0, 4).map(c => `<i style="background:${esc(c.hex)}"></i>`).join('')}</span>${pill}</span>`;
  }
  const pill = s.kind === 'website' && s.website && s.website.category ? `<span class="cat-pill">${esc(s.website.category)}</span>` : '';
  return `<span class="t" style="background-image:url('aura://library/shot/${s.id}/thumb.jpg')">${pill}</span>`;
}

function collectionPillsForCard(s) {
  const cols = data.collections || [];
  const ids = Array.isArray(s.collectionIds) ? s.collectionIds : [];
  if (!ids.length || !cols.length) return '';
  const names = cols.filter(c => ids.includes(c.id)).slice(0, 2).map(c => `<span class="col-pill">${esc(c.name)}</span>`).join('');
  return names ? `<span class="col-pills">${names}</span>` : '';
}

function draw() {
  const c = data.counts || {};
  const cols = data.collections || [];
  let nav = KINDS.map(([k, n]) => `<button class="k ${kind === k && !space && !collectionId ? 'on' : ''}" data-kind="${k}">${n}<span>${c[k] || 0}</span></button>`).join('');
  nav += `<div class="h lab"><span>Collections</span><button type="button" class="nav-add" id="newColBtn" title="New collection" aria-label="New collection">${icon('plus', 13)}</button></div>`;
  if (addingCol) nav += `<input class="nav-col-in" id="newColIn" placeholder="Collection name…" maxlength="48" autocomplete="off" spellcheck="false">`;
  if (cols.length) {
    nav += cols.map(col => `<button class="k ${collectionId === col.id ? 'on' : ''}" data-col="${esc(col.id)}"><span class="trunc" style="font-family:var(--ui);color:inherit">${esc(col.name)}</span><span>${col.count || 0}</span></button>`).join('');
  } else if (!addingCol) {
    nav += `<div style="padding:4px 10px;font-size:11.5px;color:var(--mute)">No collections yet</div>`;
  }
  nav += `<div class="h lab"><span>Spaces</span></div>` + data.spaces.map(sp => `<button class="k ${space === sp.id ? 'on' : ''}" data-space="${sp.id}">${esc(sp.name)}</button>`).join('');
  if (data.hasAi && (c.all || 0) > 0) {
    nav += `<div class="nav-retag"><button type="button" class="k" id="retagAllBtn" title="Use AI to tag untagged saves in your library"><span>${icon('sparkles', 13)} AI auto-tag library</span></button></div>`;
  }
  $('#nav').innerHTML = nav;
  if (addingCol) {
    const ci = $('#newColIn');
    if (ci && document.activeElement !== ci) setTimeout(() => ci.focus(), 10);
  }

  const activeCol = collectionId ? cols.find(x => x.id === collectionId) : null;
  $('#colBarWrap').innerHTML = activeCol
    ? `<div class="col-bar"><input id="colRenameIn" value="${esc(activeCol.name)}" maxlength="48" spellcheck="false" aria-label="Collection name"><small>${activeCol.count || 0} ${(activeCol.count || 0) === 1 ? 'item' : 'items'}</small><button type="button" class="btn sm" data-act="delCol">Delete collection</button></div>`
    : '';

  const spaceOpts = `<option value="">All spaces</option>` + data.spaces.map(sp => `<option value="${esc(sp.id)}" ${space === sp.id ? 'selected' : ''}>${esc(sp.name)}</option>`).join('');
  $('#chips').innerHTML = KINDS.map(([k, n]) => `<button class="chip ${kind === k && !space ? 'on' : ''}" data-kind="${k}">${n}${collectionId ? ` (${c[k] || 0})` : ''}</button>`).join('') +
    `<select class="space-sel" id="spaceSel" aria-label="Filter by space">${spaceOpts}</select>` +
    `<span class="meta">${data.saves.length} ${$('#q').value.trim() ? (data.saves.length === 1 ? 'save matches' : 'saves match') : (data.saves.length === 1 ? 'save' : 'saves')}</span>`;
  if (!data.saves.length) {
    const emptyTitle = activeCol ? `Nothing in ${esc(activeCol.name)} yet` : `Nothing in ${esc(KINDS.find(x => x[0] === kind)?.[1] || 'Library')} yet`;
    $('#grid').innerHTML = $('#q').value.trim() || space
      ? `<div class="empty" style="grid-column:1/-1">${icon('search', 24)}<b>Nothing matches</b><span>Try fewer words, or describe the site, color, typeface or visual style.</span></div>`
      : `<div class="empty" style="grid-column:1/-1">${icon('camera', 24)}<b>${emptyTitle}</b><span>${activeCol ? 'Assign items to this collection from any item panel or right from the Saved toast.' : 'Press ⌘S on any site to save websites, illustrations, images, typography, colors, or area snapshots.'}</span></div>`;
  } else {
    $('#grid').innerHTML = data.saves.map(s => `<div class="card ${sel === s.id ? 'on' : ''}" data-id="${s.id}" role="button" tabindex="0">${thumb(s)}<button class="cdel" data-del="${s.id}" title="Delete specimen" aria-label="Delete specimen">${icon('trash', 13)}</button><span class="m"><b class="trunc">${esc(cardTitle(s))}</b><span class="trunc">${esc(cardSub(s))}</span>${collectionPillsForCard(s)}</span></div>`).join('');
  }
  drawDetail();
}

function renderPalette(colours, bare = false) {
  if (!colours || !colours.length) return '';
  const rows = colours.map(c => `<button class="col" data-copy="${esc(c.hex)}"><i style="background:${esc(c.hex)}"></i><b>${esc(c.hex.slice(1))}</b><span>${esc(c.role || 'Swatch')}</span></button>`).join('');
  return bare ? `<div>${rows}</div>` : `<div><h2>Colors<em>click to copy</em></h2>${rows}</div>`;
}

function renderSiteFaces(faces) {
  if (!faces || !faces.length) return '';
  return `<div><h2>Typography<em>${faces.length} ${faces.length === 1 ? 'typeface' : 'typefaces'}</em></h2>${faces.map(f => {
    const prof = f.profile || {};
    const href = (f.url && !/fontsinuse\.com\/search/i.test(f.url)) ? f.url : ((prof.url && !/fontsinuse\.com\/search/i.test(prof.url)) ? prof.url : '');
    const linkLabel = prof.sourceLabel || (/Google Fonts/i.test(f.licence || '') ? 'Google Fonts' : /Fontshare/i.test(f.licence || '') ? 'Fontshare' : /Fontsource/i.test(f.licence || '') ? 'Fontsource' : (prof.foundry || 'Find font'));
    const tag = prof.classification ? ` · ${prof.classification}` : '';
    const isFree = !!(prof.free || /Google Fonts|Fontsource|Fontshare|Open source|System|free/i.test(f.licence || ''));
    const alts = (prof.freeAlternatives || []).filter(Boolean);
    const altHtml = alts.length && !isFree
      ? `<div class="falts"><span>Free alt:</span>${alts.map(a => { const nm = typeof a === 'string' ? a : a.name; const u = (typeof a === 'object' && a.url) ? a.url : `https://fonts.google.com/?query=${encodeURIComponent(nm)}`; return `<a class="flink" href="#" data-open="${esc(u)}">${esc(nm)}</a>`; }).join('')}</div>`
      : '';
    return `<div class="face"><span class="s" style="font-family:${esc(f.stack)};font-weight:${esc(f.weight)}">${esc(f.family)}</span><div class="d"><span>${esc(f.role || 'Body')}${esc(tag)}</span>${href ? `<a class="flink" href="${esc(href)}" data-open="${esc(href)}">${esc(linkLabel)} ${icon('ext', 11)}</a>` : `<span>${esc(f.licence || '')}</span>`}</div>${altHtml}</div>`;
  }).join('')}</div>`;
}

function syncTypefaceFonts(fam, sourceUrl, faceUrl, whereToFind, activePair) {
  let styleEl = document.getElementById('tpDynamicFonts');
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'tpDynamicFonts';
    document.head.appendChild(styleEl);
  }
  const safeFam = String(fam || '').replace(/['"\\]/g, '');
  const safeSrc = (sourceUrl && /^https?:/i.test(sourceUrl)) ? sourceUrl.replace(/['"\\()]/g, '') : '';
  styleEl.textContent = (safeFam && safeSrc)
    ? `@font-face { font-family: '${safeFam}'; src: url('${safeSrc}'); font-display: swap; }`
    : '';

  const gfFamilies = [];
  if (safeFam && (/Google Fonts/i.test(whereToFind || '') || /fonts\.google\.com\/specimen/i.test(faceUrl || ''))) {
    gfFamilies.push(safeFam);
  }
  if (activePair && !/^(Geist|Geist Mono|-apple-system|system-ui)$/i.test(activePair)) {
    gfFamilies.push(activePair);
  }
  let linkEl = document.getElementById('tpGoogleFontLink');
  if (gfFamilies.length) {
    const query = [...new Set(gfFamilies)].map(f => `family=${encodeURIComponent(f).replace(/%20/g, '+')}:wght@400;500;600;700`).join('&');
    const href = `https://fonts.googleapis.com/css2?${query}&display=swap`;
    if (!linkEl) {
      linkEl = document.createElement('link');
      linkEl.id = 'tpGoogleFontLink';
      linkEl.rel = 'stylesheet';
      document.head.appendChild(linkEl);
    }
    if (linkEl.getAttribute('href') !== href) linkEl.setAttribute('href', href);
  } else if (linkEl) {
    linkEl.remove();
  }
}

function motionLabel(raw) {
  const m = String(raw || '').trim().toLowerCase();
  if (!m || m === 'still') return 'Static layout';
  if (m === 'subtle') return 'Subtle motion';
  if (m === 'rich' || m === 'kinetic') return 'Rich motion';
  return raw;
}

function renderOrgSection(s, placeholder, includeRetag = true) {
  const cols = data.collections || [];
  const itemCols = Array.isArray(s.collectionIds) ? s.collectionIds : [];
  const colChips = cols.map(col => {
    const on = itemCols.includes(col.id);
    return `<button type="button" class="col-chip ${on ? 'on' : ''}" data-detcol="${esc(col.id)}" title="${on ? 'Remove from collection' : 'Add to collection'}">${on ? '✓ ' : '+ '}${esc(col.name)}</button>`;
  }).join('');
  const userTags = Array.isArray(s.userTags) ? s.userTags : [];
  const autoTags = (Array.isArray(s.autoTags) ? s.autoTags : []).filter(tg => !userTags.includes(tg));
  const tagChips = userTags.map(tg => `<span class="tag-chip tag-user" data-qtag="${esc(tg)}" title="Filter by tag">${esc(tg)}<button class="tag-x" data-rmtag="${esc(tg)}" title="Remove tag" aria-label="Remove tag">&times;</button></span>`).join('') +
    autoTags.map(tg => `<span class="tag-chip" data-qtag="${esc(tg)}" title="Auto tag · click to search">${esc(tg)}</span>`).join('');
  const retagBtn = includeRetag
    ? `<button type="button" class="ai-pill-btn" id="retagBtn" title="${data.hasAi ? 'Analyze & tag using AI' : 'Configure an AI key in Settings first'}">${icon('sparkles', 11)} Re-tag AI</button>`
    : '';
  return `<div class="tp-org">
    <div class="tp-org-hd"><b>Organize &amp; Note</b>${retagBtn}</div>
    <div class="tp-org-row">
      <span class="tp-org-lbl">${icon('folder', 11)} Collections</span>
      <div class="tags tp-org-pills">${colChips}<button type="button" class="tp-mini-btn" id="tpColToggle">${tpState.showCol ? 'Done' : '+ Collection'}</button></div>
      ${tpState.showCol ? `<div class="tag-add"><input id="detColIn" placeholder="New collection…" maxlength="48" autocomplete="off"><button type="button" id="detColAddBtn">Create</button></div>` : ''}
    </div>
    <div class="tp-org-row">
      <span class="tp-org-lbl">Tags</span>
      <div class="tags tp-org-pills" id="detTags">${tagChips}<button type="button" class="tp-mini-btn" id="tpTagToggle">${tpState.showTag ? 'Done' : '+ Tag'}</button></div>
      ${tpState.showTag ? `<div class="tag-add"><input id="tagInput" placeholder="Add tags (e.g. minimal, hero)..." autocomplete="off"><button type="button" id="tagAddBtn">Add</button></div>` : ''}
    </div>
    <textarea id="note" class="tp-note-compact${s.note ? ' has-val' : ''}" placeholder="${esc(placeholder)}">${esc(s.note || '')}</textarea>
  </div>`;
}

async function drawDetail(force = false) {
  const aside = $('#aside');
  if (!sel) { aside.classList.remove('on'); return; }
  const activeEl = document.activeElement;
  if (!force && aside.classList.contains('on') && activeEl && $('#det').contains(activeEl) && ['title', 'note', 'tagInput', 'detColIn', 'tpSample', 'catNewIn'].includes(activeEl.id) && $('#det').dataset.id === sel) {
    return;
  }
  const s = data.saves.find(x => x.id === sel) || await A.call('lib:get', { id: sel });
  if (!s) { sel = null; aside.classList.remove('on'); return; }
  aside.classList.add('on');
  $('#det').dataset.id = sel;

  const look = s.look || {};
  const srcShot = previewUrl(s);
  const titleVal = s.kind === 'type' ? ((s.typeMeta && s.typeMeta.family) || (s.type && s.type.family) || s.title || '') : (s.title || '');
  $('#det').classList.add('tp-mode');
  if (s.kind === 'website') {
    $('#det').classList.add('tp-mode');
    if (tpState.id !== sel) tpState = { id: sel, surf: 'light', size: 28, pairIdx: 0, showCol: false, showTag: false, addingCat: false, customText: '' };
    const w = s.website || {};
    const st = look.style || {};
    const cat = w.category || 'Web Reference';
    const summaryText = w.aiSummary || st.reason || look.description || '';
    const aboutTitle = w.madeBy ? `${cat} by ${w.madeBy}` : cat;
    const styleTags = (st.tags && st.tags.length) ? st.tags.slice(0, 2).join(' · ') : (look.dark ? 'Dark ground' : 'Light ground');
    const styleLine = [w.styleName || st.name || 'Web Reference', styleTags].filter(Boolean).join(' · ');
    const motionText = motionLabel(look.values && look.values.motion);
    const colsList = Array.isArray(look.colours) ? look.colours.slice(0, 5) : [];
    const facesList = Array.isArray(look.faces) ? look.faces.slice(0, 4) : [];

    const cols = data.collections || [];
    const itemCols = Array.isArray(s.collectionIds) ? s.collectionIds : [];
    const colChips = cols.map(col => {
      const on = itemCols.includes(col.id);
      return `<button type="button" class="col-chip ${on ? 'on' : ''}" data-detcol="${esc(col.id)}" title="${on ? 'Remove from collection' : 'Add to collection'}">${on ? '✓ ' : '+ '}${esc(col.name)}</button>`;
    }).join('');
    const userTags = Array.isArray(s.userTags) ? s.userTags : [];
    const autoTags = (Array.isArray(s.autoTags) ? s.autoTags : []).filter(tg => !userTags.includes(tg));
    const tagChips = userTags.map(tg => `<span class="tag-chip tag-user" data-qtag="${esc(tg)}" title="Filter by tag">${esc(tg)}<button class="tag-x" data-rmtag="${esc(tg)}" title="Remove tag" aria-label="Remove tag">&times;</button></span>`).join('') +
      autoTags.map(tg => `<span class="tag-chip" data-qtag="${esc(tg)}" title="Auto tag · click to search">${esc(tg)}</span>`).join('');
    const retagBtn = `<button type="button" class="ai-pill-btn" id="retagBtn" title="${data.hasAi ? 'Analyze & tag using AI' : 'Configure an AI key in Settings first'}">${icon('sparkles', 11)} Re-tag AI</button>`;

    const cats = Array.isArray(data.categories) && data.categories.length ? data.categories : ['Portfolio', 'Design Studio', 'Product & Dev Tool', 'Product & SaaS', 'Design Showcase', 'Editorial', 'Typography & Type', 'Commerce & Product', 'Web App', '3D & Interactive', 'Web Reference'];
    const curCat = cat;
    const allCats = curCat && !cats.includes(curCat) ? [curCat, ...cats] : cats;
    const catSelect = tpState.addingCat
      ? `<span class="tp-cat-new"><input id="catNewIn" placeholder="New category…" maxlength="36" autocomplete="off"><button type="button" id="catNewAdd">Add</button><button type="button" class="cancel" id="catNewCancel" aria-label="Cancel">×</button></span>`
      : `<select class="cat-sel tp-cat-sel" id="catSel" title="Change website category">${allCats.map(ct => `<option value="${esc(ct)}" ${ct === curCat ? 'selected' : ''}>${esc(ct)}</option>`).join('')}<option value="__new__">+ Add category…</option></select>`;

    const hd = `<div class="tp-hd">
      <div class="tp-hd-l">
        <div class="tp-aa">${icon('globe', 16)}</div>
        <div class="tp-hd-meta">
          <div class="tp-hd-top">
            <h1 class="tp-title">${esc(titleVal)}</h1>
            ${catSelect}
          </div>
          <div class="tp-sub">Saved ${esc(ago(s.created))} · <a href="${esc(s.url)}" data-open="${esc(s.url)}">${esc(s.host || 'web')}</a></div>
        </div>
      </div>
      <button class="x" data-act="close" title="Close">${icon('x', 14)}</button>
    </div>`;

    const hero = `<div class="tp-stage" style="background:var(--well)">
      ${srcShot ? `<div class="wb-shot">
        <div class="wb-shot-bar">
          <span class="wb-shot-dots"><i></i><i></i><i></i><span style="margin-left:4px">Captured preview</span></span>
          <button type="button" class="wb-shot-full" data-act="viewFull">View full</button>
        </div>
        <img src="${esc(srcShot)}" alt="${esc(titleVal)}" data-act="viewFull">
      </div>` : ''}
      <div class="wb-about">
        <div class="wb-about-title">${esc(aboutTitle)}</div>
        ${summaryText ? `<div class="wb-about-desc">${esc(summaryText)}</div>` : ''}
      </div>
      <div class="wb-meta-ft"><span>${esc(styleLine)}</span><em>${esc(motionText)}</em></div>
    </div>`;

    const palCard = colsList.length
      ? `<div class="tp-card">
          <div class="tp-card-hd"><span class="tp-card-title">Palette (${colsList.length})</span><span class="tp-card-sub">Click swatch to copy</span></div>
          ${renderPalette(colsList, true)}
        </div>`
      : '';

    const typeCard = facesList.length
      ? `<div class="tp-card">
          <div class="tp-card-hd"><span class="tp-card-title">Typography (${facesList.length})</span><span class="tp-card-sub">Extracted</span></div>
          <div class="tp-swaps-list">${facesList.map(f => {
            const p = f.profile || {};
            const cls = p.classification || 'Typeface';
            const badge = p.sourceLabel || f.licence || 'Web font';
            const href = f.url || p.url || '';
            return `<div class="tp-swap"><div class="tp-swap-l"><b style="font-family:${esc(f.stack || f.family)}">${esc(f.family)}</b><span>${esc(f.role || 'Body')} · ${esc(cls)}</span></div>${href ? `<a href="${esc(href)}" data-open="${esc(href)}">${esc(badge)}</a>` : `<span style="font:500 10px var(--mono);color:var(--mute)">${esc(badge)}</span>`}</div>`;
          }).join('')}</div>
        </div>`
      : '';

    const orgSec = renderOrgSection(s, 'Add a quick note on why you saved this site…', true);

    const ft = `<div class="tp-ft">
      <button type="button" class="btn pri" data-open="${esc(s.url)}">${icon('ext', 14)}Open website</button>
      ${colsList.length ? `<button type="button" class="btn sec" data-act="css">Copy CSS tokens</button>` : ''}
      <button type="button" class="btn del" data-act="del" title="Delete website" aria-label="Delete website">${icon('trash', 14)}</button>
    </div>`;

    $('#det').innerHTML = `${hd}<div class="tp-scroll">${hero}${(palCard || typeCard) ? `<div class="tp-sec">${palCard}${typeCard}</div>` : ''}${orgSec}</div>${ft}`;
    return;
  } else if (s.kind === 'type') {
    $('#det').classList.add('tp-mode');
    if (tpState.id !== sel) {
      tpState = { id: sel, surf: 'light', size: 28, pairIdx: 0, showCol: false, showTag: false, customText: '' };
    }
    const t = s.type || {};
    const m = s.typeMeta || {};
    const fam = m.family || t.family || titleVal;
    const faceUrl = m.url || t.url || '';
    const typeTags = (m.tags && m.tags.length) ? m.tags : [m.classification || 'Typeface'];
    const isFree = !!(m.free || /Google Fonts|Fontsource|Fontshare|Open source|System|free|OFL|MIT|SIL/i.test(m.whereToFind || m.licence || typeTags.join(' ')));
    const licensePill = isFree ? 'Free OFL' : 'Commercial';
    const licenseClass = isFree ? 'free' : 'paid';
    const cssStack = `font-family: ${t.stack || fam};${t.weight ? ` font-weight: ${t.weight};` : ''}`;
    const sampleText = tpState.customText || 'Designed for clarity at scale.';
    const classificationLabel = m.classification || 'Typeface';
    const weightLabel = t.weight ? `${t.weight}` : 'Regular';
    const trackingLabel = t.letterSpacing && t.letterSpacing !== 'normal' ? t.letterSpacing : '0em';
    const foundryName = (m.whereToFind && m.whereToFind !== 'Fonts In Use') ? m.whereToFind : (m.sourceLabel || 'Web Font Search');
    const cleanCreator = (m.creator && !/^Independent Foundry/i.test(m.creator)) ? m.creator : '';
    const cleanYear = (m.year && !/^Web release$/i.test(m.year)) ? m.year : '';
    const creatorYear = [cleanCreator, cleanYear].filter(Boolean).join(' · ') || (m.sourceLabel && m.sourceLabel !== 'Find font' ? m.sourceLabel : '');
    let faceHost = '';
    try { faceHost = faceUrl ? new URL(faceUrl).hostname.replace(/^www\./, '') : ''; } catch (_) {}
    const rawSwaps = Array.isArray(m.freeAlternatives) && m.freeAlternatives.length
      ? m.freeAlternatives
      : (!isFree
          ? [
              { name: 'Geist', note: 'Google Fonts · OFL', url: 'https://fonts.google.com/specimen/Geist' },
              { name: 'Inter', note: 'Google Fonts · OFL', url: 'https://fonts.google.com/specimen/Inter' }
            ]
          : []);
    const swaps = rawSwaps.filter(sw => {
      const nm = (typeof sw === 'string' ? sw : (sw.family || sw.name || '')).toLowerCase();
      return nm && nm !== fam.toLowerCase();
    });
    const pairings = Array.isArray(m.pairings) && m.pairings.length ? m.pairings : ['Inter', 'Geist', 'Space Mono'];
    const activePairIdx = Math.min(tpState.pairIdx, pairings.length - 1);
    const activePair = pairings[activePairIdx] || 'Inter';
    const pairIsMono = /mono|code|courier/i.test(activePair);
    const pairIsSerif = !pairIsMono && /serif|newsreader|fraunces|redaction|garamond|georgia|editorial/i.test(activePair);
    const pairStack = pairIsMono
      ? `'${activePair}', 'Geist Mono', ui-monospace, monospace`
      : pairIsSerif
        ? `'${activePair}', 'Iowan Old Style', Georgia, 'Times New Roman', serif`
        : `'${activePair}', 'Geist', -apple-system, sans-serif`;
    const famStack = `'${fam.replace(/['"\\]/g, '')}', ${t.stack || 'var(--ui)'}`;
    syncTypefaceFonts(fam, t.sourceUrl, faceUrl, m.whereToFind, activePair);

    const cols = data.collections || [];
    const itemCols = Array.isArray(s.collectionIds) ? s.collectionIds : [];
    const colChips = cols.map(col => {
      const on = itemCols.includes(col.id);
      return `<button type="button" class="col-chip ${on ? 'on' : ''}" data-detcol="${esc(col.id)}" title="${on ? 'Remove from collection' : 'Add to collection'}">${on ? '✓ ' : '+ '}${esc(col.name)}</button>`;
    }).join('');
    const userTags = Array.isArray(s.userTags) ? s.userTags : [];
    const autoTags = (Array.isArray(s.autoTags) ? s.autoTags : []).filter(tg => !userTags.includes(tg));
    const tagChips = userTags.map(tg => `<span class="tag-chip tag-user" data-qtag="${esc(tg)}" title="Filter by tag">${esc(tg)}<button class="tag-x" data-rmtag="${esc(tg)}" title="Remove tag" aria-label="Remove tag">&times;</button></span>`).join('') +
      autoTags.map(tg => `<span class="tag-chip" data-qtag="${esc(tg)}" title="Auto tag · click to search">${esc(tg)}</span>`).join('');
    const retagBtn = `<button type="button" class="ai-pill-btn" id="retagBtn" title="${data.hasAi ? 'Analyze & tag using AI' : 'Configure an AI key in Settings first'}">${icon('sparkles', 11)} Re-tag AI</button>`;

    const hd = `<div class="tp-hd">
      <div class="tp-hd-l">
        <div class="tp-aa" style="font-family:${esc(t.stack || fam)}">Aa</div>
        <div class="tp-hd-meta">
          <div class="tp-hd-top">
            <h1 class="tp-title">${esc(titleVal)}</h1>
            <span class="tp-pill ${licenseClass}">${licensePill}</span>
          </div>
          <div class="tp-sub">Saved ${esc(ago(s.created))} · <a href="${esc(s.url)}" data-open="${esc(s.url)}">${esc(s.host || 'web')}</a></div>
        </div>
      </div>
      <button class="x" data-act="close" title="Close">${icon('x', 14)}</button>
    </div>`;

    const stage = `<div class="tp-stage surf-${tpState.surf}">
      <div class="tp-stage-bar">
        <div class="tp-seg">
          <button type="button" class="${tpState.surf === 'light' ? 'on' : ''}" data-tpsurf="light" title="Light surface" aria-label="Light surface">${icon('sun', 12)}</button>
          <button type="button" class="${tpState.surf === 'dark' ? 'on' : ''}" data-tpsurf="dark" title="Dark surface" aria-label="Dark surface">${icon('moon', 12)}</button>
        </div>
        <div class="tp-sizes">
          ${[14, 28, 42].map(sz => `<button type="button" class="${tpState.size === sz ? 'on' : ''}" data-tpsize="${sz}">${sz}px</button>`).join('')}
        </div>
        <button type="button" class="tp-copycss" data-tpcss="${esc(cssStack)}">${icon('copy', 12)} Copy CSS</button>
      </div>
      <div id="tpSample" class="tp-sample" contenteditable="true" spellcheck="false" style="font-family:${esc(famStack)};font-weight:${esc(t.weight || 500)};font-style:${esc(t.style || 'normal')};font-size:${tpState.size}px">${esc(sampleText)}</div>
      ${m.usage ? `<div class="tp-usage">${esc(m.usage)}</div>` : ''}
      <div class="tp-stage-ft"><span>${esc(classificationLabel)} · ${esc(weightLabel)} · ${esc(trackingLabel)}</span></div>
    </div>`;

    const licBody = foundryName === 'Web Font Search'
      ? `Detected on <b>${esc(s.host || 'the web')}</b>. Verify licensing on the foundry or specimen page before production use.`
      : `Published by <b>${esc(foundryName)}</b>. ${isFree ? 'Open-source license — free for personal and commercial use.' : 'Starter trial for personal mockups; license needed for production.'}`;

    const licCard = `<div class="tp-card">
      <div class="tp-card-hd"><span class="tp-card-title"><span class="tp-dot ${licenseClass}"></span>${isFree ? 'Free &amp; Open-Source License' : 'Commercial License'}</span>${creatorYear ? `<span class="tp-card-sub">${esc(creatorYear)}</span>` : ''}</div>
      <div class="tp-card-body">${licBody}</div>
      ${faceUrl ? `<a class="tp-card-link" href="${esc(faceUrl)}" data-open="${esc(faceUrl)}"><span>${esc(faceHost || m.sourceLabel || 'Open specimen')}</span>${icon('ext', 11)}</a>` : ''}
    </div>`;

    const swapsCard = swaps.length
      ? `<div class="tp-card">
          <div class="tp-card-hd"><span class="tp-card-title"><span class="tp-dot free"></span>Closest Free Open-Source Swaps</span></div>
          <div class="tp-swaps-list">${swaps.map(sw => {
            const sf = typeof sw === 'string' ? sw : (sw.family || sw.name || '');
            const sn = (typeof sw === 'object' && sw.note) ? sw.note : 'Google Fonts · OFL';
            const su = (typeof sw === 'object' && sw.url) ? sw.url : ('https://fonts.google.com/?query=' + encodeURIComponent(sf));
            return `<div class="tp-swap"><div class="tp-swap-l"><b>${esc(sf)}</b><span>${esc(sn)}</span></div><a href="${esc(su)}" data-open="${esc(su)}">Open</a></div>`;
          }).join('')}</div>
        </div>`
      : '';

    const kickerStyle = pairIsMono ? `font-family:${esc(pairStack)}` : `font-family:${esc(famStack)}`;
    const headStyle = pairIsSerif ? `font-family:${esc(pairStack)};font-weight:500;font-size:16px` : `font-family:${esc(famStack)}`;
    const bodyStyle = pairIsMono ? `font-family:${esc(famStack)}` : `font-family:${esc(pairStack)}`;
    const pairCopy = pairIsMono
      ? `${fam} carries headings and body while ${activePair} sets crisp technical metadata.`
      : pairIsSerif
        ? `${activePair} brings editorial contrast to headlines while ${fam} keeps UI copy clear.`
        : `${fam} sets the primary voice while ${activePair} supports clean interface hierarchy.`;

    const pairingSec = `<div class="tp-sec">
      <div class="tp-pair-hd"><b>Preview with a pairing</b><div class="tp-pair-pills">${pairings.map((p, idx) => `<button type="button" class="${idx === activePairIdx ? 'on' : ''}" data-tppair="${idx}">${esc(p)}</button>`).join('')}</div></div>
      <div class="tp-pair-preview">
        <div class="tp-pair-kicker" style="${kickerStyle}">CHANNEL 01 · 128 BPM</div>
        <div class="tp-pair-head" style="${headStyle}">${esc(fam)} + ${esc(activePair)}</div>
        <div class="tp-pair-copy" style="${bodyStyle}">${esc(pairCopy)}</div>
      </div>
    </div>`;

    const orgSec = `<div class="tp-org">
      <div class="tp-org-hd"><b>Organize &amp; Note</b>${retagBtn}</div>
      <div class="tp-org-row">
        <span class="tp-org-lbl">${icon('folder', 11)} Collections</span>
        <div class="tags tp-org-pills">${colChips}<button type="button" class="tp-mini-btn" id="tpColToggle">${tpState.showCol ? 'Done' : '+ Collection'}</button></div>
        ${tpState.showCol ? `<div class="tag-add"><input id="detColIn" placeholder="New collection…" maxlength="48" autocomplete="off"><button type="button" id="detColAddBtn">Create</button></div>` : ''}
      </div>
      <div class="tp-org-row">
        <span class="tp-org-lbl">Tags</span>
        <div class="tags tp-org-pills" id="detTags">${tagChips}<button type="button" class="tp-mini-btn" id="tpTagToggle">${tpState.showTag ? 'Done' : '+ Tag'}</button></div>
        ${tpState.showTag ? `<div class="tag-add"><input id="tagInput" placeholder="Add tags (e.g. mono, display)..." autocomplete="off"><button type="button" id="tagAddBtn">Add</button></div>` : ''}
      </div>
      <textarea id="note" class="tp-note-compact${s.note ? ' has-val' : ''}" placeholder="Add a quick note on where to use ${esc(fam)}…">${esc(s.note || '')}</textarea>
    </div>`;

    const ft = `<div class="tp-ft">
      ${faceUrl ? `<button type="button" class="btn pri" data-open="${esc(faceUrl)}">${icon('ext', 14)}Open specimen</button>` : ''}
      <button type="button" class="btn sec" data-open="${esc(s.url)}">Visit site</button>
      <button type="button" class="btn del" data-act="del" title="Delete specimen" aria-label="Delete specimen">${icon('trash', 14)}</button>
    </div>`;

    $('#det').innerHTML = `${hd}<div class="tp-scroll">${stage}<div class="tp-sec">${licCard}${swapsCard}</div>${pairingSec}${orgSec}</div>${ft}`;
    return;
  }

  // COLOR, ILLUSTRATION, IMAGE & AREA Dossiers (consistent with Typeface & Website v2)
  let tileHtml = icon('library', 16);
  let kindBadge = KIND_ONE[s.kind] || 'Saved';
  let stageHtml = '';
  let detailCards = '';
  let secBtn = '';

  if (s.kind === 'colour') {
    tileHtml = `<span style="width:18px;height:18px;border-radius:6px;background:${esc(s.colour)};border:1px solid rgba(127,127,127,.35);display:block"></span>`;
    const comp = s.complementary || compHex(s.colour);
    const cm = s.colourMeta || {};
    kindBadge = cm.wcag ? `${cm.wcag} · ${cm.ratio}:1` : 'Color Swatch';
    stageHtml = `<div class="tp-stage" style="background:var(--well)">
      <div class="comp-pair">
        <button type="button" class="cbox" data-copy="${esc(s.colour)}"><span class="swbox" style="background:${esc(s.colour)}"></span><b>${esc(s.colour)}</b><span>Saved color · click to copy</span></button>
        <button type="button" class="cbox" data-copy="${esc(comp.hex)}"><span class="swbox" style="background:${esc(comp.hex)}"></span><b>${esc(comp.hex)}</b><span>${esc(comp.label)}</span></button>
      </div>
    </div>`;
    if (cm.bestInk) {
      detailCards = `<div class="tp-sec"><div class="tp-card">
        <div class="tp-card-hd"><span class="tp-card-title">Contrast &amp; Token</span><span class="tp-card-sub">${esc(cm.wcag)} (${esc(cm.ratio)}:1)</span></div>
        <div class="kv">
          <div><label>Accessible ink</label><b>${esc(cm.bestInk)}</b></div>
          <div><label>CSS variable</label><b>${esc(cm.cssVar || s.cssVar || 'None detected')}</b></div>
        </div>
      </div></div>`;
    }
    secBtn = `<button type="button" class="btn sec" data-copy="${esc(s.colour)}">Copy hex</button>`;
  } else if (s.kind === 'illustration') {
    tileHtml = icon('sparkles', 16);
    const il = s.illustration || {};
    kindBadge = il.medium || 'Illustration';
    const illUrl = il.svgDataUri || srcShot;
    const aiTags = (s.aiTags && s.aiTags.length) ? s.aiTags : [il.style, il.medium].filter(Boolean);
    stageHtml = `<div class="tp-stage" style="background:var(--well)">
      ${illUrl ? `<div class="wb-shot" style="background:#121212"><div class="wb-shot-bar" style="background:var(--plate)"><span class="wb-shot-dots"><i></i><i></i><i></i><span style="margin-left:4px">Vector / Artwork</span></span>${srcShot ? `<button type="button" class="wb-shot-full" data-act="viewFull">View full</button>` : ''}</div><img src="${esc(illUrl)}" alt="${esc(titleVal)}" style="object-fit:contain;padding:12px;max-height:190px"></div>` : ''}
      ${il.how ? `<div class="wb-about"><div class="wb-about-title">${esc(il.style || 'Illustration study')}</div><div class="wb-about-desc">${esc(il.how)}</div></div>` : ''}
    </div>`;
    if (aiTags.length) {
      detailCards = `<div class="tp-sec"><div class="tp-card">
        <div class="tp-card-hd"><span class="tp-card-title">Style Attributes</span><span class="tp-card-sub">${esc(il.medium || 'Artwork')}</span></div>
        <div class="tags">${aiTags.map(tg => `<span class="ai">${esc(tg)}</span>`).join('')}</div>
      </div></div>`;
    }
    secBtn = `<button type="button" class="btn sec" data-act="downloadIll">${icon('download', 14)}Download</button>`;
  } else if (s.kind === 'image') {
    tileHtml = icon('camera', 16);
    const im = s.image || {};
    kindBadge = im.width ? `${im.width} × ${im.height}` : 'Image';
    const aiTags = (s.aiTags && s.aiTags.length) ? s.aiTags : ['Image'];
    stageHtml = `<div class="tp-stage" style="background:var(--well)">
      ${srcShot ? `<div class="wb-shot"><div class="wb-shot-bar"><span class="wb-shot-dots"><i></i><i></i><i></i><span style="margin-left:4px">Captured image</span></span><button type="button" class="wb-shot-full" data-act="viewFull">View full</button></div><img src="${esc(srcShot)}" alt="${esc(titleVal)}" data-act="viewFull"></div>` : ''}
      ${s.aiSummary ? `<div class="wb-about"><div class="wb-about-desc">${esc(s.aiSummary)}</div></div>` : ''}
    </div>`;
    detailCards = `<div class="tp-sec"><div class="tp-card">
      <div class="tp-card-hd"><span class="tp-card-title">Image Details</span><span class="tp-card-sub">${esc(kindBadge)}</span></div>
      <div class="tags">${aiTags.map(tg => `<span class="ai">${esc(tg)}</span>`).join('')}</div>
    </div></div>`;
    secBtn = `<button type="button" class="btn sec" data-act="export">${icon('download', 14)}Download</button>`;
  } else if (s.kind === 'area') {
    const am = s.areaMeta || {};
    kindBadge = s.fullPage ? 'Full Page' : (am.uiPattern || 'Area Clip');
    const regions = Array.isArray(am.regions) && am.regions.length ? am.regions : [];
    const desc = s.aiSummary || am.textSample || `Visual snapshot captured from ${s.host || s.url}.`;
    stageHtml = `<div class="tp-stage" style="background:var(--well)">
      ${srcShot ? `<div class="wb-shot"><div class="wb-shot-bar"><span class="wb-shot-dots"><i></i><i></i><i></i><span style="margin-left:4px">${s.fullPage ? 'Full page capture' : 'Area capture'}</span></span><button type="button" class="wb-shot-full" data-act="viewFull">View full</button></div><img src="${esc(srcShot)}" alt="${esc(titleVal)}" data-act="viewFull"></div>` : ''}
      <div class="wb-about"><div class="wb-about-desc">${esc(desc)}</div></div>
    </div>`;
    if (regions.length) {
      detailCards = `<div class="tp-sec"><div class="tp-card">
        <div class="tp-card-hd"><span class="tp-card-title">Detected Regions</span><span class="tp-card-sub">${regions.length} regions</span></div>
        <div class="tags">${regions.map(rg => `<span class="ai">${esc(rg)}</span>`).join('')}</div>
      </div></div>`;
    }
    if (srcShot) secBtn = `<button type="button" class="btn sec" data-act="export">${icon('download', 14)}Export PNG</button>`;
  }

  const hd = `<div class="tp-hd">
    <div class="tp-hd-l">
      <div class="tp-aa">${tileHtml}</div>
      <div class="tp-hd-meta">
        <div class="tp-hd-top">
          <h1 class="tp-title">${esc(titleVal)}</h1>
          <span class="tp-pill type">${esc(kindBadge)}</span>
        </div>
        <div class="tp-sub">Saved ${esc(ago(s.created))} · <a href="${esc(s.url)}" data-open="${esc(s.url)}">${esc(s.host || 'web')}</a></div>
      </div>
    </div>
    <button class="x" data-act="close" title="Close">${icon('x', 14)}</button>
  </div>`;

  const orgSec = renderOrgSection(s, `Add a quick note on this ${(KIND_ONE[s.kind] || 'item').toLowerCase()}…`, s.kind !== 'colour');
  const ft = `<div class="tp-ft">
    <button type="button" class="btn pri" data-open="${esc(s.url)}">${icon('ext', 14)}Open page</button>
    ${secBtn}
    <button type="button" class="btn del" data-act="del" title="Delete ${esc((KIND_ONE[s.kind] || 'item').toLowerCase())}" aria-label="Delete">${icon('trash', 14)}</button>
  </div>`;

  $('#det').innerHTML = `${hd}<div class="tp-scroll">${stageHtml}${detailCards}${orgSec}</div>${ft}`;
}

function triggerDownload(url, filename) {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function openSnapshotModal(s) {
  const url = previewUrl(s);
  if (!url) return;
  $('#modalTitle').textContent = (s.title || s.host || 'Page Snapshot') + (s.host ? ' — ' + s.host : '');
  $('#modalBody').innerHTML = `<img src="${esc(url)}" alt="">`;
  $('#shotModal').classList.add('on');
}

let toastTimer = null, lastDeletedId = null;
function showUndoToast(id, label) {
  lastDeletedId = id;
  $('#toastMsg').textContent = `Deleted "${(label || 'item').slice(0, 32)}"`;
  $('#toast').classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('#toast').classList.remove('on'); lastDeletedId = null; }, 6000);
}
async function deleteItem(id) {
  if (!id) return;
  const item = data && data.saves && data.saves.find(x => x.id === id);
  await A.call('lib:remove', { id });
  if (sel === id) { sel = null; history.replaceState(null, '', '#'); }
  await load();
  showUndoToast(id, item ? cardTitle(item) : 'item');
}
$('#toastUndo').addEventListener('click', async () => {
  if (!lastDeletedId) return;
  const id = lastDeletedId;
  clearTimeout(toastTimer);
  $('#toast').classList.remove('on');
  lastDeletedId = null;
  await A.call('lib:restore', { id });
  await load();
});

let searchTimer = null, saveTimer = null, pendingSave = null;
function flushPendingSave() {
  if (!pendingSave) return;
  clearTimeout(saveTimer);
  saveTimer = null;
  const payload = pendingSave;
  pendingSave = null;
  A.call('lib:update', payload);
}
async function addTagsFromInput() {
  const inp = $('#tagInput');
  if (!inp || !sel) return;
  const raw = inp.value.split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
  if (!raw.length) return;
  const s = data.saves.find(x => x.id === sel);
  const next = [...new Set([...(s && s.userTags ? s.userTags : []), ...raw])];
  if (s) s.userTags = next;
  inp.value = '';
  await A.call('lib:update', { id: sel, userTags: next });
  drawDetail(true);
}
async function removeUserTag(tag) {
  if (!sel) return;
  const s = data.saves.find(x => x.id === sel);
  const next = (s && s.userTags ? s.userTags : []).filter(t => t !== tag);
  if (s) s.userTags = next;
  await A.call('lib:update', { id: sel, userTags: next });
  drawDetail(true);
}

document.addEventListener('input', (e) => {
  if (e.target.id === 'q') { clearTimeout(searchTimer); searchTimer = setTimeout(load, 120); }
  if (e.target.id === 'tpSample') { tpState.customText = e.target.textContent || ''; }
  if (e.target.id === 'title' || e.target.id === 'note') {
    if (e.target.id === 'note') e.target.classList.toggle('has-val', !!e.target.value.trim());
    const targetId = sel;
    if (!targetId) return;
    const title = $('#title') ? $('#title').value : '';
    const note = $('#note') ? $('#note').value : '';
    const item = data.saves.find(x => x.id === targetId);
    if (item) {
      item.title = title;
      item.note = note;
      const cardTitleEl = document.querySelector(`.card[data-id="${targetId}"] .m b`);
      if (cardTitleEl) cardTitleEl.textContent = cardTitle(item);
    }
    pendingSave = { id: targetId, title, note };
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flushPendingSave, 400);
  }
});
document.addEventListener('keydown', async (e) => {
  if (e.target && e.target.id === 'newColIn') {
    if (e.key === 'Enter') {
      e.preventDefault();
      const name = e.target.value.trim();
      addingCol = false;
      if (name) {
        const res = await A.call('lib:col-create', { name });
        if (res && res.collection) { collectionId = res.collection.id; kind = 'all'; space = ''; }
      }
      load();
    } else if (e.key === 'Escape') {
      addingCol = false;
      draw();
    }
    return;
  }
  if (e.target && e.target.id === 'colRenameIn') {
    if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); }
    return;
  }
  if (e.target && e.target.id === 'detColIn' && e.key === 'Enter') {
    e.preventDefault();
    const name = e.target.value.trim();
    if (name && sel) {
      e.target.value = '';
      await A.call('lib:col-create', { name, saveIds: [sel] });
      await load();
    }
    return;
  }
  if (e.target && e.target.id === 'catNewIn') {
    if (e.key === 'Enter') {
      e.preventDefault();
      const name = e.target.value.trim();
      tpState.addingCat = false;
      if (name && sel) await A.call('lib:cat-add', { id: sel, name });
      await load();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      tpState.addingCat = false;
      drawDetail(true);
    }
    return;
  }
  if (e.target && e.target.id === 'tagInput' && (e.key === 'Enter' || e.key === ',')) {
    e.preventDefault();
    addTagsFromInput();
  }
});
document.addEventListener('focusout', async (e) => {
  if (e.target && e.target.id === 'colRenameIn' && collectionId) {
    const name = e.target.value.trim();
    if (name) {
      await A.call('lib:col-rename', { id: collectionId, name });
      await load();
    }
  }
});
document.addEventListener('change', async (e) => {
  if (e.target.id === 'spaceSel') { flushPendingSave(); space = e.target.value; kind = space ? 'all' : 'website'; load(); }
  if (e.target.id === 'catSel' && sel) {
    if (e.target.value === '__new__') {
      tpState.addingCat = true;
      drawDetail(true);
      const inp = $('#catNewIn');
      if (inp) inp.focus();
      return;
    }
    await A.call('lib:update', { id: sel, category: e.target.value });
    await load();
  }
});
document.addEventListener('click', async (e) => {
  if (e.target.id === 'catNewAdd' && sel) {
    const inp = $('#catNewIn');
    const name = inp ? inp.value.trim() : '';
    tpState.addingCat = false;
    if (name) await A.call('lib:cat-add', { id: sel, name });
    await load();
    return;
  }
  if (e.target.id === 'catNewCancel') {
    tpState.addingCat = false;
    drawDetail(true);
    return;
  }
  if (e.target.closest('#newColBtn')) {
    e.stopPropagation();
    addingCol = !addingCol;
    draw();
    return;
  }
  const retagBtn = e.target.closest('#retagBtn');
  if (retagBtn && sel) {
    retagBtn.disabled = true;
    retagBtn.textContent = 'Tagging…';
    const res = await A.call('lib:retag', { id: sel });
    if (res && res.ok) {
      await load();
    } else {
      retagBtn.disabled = false;
      retagBtn.textContent = (res && res.error) ? res.error.slice(0, 44) : 'AI tagging failed';
      setTimeout(() => { if (sel) drawDetail(true); }, 2800);
    }
    return;
  }
  const retagAll = e.target.closest('#retagAllBtn');
  if (retagAll) {
    retagAll.disabled = true;
    const label = retagAll.querySelector('span');
    if (label) label.textContent = 'Tagging library…';
    await A.call('lib:retag-all', { force: false });
    await load();
    return;
  }
  const colNav = e.target.closest('[data-col]');
  if (colNav) {
    flushPendingSave();
    const id = colNav.dataset.col;
    collectionId = collectionId === id ? '' : id;
    kind = collectionId ? 'all' : (kind || 'website');
    space = '';
    return load();
  }
  const detCol = e.target.closest('[data-detcol]');
  if (detCol && sel) {
    await A.call('lib:col-toggle', { saveIds: [sel], collectionId: detCol.dataset.detcol });
    await load();
    return;
  }
  const tpSurf = e.target.closest('[data-tpsurf]');
  if (tpSurf) { tpState.surf = tpSurf.dataset.tpsurf; drawDetail(true); return; }
  if (e.target.id === 'tpFocusTest') { const el = $('#tpSample'); if (el) el.focus(); return; }
  const tpSize = e.target.closest('[data-tpsize]');
  if (tpSize) { tpState.size = Number(tpSize.dataset.tpsize) || 28; drawDetail(true); return; }
  const tpPair = e.target.closest('[data-tppair]');
  if (tpPair) { tpState.pairIdx = Number(tpPair.dataset.tppair) || 0; drawDetail(true); return; }
  const tpCss = e.target.closest('[data-tpcss]');
  if (tpCss) {
    A.call('copy', { text: tpCss.dataset.tpcss });
    tpCss.textContent = 'Copied';
    setTimeout(() => { if (tpCss.isConnected) tpCss.innerHTML = `${icon('copy', 12)} Copy CSS`; }, 1400);
    return;
  }
  if (e.target.closest('#tpColToggle')) {
    tpState.showCol = !tpState.showCol;
    drawDetail(true);
    if (tpState.showCol) { const el = $('#detColIn'); if (el) el.focus(); }
    return;
  }
  if (e.target.closest('#tpTagToggle')) {
    tpState.showTag = !tpState.showTag;
    drawDetail(true);
    if (tpState.showTag) { const el = $('#tagInput'); if (el) el.focus(); }
    return;
  }
  if (e.target.id === 'detColAddBtn' && sel) {
    const inp = $('#detColIn');
    const name = inp ? inp.value.trim() : '';
    if (name) {
      inp.value = '';
      await A.call('lib:col-create', { name, saveIds: [sel] });
      await load();
    }
    return;
  }
  const rm = e.target.closest('[data-rmtag]');
  if (rm) { e.stopPropagation(); return removeUserTag(rm.dataset.rmtag); }
  const qt = e.target.closest('[data-qtag]');
  if (qt) { $('#q').value = qt.dataset.qtag; return load(); }
  if (e.target.id === 'tagAddBtn') { return addTagsFromInput(); }
  const k = e.target.closest('[data-kind]');
  if (k) { flushPendingSave(); kind = k.dataset.kind; space = ''; if (k.closest('#nav')) collectionId = ''; return load(); }
  const sp = e.target.closest('[data-space]');
  if (sp) { flushPendingSave(); space = space === sp.dataset.space ? '' : sp.dataset.space; collectionId = ''; kind = space ? 'all' : 'website'; return load(); }
  const dl = e.target.closest('[data-del]');
  if (dl) {
    e.stopPropagation();
    return deleteItem(dl.dataset.del);
  }
  const c = e.target.closest('.card[data-id]');
  if (c) { flushPendingSave(); sel = sel === c.dataset.id ? null : c.dataset.id; history.replaceState(null, '', sel ? '#' + sel : '#'); return draw(); }
  const cp = e.target.closest('[data-copy]');
  if (cp) { A.call('copy', { text: cp.dataset.copy }); const sm = document.createElement('small'); sm.textContent = 'Copied'; cp.appendChild(sm); setTimeout(() => sm.remove(), 1200); return; }
  const op = e.target.closest('[data-open]');
  if (op) { e.preventDefault(); return A.call('open', { url: op.dataset.open, newTab: true }); }
  const a = e.target.closest('[data-act]');
  if (!a) return;
  if (a.dataset.act === 'close') { flushPendingSave(); sel = null; history.replaceState(null, '', '#'); draw(); }
  if (a.dataset.act === 'css') { const prev = a.textContent; await A.call('lib:css', { id: sel }); a.textContent = 'Copied'; setTimeout(() => { if (a.isConnected) a.textContent = prev; }, 1400); }
  if (a.dataset.act === 'viewFull') {
    const s = data.saves.find(x => x.id === sel) || await A.call('lib:get', { id: sel });
    if (s) openSnapshotModal(s);
  }
  if (a.dataset.act === 'downloadIll') {
    const s = data.saves.find(x => x.id === sel) || await A.call('lib:get', { id: sel });
    if (s && s.illustration && s.illustration.svgDataUri && !s.hasShot) {
      triggerDownload(s.illustration.svgDataUri, (s.title || 'illustration').replace(/[^\w-]+/g, '-').toLowerCase() + '.svg');
      return;
    }
    const fmt = (s && s.illustration && (s.illustration.svgMarkup || s.illustration.svgDataUri)) ? 'svg' : 'png';
    const res = await A.call('lib:export', { id: sel, format: fmt });
    if (res && res.url) triggerDownload(res.url, res.filename || 'illustration.' + fmt);
  }
  if (a.dataset.act === 'export') {
    const res = await A.call('lib:export', { id: sel, format: 'png' });
    if (res && res.url) triggerDownload(res.url, res.filename || 'snapshot.png');
  }
  if (a.dataset.act === 'delCol' && collectionId) {
    const id = collectionId;
    collectionId = '';
    kind = 'all';
    await A.call('lib:col-delete', { id });
    await load();
    return;
  }
  if (a.dataset.act === 'del') { return deleteItem(sel); }
});
$('#modalClose').addEventListener('click', () => $('#shotModal').classList.remove('on'));
$('#shotModal').addEventListener('click', (e) => { if (e.target === $('#shotModal')) $('#shotModal').classList.remove('on'); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && $('#shotModal').classList.contains('on')) { $('#shotModal').classList.remove('on'); return; }
  if (e.key === 'Escape' && sel) { sel = null; draw(); }
  if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') { e.preventDefault(); $('#q').focus(); }
});
window.addEventListener('hashchange', () => {
  const h = parseHash();
  if (h.col) { collectionId = h.col; kind = 'all'; space = ''; sel = null; load(); }
  else { sel = h.sel; collectionId = ''; space = ''; if (h.kind) kind = h.kind; else if (sel) kind = 'all'; load(); }
});
A.on(w => { if (w === 'library') load(); });
load();
