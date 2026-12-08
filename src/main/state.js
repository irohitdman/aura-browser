// Persistent browser state: Spaces, pins, folders, Today tabs, Split View, AI and UI preferences.

let n = Date.now();
const uid = (p = 'i') => p + (n++).toString(36);

const DEFAULT_SPACES = [
  { id: 'personal', name: 'Personal', icon: 'home', color: 'red', tint: 22 },
  { id: 'work', name: 'Work', icon: 'briefcase', color: 'graphite', tint: 0 },
  { id: 'research', name: 'Research', icon: 'compass', color: 'blue', tint: 28 }
];

function emptySpace() {
  return { pins: [], folders: [], today: [], activeId: null, split: null, splitRatio: 0.5 };
}

function defaults() {
  const sp = {};
  DEFAULT_SPACES.forEach(s => { sp[s.id] = emptySpace(); });
  return {
    version: 2,
    spaces: DEFAULT_SPACES,
    active: 'work',
    sp,
    ui: { sidebar: 'full', toolbar: true, theme: 'dark', panel: false, panelMode: 'look', textSize: 'sleek', onboarded: false },
    settings: {
      search: 'google',
      newTab: 'daily',
      extensions: [],
      keepHistory: true,
      autoPip: true,
      askDefault: true,
      ai: { provider: 'gemini', model: 'gemini-3-flash-preview', apiKey: '', translateTo: 'English' }
    },
    closed: [],
    bounds: null
  };
}

const SEARCH = {
  google: { name: 'Google', url: 'https://www.google.com/search?q=%s' },
  duckduckgo: { name: 'DuckDuckGo', url: 'https://duckduckgo.com/?q=%s' },
  kagi: { name: 'Kagi', url: 'https://kagi.com/search?q=%s' },
  bing: { name: 'Bing', url: 'https://www.bing.com/search?q=%s' },
  perplexity: { name: 'Perplexity', url: 'https://www.perplexity.ai/search?q=%s' }
};

function repairState(d) {
  const def = defaults();
  d.ui = Object.assign({}, def.ui, d.ui);
  if (typeof d.ui.toolbar !== 'boolean') d.ui.toolbar = true;
  if (d.ui.toolbar === false && (d.ui.sidebar === 'icons' || d.ui.sidebar === 'hidden')) d.ui.sidebar = 'full';
  if (!['look', 'code', 'aura'].includes(d.ui.panelMode)) d.ui.panelMode = 'look';
  if (!['sleek', 'normal', 'large'].includes(d.ui.textSize)) d.ui.textSize = 'sleek';
  d.settings = Object.assign({}, def.settings, d.settings);
  d.settings.ai = Object.assign({}, def.settings.ai, d.settings.ai);
  if (!Array.isArray(d.spaces) || !d.spaces.length) d.spaces = def.spaces;
  d.sp = d.sp || {};
  d.spaces.forEach(s => {
    d.sp[s.id] = Object.assign(emptySpace(), d.sp[s.id]);
    if (!Array.isArray(d.sp[s.id].split) || d.sp[s.id].split.length !== 2) d.sp[s.id].split = null;
    if (typeof d.sp[s.id].splitRatio !== 'number') d.sp[s.id].splitRatio = 0.5;
  });
  if (!d.spaces.find(s => s.id === d.active)) d.active = d.spaces[0].id;
  d.closed = d.closed || [];
  return d;
}

function openState() {
  const { JsonStore } = require('./store');
  const st = new JsonStore('state', defaults());
  repairState(st.data);
  let safeStorage = null;
  try { safeStorage = require('electron').safeStorage; } catch (_) {}
  const canEnc = () => !!(safeStorage && safeStorage.isEncryptionAvailable && safeStorage.isEncryptionAvailable());
  const ai = st.data.settings && st.data.settings.ai;
  if (ai && typeof ai.apiKey === 'string' && ai.apiKey.startsWith('enc:') && canEnc()) {
    try { ai.apiKey = safeStorage.decryptString(Buffer.from(ai.apiKey.slice(4), 'base64')); } catch (_) { ai.apiKey = ''; }
  }
  const origSave = st.save.bind(st);
  st.save = (immediate) => {
    const aiCfg = st.data.settings && st.data.settings.ai;
    const plain = aiCfg && typeof aiCfg.apiKey === 'string' ? aiCfg.apiKey : '';
    const shouldEnc = !!(plain && !plain.startsWith('enc:') && canEnc());
    if (shouldEnc) aiCfg.apiKey = 'enc:' + safeStorage.encryptString(plain).toString('base64');
    try { return origSave(immediate); } finally { if (shouldEnc) aiCfg.apiKey = plain; }
  };
  return st;
}

// Turn what someone typed into a URL.
function toUrl(input, engine) {
  const s = String(input || '').trim();
  if (!s) return null;
  if (/^(https?|file|aura|about|chrome|view-source|data):/i.test(s)) return s;
  if (/^localhost(:\d+)?(\/.*)?$/i.test(s) || /^(\d{1,3}\.){3}\d{1,3}(:\d+)?(\/.*)?$/.test(s)) return 'http://' + s;
  if (!/\s/.test(s) && /^[^\s/]+\.[a-z]{2,}(:\d+)?(\/.*)?$/i.test(s)) return 'https://' + s;
  const e = SEARCH[engine] || SEARCH.google;
  return e.url.replace('%s', encodeURIComponent(s));
}

module.exports = { openState, uid, emptySpace, defaults, repairState, SEARCH, toUrl };
