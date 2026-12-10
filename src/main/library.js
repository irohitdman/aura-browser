// The Library: everything saved with ⌘S and friends, kept on this Mac only.
const fs = require('fs');
const path = require('path');
const { JsonStore, dir } = require('./store');
const { uid } = require('./state');
const { complementaryHex, typefaceProfile, classifyWebsite } = require('./typefaces');

const KINDS = {
  website: 'Websites',
  illustration: 'Illustrations',
  image: 'Images',
  type: 'Typography',
  colour: 'Colors',
  area: 'Areas'
};

const HUES = [
  [0, 'red'], [20, 'orange'], [45, 'yellow'], [70, 'lime'], [140, 'green'], [170, 'teal'], [188, 'cyan'],
  [205, 'blue'], [245, 'indigo'], [290, 'violet'], [320, 'pink'], [345, 'red']
];
function describeColour(hex) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  const words = [];
  if (l < 0.12) words.push('black', 'dark');
  else if (l > 0.93) words.push('white', 'light');
  else if (s < 0.12) words.push(l < 0.45 ? 'dark' : 'light', 'grey', 'gray', 'neutral');
  if (s >= 0.12 && l >= 0.12 && l <= 0.93) {
    let h = 0;
    if (d) {
      if (mx === r) h = 60 * (((g - b) / d) % 6);
      else if (mx === g) h = 60 * ((b - r) / d + 2);
      else h = 60 * ((r - g) / d + 4);
    }
    if (h < 0) h += 360;
    let name = 'red';
    for (const [deg, nm] of HUES) if (h >= deg) name = nm;
    words.push(name);
    if (name === 'orange' && l < 0.4) words.push('brown');
    if (l > 0.75) words.push('pastel', 'light'); else if (l < 0.3) words.push('deep', 'dark');
    if (s > 0.7) words.push('bright', 'vivid');
  }
  return words;
}

function classifyFont(f) {
  const n = (f.family + ' ' + (f.stack || '')).toLowerCase();
  if (/mono|code|courier|menlo/.test(n)) return ['mono', 'monospace'];
  if (/serif/.test(n) && !/sans/.test(n)) return ['serif'];
  if (/display|grotesk|grotesque/.test(n)) return ['sans', 'grotesk'];
  return ['sans'];
}

const STOP_SHORT = new Set(['in', 'on', 'of', 'to', 'at', 'by', 'or', 'is', 'it', 'as', 'an', 'we', 'be', 'so', 'no', 'up', 'go', 'do', 'if', 'my', 'me', 'us', 'he', 'vs', 'and', 'the', 'for', 'with', 'from', 'that', 'this']);
const KEEP_2 = new Set(['3d', '2d', 'ui', 'ux', 'ai', 'ar', 'vr']);
function addWords(set, text) {
  String(text || '').toLowerCase().split(/[^a-z0-9]+/).forEach(w => {
    if (!w || STOP_SHORT.has(w)) return;
    if (w.length > 2 || KEEP_2.has(w)) set.add(w);
  });
}

function normalizeUserTags(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  const seen = new Set();
  for (const raw of list) {
    const clean = String(raw || '').trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 32);
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
  }
  return out.slice(0, 24);
}

