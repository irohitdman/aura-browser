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
  if (h.startsWith('col:')) return { sel: null, col: h.slice(4) };
  return { sel: h || null, col: null };
}
const initHash = parseHash();
let kind = initHash.col || initHash.sel ? 'all' : 'website', space = '', collectionId = initHash.col || '', sel = initHash.sel, addingCol = false;
let data = { saves: [], counts: {}, spaces: [], collections: [] };
let seq = 0;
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

function renderPalette(colours) {
  if (!colours || !colours.length) return '';
  return `<div><h2>Colors<em>click to copy</em></h2>${colours.map(c => `<button class="col" data-copy="${esc(c.hex)}"><i style="background:${esc(c.hex)}"></i><b>${esc(c.hex.slice(1))}</b><span>${esc(c.role || 'Swatch')}</span></button>`).join('')}</div>`;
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

async function drawDetail(force = false) {
  const aside = $('#aside');
  if (!sel) { aside.classList.remove('on'); return; }
  const activeEl = document.activeElement;
  if (!force && aside.classList.contains('on') && activeEl && $('#det').contains(activeEl) && ['title', 'note', 'tagInput', 'detColIn'].includes(activeEl.id) && $('#det').dataset.id === sel) {
    return;
  }
  const s = data.saves.find(x => x.id === sel) || await A.call('lib:get', { id: sel });
  if (!s) { sel = null; aside.classList.remove('on'); return; }
  aside.classList.add('on');
  $('#det').dataset.id = sel;

  const look = s.look || {};
  const srcShot = previewUrl(s);
  const titleVal = s.kind === 'type' ? ((s.typeMeta && s.typeMeta.family) || (s.type && s.type.family) || s.title || '') : (s.title || '');
  let h = `<div class="hd"><input id="title" value="${esc(titleVal)}" spellcheck="false"><button class="x" data-act="del" title="Delete specimen">${icon('trash', 14)}</button><button class="x" data-act="close" title="Close">${icon('x', 14)}</button></div>`;

  // Header visual preview by save kind
  if (s.kind === 'colour') {
    const comp = s.complementary || compHex(s.colour);
    h += `<div class="comp-pair">
      <button class="cbox" data-copy="${esc(s.colour)}"><span class="swbox" style="background:${esc(s.colour)}"></span><b>${esc(s.colour)}</b><span>Saved color · click to copy</span></button>
      <button class="cbox" data-copy="${esc(comp.hex)}"><span class="swbox" style="background:${esc(comp.hex)}"></span><b>${esc(comp.hex)}</b><span>${esc(comp.label)}</span></button>
    </div>`;
  } else if (s.kind === 'illustration') {
    const illUrl = (s.illustration && s.illustration.svgDataUri) || srcShot;
    if (illUrl) h += `<div class="shot" style="padding:18px;display:grid;place-items:center;background:#121212"><img src="${esc(illUrl)}" alt="" style="width:100%;max-height:200px;object-fit:contain"></div>`;
  } else if (srcShot) {
    h += `<div class="shot"><img src="${esc(srcShot)}" alt=""></div>`;
  }

  // Domain + category / studio / timestamp row
  const catPill = s.kind === 'website' && s.website && s.website.category ? `<span class="cat-tag">${esc(s.website.category)}</span>` : '';
  const studioPill = s.kind === 'website' && s.website && s.website.madeBy ? `<span class="cat-tag">Made by ${esc(s.website.madeBy)}</span>` : '';
  h += `<div class="src">${icon('globe', 14)}<a href="#" data-open="${esc(s.url)}" class="trunc">${esc(s.host || s.url)}</a>${catPill}${studioPill}<span>· ${ago(s.created)}</span></div>`;

  // WEBSITE (replaces Looks + traditional bookmarks)
  if (s.kind === 'website') {
    const w = s.website || {};
    h += `<div><h2>Website Look<em>${esc(w.styleName || (look.style && look.style.name) || 'Visual Summary')}</em></h2>
      <div class="spec"><span style="font-size:12.5px;line-height:1.5;color:var(--ink)">${esc(w.aiSummary || (look.style && look.style.reason) || 'Saved website design artifact.')}</span></div></div>`;
    h += renderSiteFaces(look.faces);
    h += renderPalette(look.colours);
  }
  // ILLUSTRATION
  else if (s.kind === 'illustration') {
    const il = s.illustration || {};
    const aiTags = (s.aiTags && s.aiTags.length) ? s.aiTags : [il.style, il.medium].filter(Boolean);
    h += `<div><h2>AI Style Tags<em>${icon('sparkles', 12)}AI analyzed</em></h2>
      <div class="tags">${aiTags.map(t => `<span class="ai">${esc(t)}</span>`).join('')}</div>
      ${il.how ? `<div class="spec" style="margin-top:8px"><span style="color:var(--mute);font-size:12px;line-height:1.45">${esc(il.how)}</span></div>` : ''}</div>`;
  }
  // TYPOGRAPHY (Typeface family, classification tags, origin, link, usage & pairings)
  else if (s.kind === 'type') {
    const t = s.type || {};
    const m = s.typeMeta || {};
    const fam = m.family || t.family || titleVal;
    const faceUrl = m.url || t.url || '';
    const typeTags = (m.tags && m.tags.length) ? m.tags : [m.classification || 'Typeface'];
    h += `<div><h2>Typeface Family<em>${esc(m.classification || 'Typography')}</em></h2>
      <div class="spec" style="font-family:${esc(t.stack || fam)};font-style:${esc(t.style || 'normal')}">
        <span style="font-size:38px;font-weight:${esc(t.weight || 500)};line-height:1.05">${esc(fam)}</span>
        <span style="font-size:16px">${esc(t.sample || 'The quick brown fox jumps over the lazy dog')}</span>
        <span style="font-size:12px;color:var(--mute);line-height:1.4">ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789</span>
      </div></div>`;
    h += `<div><h2>Classification Tags</h2><div class="tags">${typeTags.map(tg => `<span class="ai">${esc(tg)}</span>`).join('')}</div></div>`;
    h += `<div><h2>Foundry & Origin</h2><div class="kv">
      <div><label>Designed / Created by</label><b>${esc(m.creator || 'Independent Foundry')}</b></div>
      <div><label>Released</label><b>${esc(m.year || 'Web release')}</b></div>
      <div style="grid-column:1/-1"><label>Where to find it</label><b>${esc(m.whereToFind && m.whereToFind !== 'Fonts In Use' ? m.whereToFind : (m.sourceLabel || 'Web Font Search'))}</b></div>
    </div></div>`;
    if (m.usage) {
      h += `<div><h2>Where & How to Use</h2><div class="spec"><span style="font-size:12px;line-height:1.5;color:var(--ink)">${esc(m.usage)}</span></div></div>`;
    }
    if (m.pairings && m.pairings.length) {
      h += `<div><h2>Goes Well With<em>Recommended pairings</em></h2><div class="tags">${m.pairings.map(p => `<span class="pair">${esc(p)}</span>`).join('')}</div></div>`;
    }
    if (faceUrl) {
      h += `<button class="btn" data-open="${esc(faceUrl)}">${icon('ext', 14)}Open ${esc(fam)} specimen</button>`;
    }
  }
  // AREAS (cropped area & full-page snapshots)
  else if (s.kind === 'area') {
    h += `<div><h2>${s.fullPage ? 'Page Snapshot' : 'Area Snapshot'}</h2><div class="spec"><span style="color:var(--mute);font-size:12px;line-height:1.45">Visual snapshot captured from ${esc(s.host || s.url)}.</span></div></div>`;
  }
  // IMAGES
  else if (s.kind === 'image') {
    const im = s.image || {};
    const aiTags = (s.aiTags && s.aiTags.length) ? s.aiTags : ['Image'];
    h += `<div><h2>Image Details<em>${im.width ? `${im.width} × ${im.height}` : 'Captured'}</em></h2>
      <div class="tags">${aiTags.map(tg => `<span class="ai">${esc(tg)}</span>`).join('')}</div></div>`;
  }

  const cols = data.collections || [];
  const itemCols = Array.isArray(s.collectionIds) ? s.collectionIds : [];
  const colChips = cols.map(col => {
    const on = itemCols.includes(col.id);
    return `<button type="button" class="col-chip ${on ? 'on' : ''}" data-detcol="${esc(col.id)}" title="${on ? 'Remove from collection' : 'Add to collection'}">${on ? '✓ ' : '+ '}${esc(col.name)}</button>`;
  }).join('');
  h += `<div><h2>Collections<em>${itemCols.length ? `${itemCols.length} selected` : 'Organize'}</em></h2>
    <div class="tags">${colChips || '<span>No collections yet</span>'}</div>
    <div class="tag-add"><input id="detColIn" placeholder="New collection…" maxlength="48" autocomplete="off"><button type="button" id="detColAddBtn">Create</button></div></div>`;

  const userTags = Array.isArray(s.userTags) ? s.userTags : [];
  const autoTags = (Array.isArray(s.autoTags) ? s.autoTags : []).filter(tg => !userTags.includes(tg));
  const tagChips = userTags.map(tg => `<span class="tag-chip tag-user" data-qtag="${esc(tg)}" title="Filter by tag">${esc(tg)}<button class="tag-x" data-rmtag="${esc(tg)}" title="Remove tag" aria-label="Remove tag">&times;</button></span>`).join('') +
    autoTags.map(tg => `<span class="tag-chip" data-qtag="${esc(tg)}" title="Auto tag · click to search">${esc(tg)}</span>`).join('');
  h += `<div><h2>Tags<em>${userTags.length ? `${userTags.length} custom` : 'Auto + custom'}</em></h2>
    <div class="tags" id="detTags">${tagChips || '<span>No tags yet</span>'}</div>
    <div class="tag-add"><input id="tagInput" placeholder="Add tags (e.g. 3d, interactive, hero)..." autocomplete="off"><button type="button" id="tagAddBtn">Add</button></div></div>`;

  h += `<div><h2>Note</h2><textarea id="note" placeholder="Why you kept it">${esc(s.note || '')}</textarea></div>`;

  // Actions footer
  let acts = `<button class="btn pri" data-open="${esc(s.url)}">${icon('ext', 14)}Open ${s.kind === 'website' ? 'website' : 'page'}</button>`;
  if (s.kind === 'illustration') acts += `<button class="btn" data-act="downloadIll">${icon('download', 14)}Download</button>`;
  else if (s.kind === 'area' && srcShot) acts += `<button class="btn" data-act="viewFull">${icon('eye', 14)}View full</button><button class="btn" data-act="export">${icon('download', 14)}Export PNG</button>`;
  else if (s.kind === 'image') acts += `<button class="btn" data-act="export">${icon('download', 14)}Download</button>`;
  if (s.kind === 'website' && look.colours) acts += `<button class="btn" data-act="css">Copy as CSS</button>`;
  acts += `<button class="btn" data-act="del">${icon('trash', 14)}Delete</button>`;

  h += `<div class="acts">${acts}</div>`;
  $('#det').innerHTML = h;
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
  if (e.target.id === 'title' || e.target.id === 'note') {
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
document.addEventListener('change', (e) => {
  if (e.target.id === 'spaceSel') { flushPendingSave(); space = e.target.value; kind = space ? 'all' : 'website'; load(); }
});
document.addEventListener('click', async (e) => {
  if (e.target.closest('#newColBtn')) {
    e.stopPropagation();
    addingCol = !addingCol;
    draw();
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
  if (a.dataset.act === 'css') { await A.call('lib:css', { id: sel }); a.textContent = 'Copied'; setTimeout(() => { if (a.isConnected) a.textContent = 'Copy as CSS'; }, 1400); }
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
  else { sel = h.sel; if (sel) kind = 'all'; load(); }
});
A.on(w => { if (w === 'library') load(); });
load();