function tagsFor(save) {
  const t = new Set();
  t.add(save.kind); t.add(KINDS[save.kind] ? KINDS[save.kind].toLowerCase() : save.kind);
  if (save.host) save.host.split('.').forEach(p => p.length > 2 && t.add(p.toLowerCase()));
  addWords(t, save.title);
  const look = save.look || {};
  if (look.colours && look.colours.length) {
    t.add(look.dark ? 'dark' : 'light');
    if (look.dark) t.add('night');
    look.colours.forEach(c => describeColour(c.hex).forEach(w => t.add(w)));
  }
  (look.faces || []).forEach(f => {
    addWords(t, f.family);
    classifyFont(f).forEach(w => t.add(w));
  });
  if (look.values && look.values.motion && look.values.motion !== 'Still') {
    const mot = look.values.motion.toLowerCase();
    t.add(mot).add('motion').add('animated');
    if (mot === 'webgl') t.add('3d').add('webgl').add('interactive').add('canvas').add('shader');
    if (mot === 'canvas') t.add('interactive').add('canvas');
  }
  (look.techTags || []).forEach(tg => addWords(t, tg));
  addWords(t, look.description);
  addWords(t, look.keywords);
  if (look.style) {
    addWords(t, look.style.name);
    (look.style.tags || []).forEach(tg => addWords(t, tg));
  }
  const ill = save.illustration || look.illustration;
  if (ill) {
    if (save.kind === 'illustration') t.add('illustration').add('visual').add('graphic').add('artwork');
    addWords(t, ill.style);
    addWords(t, ill.medium);
    addWords(t, ill.how);
  }
  if (save.website) {
    addWords(t, save.website.category);
    addWords(t, save.website.styleName);
    addWords(t, save.website.aiSummary);
  }
  if (save.type) {
    addWords(t, save.type.family);
    classifyFont(save.type).forEach(w => t.add(w));
    const prof = save.typeMeta || typefaceProfile(save.type);
    (prof.tags || []).forEach(tg => addWords(t, tg));
    (prof.pairings || []).forEach(p => addWords(t, p));
    t.add('font').add('typeface').add('type').add('typography');
  }
  if (save.colour) {
    describeColour(save.colour).forEach(w => t.add(w));
    const comp = save.complementary || complementaryHex(save.colour);
    if (comp && comp.hex) describeColour(comp.hex).forEach(w => t.add(w));
  }
  if (save.image) {
    t.add('image').add('photo').add('visual');
    addWords(t, save.image.alt);
  }
  (save.aiTags || []).forEach(tg => addWords(t, tg));
  (save.userTags || []).forEach(tg => {
    t.add(tg.toLowerCase());
    addWords(t, tg);
  });
  if (save.spaceName) t.add(save.spaceName.toLowerCase());
  return [...t];
}

function autoTagsFor(save) {
  const out = [];
  const seen = new Set();
  const push = (v) => {
    const s = String(v || '').trim().toLowerCase();
    if (!s || seen.has(s)) return;
    seen.add(s);
    out.push(s);
  };
  const look = save.look || {};
  (look.techTags || []).forEach(push);
  if (look.values && look.values.motion && look.values.motion !== 'Still') {
    const mot = look.values.motion.toLowerCase();
    if (mot === 'webgl') { push('3d'); push('webgl'); push('interactive'); }
    else if (mot === 'canvas') { push('canvas'); push('interactive'); }
    else push(mot);
  }
  if (save.website && save.website.category) push(save.website.category);
  if (look.style && look.style.name) push(look.style.name);
  (look.style && look.style.tags ? look.style.tags : []).forEach(push);
  (save.aiTags || []).forEach(push);
  return out.slice(0, 8);
}

function enrichSave(save) {
  if (!save) return save;
  if (save.kind === 'look') save.kind = 'website';
  if (save.kind === 'page') { save.kind = 'area'; save.fullPage = true; }
  if (save.kind === 'website') {
    save.website = Object.assign(classifyWebsite(save), save.website || {});
  }
  const isBadFontUrl = (u) => !u || /fontsinuse\.com\/search/i.test(u) || /\.(woff2?|ttf|otf|eot)(\?|$)/i.test(u);
  if (save.kind === 'type' || save.type) {
    const baseFace = Object.assign({}, save.type || { family: save.title });
    if (isBadFontUrl(baseFace.url)) delete baseFace.url;
    const freshProf = typefaceProfile(baseFace);
    const oldMeta = save.typeMeta && !isBadFontUrl(save.typeMeta.url) ? save.typeMeta : null;
    if (oldMeta && oldMeta.classification === 'Serif' && freshProf.classification !== 'Serif') {
      save.typeMeta = Object.assign({}, oldMeta, freshProf);
    } else if (oldMeta && (!oldMeta.sourceLabel || oldMeta.whereToFind === 'Fonts In Use')) {
      save.typeMeta = Object.assign({}, oldMeta, freshProf);
    } else {
      save.typeMeta = Object.assign({}, freshProf, oldMeta || {});
    }
    if (isBadFontUrl(save.typeMeta.url)) save.typeMeta.url = freshProf.url;
    if (save.kind === 'type' && save.typeMeta.family) save.title = save.typeMeta.family;
  }
  if (save.kind === 'colour' && save.colour) {
    save.complementary = save.complementary || complementaryHex(save.colour);
  }
  if (save.look && Array.isArray(save.look.faces)) {
    save.look.faces = save.look.faces.map(f => {
      const cleanF = Object.assign({}, f);
      if (isBadFontUrl(cleanF.url)) delete cleanF.url;
      const freshProf = typefaceProfile(cleanF);
      const oldProf = cleanF.profile && !isBadFontUrl(cleanF.profile.url) ? cleanF.profile : null;
      const profile = (oldProf && oldProf.classification === 'Serif' && freshProf.classification !== 'Serif')
        ? Object.assign({}, oldProf, freshProf)
        : Object.assign({}, freshProf, oldProf || {});
      return Object.assign(cleanF, { url: profile.url || '', profile });
    });
  }
  if ((save.kind === 'illustration' || save.kind === 'image') && (!save.aiTags || !save.aiTags.length)) {
    const ill = save.illustration || (save.look && save.look.illustration) || {};
    const styleTags = (save.look && save.look.style && save.look.style.tags) || [];
    const raw = [];
    if (ill.style) raw.push(ill.style);
    if (ill.medium) raw.push(ill.medium);
    styleTags.forEach(x => raw.push(x));
    save.aiTags = [...new Set(raw.filter(Boolean))].slice(0, 6);
  }
  save.userTags = normalizeUserTags(save.userTags);
  save.autoTags = autoTagsFor(save);
  save.tags = tagsFor(save);
  return save;
}

class Library {
  constructor() {
    this.root = path.join(dir(), 'library');
    fs.mkdirSync(this.root, { recursive: true });
    this.index = new JsonStore('library', { saves: [], boards: [] });
    this.trash = new Map();
  }
  all() { return this.index.data.saves.map(enrichSave); }
  get(id) { const hit = this.index.data.saves.find(s => s.id === id); return hit ? enrichSave(hit) : undefined; }
  file(id, name) { return path.join(this.root, id, name); }

  add(save, image) {
    const id = uid('s');
    const folder = path.join(this.root, id);
    fs.mkdirSync(folder, { recursive: true });
    const rec = enrichSave(Object.assign({ id, created: Date.now() }, save));
    if (rec.illustration && rec.illustration.svgMarkup) {
      try { fs.writeFileSync(path.join(folder, 'art.svg'), rec.illustration.svgMarkup, 'utf8'); } catch (_) {}
    }
    if (image && !image.isEmpty()) {
      fs.writeFileSync(path.join(folder, 'shot.png'), image.toPNG());
      const size = image.getSize();
      const w = Math.min(720, size.width);
      const thumb = image.resize({ width: w, quality: 'good' });
      fs.writeFileSync(path.join(folder, 'thumb.jpg'), thumb.toJPEG(82));
      rec.hasShot = true;
      rec.size = size;
    }
    rec.tags = tagsFor(rec);
    this.index.data.saves.unshift(rec);
    this.index.save();
    return rec;
  }

  update(id, patch) {
    const s = this.index.data.saves.find(x => x.id === id);
    if (!s) return null;
    Object.assign(s, patch);
    enrichSave(s);
    s.tags = tagsFor(s);
    this.index.save();
    return s;
  }

  remove(id) {
    const saves = this.index.data.saves;
    const i = saves.findIndex(s => s.id === id);
    if (i < 0) return false;
    const [rec] = saves.splice(i, 1);
    this.index.save();
    const timer = setTimeout(() => {
      this.trash.delete(id);
      fs.rm(path.join(this.root, id), { recursive: true, force: true }, () => {});
    }, 6500);
    this.trash.set(id, { rec, index: i, timer });
    return true;
  }

  restore(id) {
    const entry = this.trash.get(id);
    if (!entry) return null;
    clearTimeout(entry.timer);
    this.trash.delete(id);
    const list = this.index.data.saves;
    const idx = Math.max(0, Math.min(list.length, entry.index));
    list.splice(idx, 0, entry.rec);
    this.index.save();
    return enrichSave(entry.rec);
  }

  // "Describe it, any words": every word has to match something about the save.
  search(q, kind, spaceId) {
    let list = this.all();
    if (kind && kind !== 'all') list = list.filter(s => s.kind === kind);
    if (spaceId) list = list.filter(s => s.spaceId === spaceId);
    const words = String(q || '').toLowerCase().split(/[^a-z0-9#]+/).filter(w => w && !['on', 'the', 'a', 'an', 'with', 'and', 'of', 'in', 'from', 'that', 'my'].includes(w));
    if (!words.length) return list;
    const scored = [];
    for (const s of list) {
      const userTags = s.userTags || [];
      const hay = s.tags.join(' ') + ' ' + userTags.join(' ') + ' ' + (s.url || '') + ' ' + (s.note || '').toLowerCase();
      let score = 0;
      for (const w of words) {
        if (userTags.some(ut => ut === w || ut.split(/\s+/).includes(w))) score += 5;
        else if (s.tags.includes(w)) score += 3;
        else if (hay.includes(w)) score += 1;
        else if (w.startsWith('#') && JSON.stringify(s.look || s.colour || '').toLowerCase().includes(w)) score += 3;
      }
      if (score) scored.push([score, s]);
    }
    return scored.sort((a, b) => b[0] - a[0] || b[1].created - a[1].created).map(x => x[1]);
  }

  counts() {
    const c = { all: this.all().length };
    for (const k of Object.keys(KINDS)) c[k] = 0;
    for (const s of this.all()) c[s.kind] = (c[s.kind] || 0) + 1;
    return c;
  }

  flushTrash() {
    for (const [id, entry] of this.trash.entries()) {
      clearTimeout(entry.timer);
      try { fs.rmSync(path.join(this.root, id), { recursive: true, force: true }); } catch (_) {}
    }
    this.trash.clear();
  }
}

function lookToCss(look, name) {
  const lines = [`/* ${name || look.host || 'Saved look'}, saved in Aura */`, ':root {'];
  const used = {};
  (look.colours || []).forEach(c => {
    let k = '--' + c.role.toLowerCase().replace(/[^a-z]+/g, '-');
    used[k] = (used[k] || 0) + 1;
    if (used[k] > 1) k += '-' + used[k];
    lines.push(`  ${k}: ${c.hex};`);
  });
  (look.faces || []).forEach(f => {
    lines.push(`  --font-${f.role.toLowerCase()}: ${f.stack};`);
  });
  if (look.values) {
    if (look.values.radius && look.values.radius !== '0') lines.push(`  --radius: ${look.values.radius.split('/')[0].replace('px', '')}px;`);
    if (look.values.measure && look.values.measure !== 'Fluid') lines.push(`  --measure: ${look.values.measure};`);
  }
  lines.push('}');
  const vars = Object.entries(look.vars || {});
  if (vars.length) {
    lines.push('', '/* The page\'s own custom properties */', ':root {');
    vars.slice(0, 40).forEach(([k, v]) => lines.push(`  ${k}: ${v};`));
    lines.push('}');
  }
  return lines.join('\n');
}

module.exports = { Library, KINDS, lookToCss, describeColour };
