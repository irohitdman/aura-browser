// Scripts that run inside a web page to read its look: colours, type and values.
// They return plain JSON and never change the page.

const READ_LOOK = `(() => {
  const toHex = (c) => {
    if (!c) return null;
    const m = c.match(/rgba?\\(([^)]+)\\)/);
    if (!m) return null;
    const p = m[1].split(/[ ,\\/]+/).filter(Boolean).map(Number);
    if (p.length > 3 && p[3] < 0.5) return null;
    return '#' + p.slice(0, 3).map(v => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
  };
  const W = innerWidth, H = innerHeight;
  const bg = new Map(), fg = new Map(), accents = new Map(), fonts = new Map(), radii = new Map();
  const bump = (m, k, v) => { if (k) m.set(k, (m.get(k) || 0) + v); };
  let measure = 0, canvases = 0, bigCanvases = 0, webgl = false, has3dCss = false, videos = 0, anims = 0;

  // Page background first: html, then body.
  const rootBg = toHex(getComputedStyle(document.documentElement).backgroundColor) || toHex(getComputedStyle(document.body || document.documentElement).backgroundColor) || '#FFFFFF';
  bump(bg, rootBg, W * H);

  const all = document.body ? document.body.getElementsByTagName('*') : [];
  const limit = Math.min(all.length, 4000);
  for (let i = 0; i < limit; i++) {
    const el = all[i];
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > H * 2.5 || r.right < 0 || r.left > W) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) < 0.1) continue;
    const area = Math.min(r.width, W) * Math.min(r.height, H);
    const b = toHex(cs.backgroundColor);
    if (b) bump(bg, b, area);
    const tag = el.tagName;
    if (tag === 'CANVAS') {
      canvases++;
      if (r.width >= 200 && r.height >= 140) bigCanvases++;
      if ((el.getAttribute('data-engine') || '').toLowerCase().includes('three')) webgl = true;
      try { if (el.getContext && (el.getContext('webgl2') || el.getContext('webgl') || el.getContext('experimental-webgl'))) webgl = true; } catch (e) {}
    }
    if (tag === 'SPLINE-VIEWER' || tag === 'MODEL-VIEWER') webgl = true;
    if (tag === 'IFRAME') {
      const isrc = (el.getAttribute('src') || '').toLowerCase();
      if (/spline|sketchfab|three|rive|shader/.test(isrc)) webgl = true;
    }
    if (cs.transformStyle === 'preserve-3d') has3dCss = true;
    if (tag === 'VIDEO') videos++;
    if (cs.animationName && cs.animationName !== 'none') anims++;
    const rad = parseFloat(cs.borderTopLeftRadius);
    if (rad > 0 && rad < 200 && area > 400) bump(radii, Math.round(rad), 1);
    if ((tag === 'A' || tag === 'BUTTON') && b) bump(accents, b, area * 2);
    if (tag === 'A' || tag === 'BUTTON') bump(accents, toHex(cs.color), 400);
    const bc = toHex(cs.borderTopColor);
    if (parseFloat(cs.borderTopWidth) > 0 && bc) bump(accents, bc, r.width);
    // Text: only elements that hold their own text.
    let own = '';
    for (const n of el.childNodes) if (n.nodeType === 3) own += n.textContent;
    own = own.trim();
    if (own.length > 0) {
      const len = Math.min(own.length, 400);
      bump(fg, toHex(cs.color), len);
      const fam = cs.fontFamily.split(',')[0].replace(/["']/g, '').trim();
      const size = Math.round(parseFloat(cs.fontSize) * 2) / 2;
      const weight = cs.fontWeight;
      const key = fam;
      const f = fonts.get(key) || { family: fam, stack: cs.fontFamily, chars: 0, uses: {}, sample: '' };
      if (!f.sample && own.length >= 2 && !/^[\s\W_]+$/.test(own)) f.sample = own.slice(0, 48);
      f.chars += len * (size / 14);
      const role = /^H[1-3]$/.test(tag) || size >= 24 ? 'Headings' : (/^(CODE|PRE|KBD|SAMP)$/.test(tag) || /mono/i.test(fam)) ? 'Code' : size <= 12.5 ? 'Labels' : 'Body';
      const uk = role + '|' + weight + '|' + size;
      f.uses[uk] = (f.uses[uk] || 0) + len;
      fonts.set(key, f);
      if (/^(P|LI)$/.test(tag) && own.length > 80) measure = Math.max(measure, Math.round(r.width));
    }
  }
  try { anims += document.getAnimations ? document.getAnimations().length : 0; } catch (e) {}

  // Where fonts come from (per-family, never page-wide boolean).
  const sheets = [...document.querySelectorAll('link[rel=stylesheet],style')].map(s => s.href || s.textContent.slice(0, 8000)).join(' ');
  const googleFamilies = new Set();
  const fontshareFamilies = new Set();
  const adobeFamilies = new Set();
  const addSheetUrl = (href) => {
    try {
      const u = new URL(href, location.href);
      if (/fonts\\.googleapis\\.com/i.test(u.hostname)) {
        u.searchParams.getAll('family').forEach(raw => {
          raw.split('|').forEach(seg => {
            const name = seg.split(':')[0].replace(/\\+/g, ' ').trim().toLowerCase();
            if (name) googleFamilies.add(name);
          });
        });
      } else if (/api\\.fontshare\\.com/i.test(u.hostname)) {
        u.searchParams.getAll('f[]').concat(u.searchParams.getAll('f')).forEach(raw => {
          const name = raw.split('@')[0].replace(/[-+]/g, ' ').trim().toLowerCase();
          if (name) fontshareFamilies.add(name);
        });
      } else if (/use\\.typekit\\.net/i.test(u.hostname)) {
        adobeFamilies.add('*');
      }
    } catch (e) {}
  };
  document.querySelectorAll('link[rel=stylesheet]').forEach(l => { if (l.href) addSheetUrl(l.href); });
  let mImport;
  const impRe = /url\\(["']?(https?:\\/\\/[^"')]+)["']?\\)/gi;
  while ((mImport = impRe.exec(sheets))) addSheetUrl(mImport[1]);
  const loaded = new Set();
  const fontSources = new Map();
  try { document.fonts.forEach(f => { if (f.status === 'loaded') loaded.add(f.family.replace(/["']/g, '').trim()); }); } catch (e) {}
  try {
    for (const sheet of document.styleSheets) {
      let rules; try { rules = sheet.cssRules; } catch (e) { continue; }
      for (const rule of rules || []) {
        if (rule.type === 5 && rule.style) {
          const fam = (rule.style.getPropertyValue('font-family') || '').replace(/["']/g, '').trim();
          const src = rule.style.getPropertyValue('src') || '';
          const m = /url\\(["']?([^"')]+)["']?\\)/.exec(src);
          if (fam && m && /^https?:/i.test(m[1])) {
            if (!fontSources.has(fam)) fontSources.set(fam, m[1]);
            const fk = fam.toLowerCase();
            if (/fonts\\.gstatic\\.com/i.test(m[1])) googleFamilies.add(fk);
            if (/use\\.typekit\\.net|typekit\\.com/i.test(m[1])) adobeFamilies.add(fk);
            if (/fontshare\\.com/i.test(m[1])) fontshareFamilies.add(fk);
          }
        }
      }
    }
  } catch (e) {}
  const SYSTEM = /^(-apple-system|system-ui|BlinkMacSystemFont|Helvetica|Helvetica Neue|Arial|Times|Times New Roman|Georgia|Courier|Courier New|Menlo|Monaco|SF Pro|SF Pro Text|SF Pro Display|SF Mono|Segoe UI|Roboto|sans-serif|serif|monospace|Verdana|Tahoma|ui-sans-serif|ui-monospace|ui-serif)$/i;

  const sorted = (m) => [...m.entries()].sort((a, b) => b[1] - a[1]);
  const sat = (hex) => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255); const mx = Math.max(r, g, b), mn = Math.min(r, g, b); return mx === 0 ? 0 : (mx - mn) / mx; };
  const light = (hex) => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
  const near = (a, b) => { const p = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16)), q = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16)); return Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) < 24; };

  const colours = [];
  const add = (hex, role) => { if (hex && !colours.some(c => near(c.hex, hex))) colours.push({ hex, role }); };
  const bgs = sorted(bg);
  add(bgs[0] && bgs[0][0], 'Background');
  if (bgs[1]) add(bgs[1][0], 'Surface');
  const fgs = sorted(fg);
  add(fgs[0] && fgs[0][0], 'Text');
  if (fgs[1]) add(fgs[1][0], 'Muted text');
  const acc = sorted(accents).concat(bgs.slice(2)).concat(fgs.slice(2)).filter(([h]) => sat(h) > 0.25).sort((a, b) => (b[1] * (0.5 + sat(b[0]))) - (a[1] * (0.5 + sat(a[0]))));
  for (const [h] of acc) { if (colours.length >= 5) break; add(h, 'Accent'); }
  for (const [h] of bgs.slice(2)) { if (colours.length >= 5) break; add(h, 'Surface'); }
  for (const [h] of fgs.slice(2)) { if (colours.length >= 5) break; add(h, 'Text'); }

  for (const lf of loaded) {
    if (!lf || fonts.has(lf)) continue;
    fonts.set(lf, { family: lf, stack: '"' + lf + '", sans-serif', chars: 1, uses: { 'Display|400|24': 1 }, sample: 'Loaded webfont' });
  }

  const faces = [...fonts.values()]
    .filter(f => f.family)
    .sort((a, b) => {
      const aSys = SYSTEM.test(a.family) ? 1 : 0;
      const bSys = SYSTEM.test(b.family) ? 1 : 0;
      if (aSys !== bSys) return aSys - bSys;
      return b.chars - a.chars;
    })
    .slice(0, 16)
    .map(f => {
      const top = Object.entries(f.uses).sort((a, b) => b[1] - a[1])[0][0].split('|');
      const isSys = SYSTEM.test(f.family);
      const fk = f.family.replace(/^__/, '').replace(/_[a-f0-9]{5,}$/i, '').replace(/[_-]+/g, ' ').trim().toLowerCase();
      const isG = !isSys && googleFamilies.has(fk);
      const isFs = !isSys && fontshareFamilies.has(fk);
      const isAdobe = !isSys && (adobeFamilies.has(fk) || adobeFamilies.has('*'));
      const sourceUrl = fontSources.get(f.family) || '';
      const lic = isSys ? 'System'
        : isG ? 'Google Fonts, free'
          : isFs ? 'Fontshare, free'
            : (isAdobe && /use\\.typekit\\.net/i.test(sourceUrl)) ? 'Adobe Fonts'
              : (loaded.has(f.family) ? 'Web font' : 'Local');
      const url = isG ? ('https://fonts.google.com/specimen/' + encodeURIComponent(f.family).replace(/%20/g, '+'))
        : isFs ? ('https://www.fontshare.com/fonts/' + fk.replace(/\\s+/g, '-'))
          : '';
      return { family: f.family, stack: f.stack, role: top[0], weight: top[1], size: top[2] + 'px', licence: lic, url, sourceUrl, sample: f.sample || '' };
    });

  const vars = {};
  try {
    for (const sheet of document.styleSheets) {
      let rules; try { rules = sheet.cssRules; } catch (e) { continue; }
      for (const rule of rules || []) {
        if (rule.selectorText === ':root' || rule.selectorText === 'html') {
          for (const p of rule.style) if (p.startsWith('--') && Object.keys(vars).length < 60) vars[p] = rule.style.getPropertyValue(p).trim();
        }
      }
    }
  } catch (e) {}

  const allRadii = sorted(radii).map(r => r[0]);
  const uiRadii = allRadii.filter(px => px <= 36);
  const rs = (uiRadii.length ? uiRadii : allRadii).slice(0, 2).sort((a, b) => a - b);
  const motion = webgl ? 'WebGL' : videos ? 'Video' : canvases ? 'Canvas' : anims ? 'CSS animation' : 'Still';
  const darkMode = light(colours[0] ? colours[0].hex : '#FFFFFF') < 0.45;
  const maxRad = rs.length ? Math.max(...rs) : 0;
  const hasGlass = [...document.querySelectorAll('*')].slice(0, 400).some(el => { const cs = getComputedStyle(el); return (cs.backdropFilter && cs.backdropFilter !== 'none') || (cs.webkitBackdropFilter && cs.webkitBackdropFilter !== 'none'); });
  const hasNeomorph = [...document.querySelectorAll('*')].slice(0, 400).some(el => { const bs = getComputedStyle(el).boxShadow || ''; return bs.includes(',') && bs.includes('rgb') && maxRad >= 10; });
  const cleanTopFam = faces[0] ? String(faces[0].family || '') : '';
  const cleanTopStack = faces[0] ? String(faces[0].stack || '').replace(/\\b(?:ui-)?sans-serif\\b/gi, '') : '';
  const topIsExplicitSans = /\\b(sans|grotesk|grotesque|gothic|inter|geist|arial|helvetica|system-ui|-apple-system|roboto|segoe|sf pro)\\b/i.test(cleanTopFam);
  const serifTop = !!(faces[0] && !topIsExplicitSans && /\\b(serif|caslon|garamond|redaction|georgia|times|baskerville|playfair|newsreader|fraunces|lora|merriweather|spectral|domine|cormorant|bodoni|didot)\\b/i.test(cleanTopFam + ' ' + cleanTopStack));
  const monoTop = faces[0] && /mono|courier|menlo|geist mono/i.test(cleanTopFam);
  const accentCol = colours.find(c => c.role === 'Accent');
  const styleName = hasGlass ? 'Glassmorphic' : hasNeomorph ? 'Soft Neomorphism' : webgl ? 'Kinetic / Expressive 3D' : (maxRad === 0 && monoTop) ? 'Swiss Brutalist' : serifTop ? 'Editorial Minimalism' : darkMode ? 'Dark Obsidian Modern' : 'Sleek Minimalist';
  const styleTags = [darkMode ? 'Dark ground' : 'Light canvas', maxRad >= 12 ? 'Rounded' : maxRad === 0 ? 'Sharp 0px' : 'Crisp radius', serifTop ? 'Serif-led' : monoTop ? 'Mono-led' : 'Sans-led'];
  const pacingPhrase = motion === 'Still' ? 'a calm static layout' : motion === 'Subtle' ? 'subtle motion' : 'rich interactive motion';
  const styleReason = styleName + ' built on a ' + (darkMode ? 'deep ' : 'light ') + (colours[0] ? colours[0].hex : '') + ' ground, ' + (faces[0] ? faces[0].family : 'sans') + ' typography, ' + (maxRad ? maxRad + 'px corners' : 'sharp 0px edges') + ', and ' + pacingPhrase + '.';
  const stylePrompt = 'Design a ' + styleName.toLowerCase() + ' website UI. Ground ' + (colours[0] ? colours[0].hex : '#0B0B0B') + ', surface ' + (colours[1] ? colours[1].hex : '#161616') + ', text ' + (colours[2] ? colours[2].hex : '#F2F2F2') + (accentCol ? ', accent ' + accentCol.hex : '') + '. Typography: ' + (faces.map(f => f.family + ' (' + f.role + ')').join(', ') || 'clean grotesk sans') + '. Border radius ' + (rs.length ? rs.join('/') + 'px' : '0px') + ', ' + motion.toLowerCase() + ' motion, generous whitespace, high-contrast hierarchy.';

  // Illustration / graphic asset detection
  const svgs = [...document.querySelectorAll('svg')].filter(s => { const r = s.getBoundingClientRect(); return r.width >= 36 && r.height >= 36; });
  const bigImgs = [...document.querySelectorAll('img')].filter(im => { const r = im.getBoundingClientRect(); return r.width >= 120 && r.height >= 90; });
  const strokedSvgs = svgs.filter(s => { const cs = getComputedStyle(s); return (cs.stroke && cs.stroke !== 'none') || s.querySelector('[stroke]:not([stroke="none"])'); });
  const illStyle = webgl ? '3D / WebGL Shader Art' : svgs.length >= 2 ? (strokedSvgs.length >= svgs.length / 2 ? 'Monoline Vector Line Art' : 'Flat Geometric Vector') : bigImgs.length ? 'Editorial Photography & Imagery' : 'Type-Driven (No Illustrations)';
  const illMedium = webgl ? 'WebGL / 3D' : svgs.length >= 2 ? 'SVG Vector' : bigImgs.length ? 'Raster / Photo' : 'Typography';
  const illHow = webgl ? 'Interactive canvas/WebGL shader scenes layered behind crisp UI chrome.' : svgs.length >= 2 ? (svgs.length + ' vector graphic(s) using ' + (strokedSvgs.length ? 'consistent thin line strokes' : 'solid geometric fills') + ' matching the page palette.') : bigImgs.length ? (bigImgs.length + ' large photographic/rendered visual(s) framed on clean surfaces.') : 'Relies on typographic scale, color contrast, and grid spacing rather than illustrations.';
  const illPrompt = 'Create a ' + illStyle.toLowerCase() + ' illustration on a ' + (colours[0] ? colours[0].hex : '#F7F6F2') + ' background using ' + (accentCol ? accentCol.hex + ' accent and ' : '') + (colours[2] ? colours[2].hex : '#141414') + ' ink, clean geometric balance, modern editorial finish, no clutter.';

  const meta = (n) => (document.querySelector('meta[name="' + n + '"],meta[property="' + n + '"]') || {}).content || '';
  let madeBy = meta('author') || meta('creator') || meta('publisher') || '';
  let schemaType = '';
  try {
    const ld = [...document.querySelectorAll('script[type="application/ld+json"]')].map(s => JSON.parse(s.textContent)).flat();
    for (const item of ld) {
      if (item && item['@type'] && !schemaType) schemaType = Array.isArray(item['@type']) ? String(item['@type'][0] || '') : String(item['@type']);
      const c = item && (item.creator || item.author || item.publisher);
      if (!madeBy && c && (typeof c === 'string' || c.name)) { madeBy = typeof c === 'string' ? c : c.name; }
    }
  } catch (e) {}
  if (!madeBy) {
    const footText = ((document.querySelector('footer') || document.body) || {}).innerText || '';
    const m = /(?:made|designed|built|crafted|developed)\s+by\s+([A-Z0-9][A-Za-z0-9 &._-]{1,36})/i.exec(footText) || /©\\s*(?:20\\d{2})?\\s*([A-Z][A-Za-z0-9 &._-]{2,34})/.exec(footText);
    if (m) madeBy = m[1].trim().replace(/[.,|·]+$/, '');
  }
  const gen = meta('generator');
  if (!madeBy && gen) madeBy = gen.split(/[\\s(]/)[0];

  // Recursive live DOM tree & stylesheet CSS rules for Inspect -> Code tab.
  const tagLine = (el, pad) => {
    const id = el.id ? ' id="' + el.id + '"' : '';
    const cls = typeof el.className === 'string' && el.className.trim()
      ? ' class="' + el.className.trim().split(/\\s+/).slice(0, 3).join(' ') + '"' : '';
    const href = el.tagName === 'A' && el.getAttribute('href') ? ' href="' + el.getAttribute('href').slice(0, 40) + '"' : '';
    const txt = el.children.length === 0 && el.textContent ? el.textContent.trim().replace(/\\s+/g, ' ').slice(0, 36) : '';
    return pad + '<' + el.tagName.toLowerCase() + id + cls + href + '>' + (txt ? txt + '</' + el.tagName.toLowerCase() + '>' : '');
  };
  const treeLines = ['<html>', '  <body>'];
  const walkDom = (node, depth, pad) => {
    if (!node || depth > 5 || treeLines.length > 110) return;
    const chs = [...node.children].filter(el => !/^(SCRIPT|STYLE|NOSCRIPT|LINK)$/.test(el.tagName) && el.id !== '__aura-selection-host').slice(0, 14);
    for (const ch of chs) {
      if (treeLines.length > 110) break;
      treeLines.push(tagLine(ch, pad));
      if (ch.children.length && depth < 5) {
        walkDom(ch, depth + 1, pad + '  ');
        treeLines.push(pad + '</' + ch.tagName.toLowerCase() + '>');
      }
    }
  };
  if (document.body) walkDom(document.body, 0, '    ');
  treeLines.push('  </body>', '</html>');

  const cssRules = [];
  for (const sheet of [...document.styleSheets].slice(0, 12)) {
    try {
      for (const rule of [...(sheet.cssRules || [])].slice(0, 140)) {
        if (rule.type === 1 && rule.selectorText && rule.style && rule.style.cssText) {
          cssRules.push(rule.selectorText.slice(0, 64) + ' { ' + rule.style.cssText.slice(0, 140) + ' }');
          if (cssRules.length >= 24) break;
        }
      }
    } catch (_) {}
    if (cssRules.length >= 24) break;
  }

  const bodyCs = getComputedStyle(document.body || document.documentElement);
  const code = {
    domTree: treeLines.join('\\n'),
    cssRules: cssRules.join('\\n'),
    computed: {
      fontFamily: (bodyCs.fontFamily || '').split(',')[0].replace(/["']/g, ''),
      fontSize: bodyCs.fontSize,
      background: colours[0] ? colours[0].hex : rootBg,
      color: colours[2] ? colours[2].hex : toHex(bodyCs.color) || '#FFFFFF',
      radius: rs.length ? rs.join('/') + 'px' : '0px'
    }
  };

  const techSet = new Set();
  const scriptHay = [...document.querySelectorAll('script[src]')].map(s => (s.getAttribute('src') || '').toLowerCase()).join(' ');
  if (/three(\.min|\.module)?\.js|threejs|r3f/.test(scriptHay) || document.querySelector('canvas[data-engine*="three" i]')) { webgl = true; techSet.add('threejs').add('3d').add('webgl').add('interactive'); }
  if (/spline|prod\.spline\.design/.test(scriptHay) || document.querySelector('spline-viewer, iframe[src*="spline"]')) { webgl = true; techSet.add('spline').add('3d').add('interactive'); }
  if (/model-viewer|babylon|sketchfab|ogl|shader/.test(scriptHay) || document.querySelector('model-viewer, iframe[src*="sketchfab"]')) { webgl = true; techSet.add('3d').add('webgl').add('interactive'); }
  if (/gsap|lenis|locomotive|framer-motion|lottie|rive/.test(scriptHay) || document.querySelector('lottie-player, dotlottie-player')) { techSet.add('interactive').add('motion').add('animated'); }
  if (webgl || bigCanvases > 0) techSet.add('3d').add('webgl').add('interactive').add('canvas').add('shader');
  else if (canvases > 0) techSet.add('canvas').add('interactive');
  if (has3dCss) techSet.add('3d').add('interactive');
  if (anims > 2) techSet.add('animated').add('motion');

  const navLabels = [...document.querySelectorAll('header a, nav a, header button, nav button')]
    .map(el => (el.textContent || '').trim().replace(/\\s+/g, ' '))
    .filter(s => s && s.length <= 32)
    .slice(0, 20);
  const headings = [...document.querySelectorAll('h1, h2')]
    .map(el => (el.textContent || '').trim().replace(/\\s+/g, ' '))
    .filter(Boolean)
    .slice(0, 8)
    .map(s => s.slice(0, 90));
  const textSample = ((document.body && document.body.innerText) || '')
    .replace(/\\s+/g, ' ')
    .trim()
    .slice(0, 500);
  let origin = meta('geo.placename') || '';
  if (!origin) {
    const locM = /(?:based in|located in|studio in|from)\s+([A-Z][a-zA-Z.-]+(?:\s+[A-Z][a-zA-Z.-]+){0,2}(?:,\s*[A-Z]{2,})?)/.exec(textSample);
    if (locM) origin = locM[1].trim();
  }

  return {
    url: location.href, host: location.hostname.replace(/^www\\./, ''), title: document.title,
    description: meta('description') || meta('og:description'),
    keywords: meta('keywords'),
    madeBy: (madeBy || '').slice(0, 48),
    origin: (origin || '').slice(0, 40),
    colours, faces, vars, code,
    techTags: [...techSet],
    signals: { navLabels, headings, textSample, schemaType },
    style: { name: styleName, tags: styleTags, reason: styleReason },
    illustration: { detected: !!(webgl || svgs.length >= 2 || bigImgs.length), style: illStyle, medium: illMedium, how: illHow },
    values: { radius: rs.length ? rs.join('/') + 'px' : '0', measure: measure ? measure + 'px' : 'Fluid', motion },
    dark: darkMode
  };
})()`;

// Hold the pointer over text and click to pick its typeface. Resolves with the element's type.
const PICK_TYPE = `new Promise((resolve) => {
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;border:2px solid #9EB8D9;border-radius:4px;box-shadow:0 0 0 4px rgba(158,184,217,.25);transition:all .06s';
  const tip = document.createElement('div');
  tip.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;background:#161616;color:#F2F2F2;font:500 12px -apple-system,system-ui,sans-serif;padding:6px 9px;border-radius:8px;border:1px solid #2A2A2A;white-space:nowrap';
  document.documentElement.append(box, tip);
  let cur = null;
  const move = (e) => {
    const el = document.elementFromPoint(e.clientX, e.clientY);
    if (!el || el === box) return;
    cur = el; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
    Object.assign(box.style, { left: r.left - 3 + 'px', top: r.top - 3 + 'px', width: r.width + 6 + 'px', height: r.height + 6 + 'px' });
    tip.textContent = cs.fontFamily.split(',')[0].replace(/["']/g, '') + '  ' + cs.fontWeight + '  ' + Math.round(parseFloat(cs.fontSize)) + 'px  · click to save, Esc to stop';
    tip.style.left = Math.min(r.left, innerWidth - 360) + 'px'; tip.style.top = (r.top > 40 ? r.top - 34 : r.bottom + 8) + 'px';
  };
  const done = (val) => { delete window.__auraCancelPick; removeEventListener('mousemove', move, true); removeEventListener('click', click, true); removeEventListener('keydown', key, true); box.remove(); tip.remove(); resolve(val); };
  window.__auraCancelPick = () => done(null);
  const click = (e) => {
    e.preventDefault(); e.stopPropagation();
    const el = cur || e.target; const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
    const sample = (el.innerText || el.textContent || '').trim().slice(0, 140);
    const fam = cs.fontFamily.split(',')[0].replace(/["']/g, '').trim();
    let sourceUrl = '';
    try {
      for (const sheet of document.styleSheets) {
        let rules; try { rules = sheet.cssRules; } catch (_) { continue; }
        for (const rule of rules || []) {
          if (rule.type === 5 && rule.style) {
            const rf = (rule.style.getPropertyValue('font-family') || '').replace(/["']/g, '').trim();
            const m = /url\\(["']?([^"')]+)["']?\\)/.exec(rule.style.getPropertyValue('src') || '');
            if (rf && rf.toLowerCase() === fam.toLowerCase() && m && /^https?:/i.test(m[1])) { sourceUrl = m[1]; break; }
          }
        }
        if (sourceUrl) break;
      }
    } catch (_) {}
    done({ family: fam, stack: cs.fontFamily, weight: cs.fontWeight, size: cs.fontSize,
      lineHeight: cs.lineHeight, letterSpacing: cs.letterSpacing, style: cs.fontStyle, color: cs.color, sample, sourceUrl,
      rect: { x: Math.max(0, r.left - 12), y: Math.max(0, r.top - 12), width: Math.min(r.width + 24, innerWidth), height: Math.min(r.height + 24, innerHeight) } });
  };
  const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); done(null); } };
  addEventListener('mousemove', move, true); addEventListener('click', click, true); addEventListener('keydown', key, true);
})`;

// Drag over part of the page. Resolves with the rectangle in CSS pixels.
const PICK_AREA = `new Promise((resolve) => {
  const host = document.body || document.documentElement;
  const veil = document.createElement('div');
  veil.style.cssText = 'position:fixed;inset:0;z-index:2147483646;cursor:crosshair;background:rgba(0,0,0,.18);user-select:none;-webkit-user-select:none;touch-action:none;pointer-events:auto';
  const sel = document.createElement('div');
  sel.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;border:1.5px solid #9EB8D9;background:rgba(158,184,217,.14);display:none;border-radius:3px;box-sizing:border-box';
  const hint = document.createElement('div');
  hint.textContent = 'Drag over the part you want to keep. Esc to stop';
  hint.style.cssText = 'position:fixed;left:50%;top:16px;transform:translateX(-50%);z-index:2147483647;pointer-events:none;background:#161616;color:#F2F2F2;font:500 12.5px -apple-system,system-ui,sans-serif;padding:8px 12px;border-radius:999px;border:1px solid #2A2A2A;box-shadow:0 8px 20px rgba(0,0,0,.45)';
  host.append(veil, sel, hint);
  let x0 = 0, y0 = 0, on = false, done = false;
  const clampX = (x) => Math.max(0, Math.min(window.innerWidth, x));
  const clampY = (y) => Math.max(0, Math.min(window.innerHeight, y));
  const block = (e) => { e.preventDefault(); e.stopPropagation(); };
  const onDown = (e) => {
    if (done || e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    try { window.getSelection() && window.getSelection().removeAllRanges(); } catch (_) {}
    on = true;
    x0 = clampX(e.clientX); y0 = clampY(e.clientY);
    Object.assign(sel.style, { left: x0 + 'px', top: y0 + 'px', width: '0px', height: '0px', display: 'block' });
  };
  const onMove = (e) => {
    if (done || !on) return;
    e.preventDefault(); e.stopPropagation();
    const cx = clampX(e.clientX), cy = clampY(e.clientY);
    const x = Math.min(x0, cx), y = Math.min(y0, cy);
    Object.assign(sel.style, { left: x + 'px', top: y + 'px', width: Math.abs(cx - x0) + 'px', height: Math.abs(cy - y0) + 'px' });
  };
  const inspectRegion = (r) => {
    try {
      const regions = new Set();
      const texts = [];
      const cx0 = r.x, cx1 = r.x + r.width, cy0 = r.y, cy1 = r.y + r.height;
      const pts = [
        [cx0 + r.width * 0.25, cy0 + r.height * 0.25],
        [cx0 + r.width * 0.75, cy0 + r.height * 0.25],
        [cx0 + r.width * 0.5, cy0 + r.height * 0.5],
        [cx0 + r.width * 0.25, cy0 + r.height * 0.75],
        [cx0 + r.width * 0.75, cy0 + r.height * 0.75]
      ];
      const seenEl = new Set();
      for (const [px, py] of pts) {
        const list = document.elementsFromPoint(px, py) || [];
        for (const el of list) {
          if (!el || seenEl.has(el) || el === veil || el === sel || el === hint) continue;
          seenEl.add(el);
          const tag = el.tagName ? el.tagName.toLowerCase() : '';
          if (tag === 'nav' || el.closest && el.closest('nav,[role="navigation"]')) regions.add('navbar');
          if (tag === 'header' || (el.closest && el.closest('header') && cy0 < 160)) regions.add('header');
          if (tag === 'footer' || (el.closest && el.closest('footer'))) regions.add('footer');
          if (tag === 'aside') regions.add('sidebar');
          if (tag === 'form' || (el.closest && el.closest('form'))) regions.add('form');
          if (tag === 'pre' || tag === 'code') regions.add('code block');
          if (tag === 'table') regions.add('table');
          if (tag === 'h1' && cy0 < 450) regions.add('hero section');
          if (el.getBoundingClientRect) {
            const eb = el.getBoundingClientRect();
            const cs = getComputedStyle(el);
            if ((cs.display === 'grid' || cs.display === 'flex') && el.children.length >= 3 && eb.width >= r.width * 0.5) regions.add('grid layout');
          }
        }
      }
      const blocks = [...document.querySelectorAll('h1,h2,h3,p,a,button,label')].filter(el => {
        const eb = el.getBoundingClientRect();
        return eb.width > 0 && eb.height > 0 && eb.right >= cx0 && eb.left <= cx1 && eb.bottom >= cy0 && eb.top <= cy1;
      }).slice(0, 18);
      for (const el of blocks) {
        const tx = (el.innerText || el.textContent || '').trim().replace(/\\s+/g, ' ');
        if (tx && texts.join(' ').length < 240) texts.push(tx.slice(0, 70));
      }
      const joined = texts.join(' ').toLowerCase();
      if (/\\b(pricing|\\$\\d+|€\\d+|\\/mo|per month|subscribe|plan)\\b/.test(joined)) regions.add('pricing');
      if (/\\b(testimonial|review|customer|quote)\\b/.test(joined)) regions.add('testimonial');
      if (/\\b(sign in|log in|sign up|password|email)\\b/.test(joined) && regions.has('form')) regions.add('auth');
      const aspect = r.width > r.height * 1.35 ? 'landscape' : r.height > r.width * 1.25 ? 'portrait' : 'balanced';
      const list = [...regions];
      return {
        uiPattern: list[0] ? list[0].replace(/^\\w/, c => c.toUpperCase()) : 'UI Capture',
        regions: list.slice(0, 5),
        textSample: texts.join(' · ').slice(0, 220),
        aspect
      };
    } catch (_) {
      return { uiPattern: 'UI Capture', regions: [], textSample: '', aspect: 'balanced' };
    }
  };
  const onUp = (e) => {
    if (done || !on) return;
    e.preventDefault(); e.stopPropagation();
    on = false;
    const cx = clampX(e.clientX), cy = clampY(e.clientY);
    const r = { x: Math.round(Math.min(x0, cx)), y: Math.round(Math.min(y0, cy)), width: Math.round(Math.abs(cx - x0)), height: Math.round(Math.abs(cy - y0)) };
    if (r.width < 8 || r.height < 8) { sel.style.display = 'none'; return; }
    done = true;
    veil.style.display = 'none'; sel.style.display = 'none'; hint.remove();
    r.areaMeta = inspectRegion(r);
    requestAnimationFrame(() => requestAnimationFrame(() => end(r)));
  };
  const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end(null); } };
  const end = (v) => {
    done = true;
    veil.remove(); sel.remove(); hint.remove();
    window.removeEventListener('mousedown', onDown, true);
    window.removeEventListener('mousemove', onMove, true);
    window.removeEventListener('mouseup', onUp, true);
    window.removeEventListener('dragstart', block, true);
    window.removeEventListener('selectstart', block, true);
    window.removeEventListener('keydown', key, true);
    resolve(v);
  };
  window.addEventListener('mousedown', onDown, true);
  window.addEventListener('mousemove', onMove, true);
  window.addEventListener('mouseup', onUp, true);
  window.addEventListener('dragstart', block, true);
  window.addEventListener('selectstart', block, true);
  window.addEventListener('keydown', key, true);
})`;

// Pick any visual illustration, SVG, canvas, or artwork on the page.
const PICK_ILLUSTRATION = `new Promise((resolve) => {
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;border:2px solid #9EB8D9;border-radius:6px;box-shadow:0 0 0 4px rgba(158,184,217,.25);transition:all .06s';
  const tip = document.createElement('div');
  tip.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;background:#161616;color:#F2F2F2;font:500 12px -apple-system,system-ui,sans-serif;padding:6px 10px;border-radius:8px;border:1px solid #2A2A2A;white-space:nowrap';
  document.documentElement.append(box, tip);
  let cur = null;
  const pickTarget = (el) => {
    if (!el || el === box || el === tip) return null;
    const g = el.closest('svg, img, canvas, picture, video, figure');
    if (g) return g;
    let p = el;
    for (let i = 0; i < 4 && p && p !== document.body; i++, p = p.parentElement) {
      const bg = getComputedStyle(p).backgroundImage;
      if (bg && bg !== 'none' && !bg.includes('gradient')) return p;
    }
    return el;
  };
  const move = (e) => {
    const el = pickTarget(document.elementFromPoint(e.clientX, e.clientY));
    if (!el) return;
    cur = el;
    const r = el.getBoundingClientRect();
    Object.assign(box.style, { left: Math.max(0, r.left - 3) + 'px', top: Math.max(0, r.top - 3) + 'px', width: Math.max(12, r.width + 6) + 'px', height: Math.max(12, r.height + 6) + 'px' });
    const tag = el.tagName.toLowerCase();
    const label = tag === 'svg' ? 'SVG Vector' : tag === 'canvas' ? 'Canvas / 3D' : tag === 'img' ? 'Artwork / Image' : 'Visual Block';
    tip.textContent = label + '  ' + Math.round(r.width) + '×' + Math.round(r.height) + '  · click to save illustration, Esc to stop';
    tip.style.left = Math.min(Math.max(8, r.left), innerWidth - 360) + 'px';
    tip.style.top = (r.top > 42 ? r.top - 34 : r.bottom + 8) + 'px';
  };
  const done = (val) => { delete window.__auraCancelPick; removeEventListener('mousemove', move, true); removeEventListener('click', click, true); removeEventListener('keydown', key, true); box.remove(); tip.remove(); resolve(val); };
  window.__auraCancelPick = () => done(null);
  const click = (e) => {
    e.preventDefault(); e.stopPropagation();
    const el = cur || pickTarget(e.target);
    if (!el) return done(null);
    const r = el.getBoundingClientRect();
    const tag = el.tagName.toLowerCase();
    const w = Math.round(r.width), h = Math.round(r.height);
    const aspect = Math.max(w, h) <= 64 ? 'icon' : (w > h * 1.3 ? 'landscape' : h > w * 1.25 ? 'portrait' : 'square');
    let medium = tag === 'svg' ? 'SVG Vector' : tag === 'canvas' ? 'Canvas / 3D' : tag === 'img' ? 'Raster / Artwork' : 'Visual Composition';
    let style = '';
    let how = '';
    let src = '';
    let svgMarkup = '';
    const fig = el.closest && el.closest('figure');
    const fc = fig && fig.querySelector('figcaption');
    const caption = ((fc && fc.innerText) || el.getAttribute && (el.getAttribute('aria-label') || el.getAttribute('title')) || el.alt || '').trim().slice(0, 140);
    if (tag === 'img') src = el.currentSrc || el.src || '';
    if (tag === 'svg') {
      const shapes = [...el.querySelectorAll('path,circle,rect,polygon,polyline,line,ellipse')];
      const hasGrad = !!el.querySelector('linearGradient,radialGradient');
      const stroked = shapes.filter(s => { const cs = getComputedStyle(s); return (cs.stroke && cs.stroke !== 'none') && (!cs.fill || cs.fill === 'none'); }).length;
      if (Math.max(w, h) <= 64 && shapes.length <= 12) style = 'Vector Icon / Mark';
      else if (hasGrad) style = 'Gradient Vector Illustration';
      else if (shapes.length && stroked >= shapes.length * 0.5) style = 'Monoline Vector Line Art';
      else if (shapes.length >= 10) style = 'Detailed Vector Illustration';
      else style = 'Flat Geometric Vector';
      how = (shapes.length || 1) + ' SVG primitives (' + aspect + (hasGrad ? ', gradients' : '') + ').';
      try { const ser = new XMLSerializer().serializeToString(el); if (ser.length <= 20000) svgMarkup = ser; } catch (_) {}
    } else if (tag === 'canvas') {
      let is3d = !!(el.dataset && /three|webgl|spline|ogl/i.test(JSON.stringify(el.dataset)));
      try { if (!is3d && (el.getContext('webgl2') || el.getContext('webgl'))) is3d = true; } catch (_) {}
      medium = is3d ? 'WebGL / 3D' : '2D Canvas';
      style = is3d ? '3D / WebGL Shader Art' : 'Generative 2D Canvas';
      how = w + '×' + h + ' interactive ' + medium + ' artwork.';
    } else {
      style = aspect === 'portrait' ? 'Vertical Visual Artwork' : 'Graphic Visual Artwork';
    }
    done({
      tag, medium, style, how, caption, aspect, src, svgMarkup,
      width: w, height: h,
      rect: { x: Math.max(0, r.left - 8), y: Math.max(0, r.top - 8), width: Math.min(r.width + 16, innerWidth), height: Math.min(r.height + 16, innerHeight) }
    });
  };
  const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); done(null); } };
  addEventListener('mousemove', move, true); addEventListener('click', click, true); addEventListener('keydown', key, true);
})`;

// Pick any image or visual photo on the page.
const PICK_IMAGE = `new Promise((resolve) => {
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;border:2px solid #9EB8D9;border-radius:6px;box-shadow:0 0 0 4px rgba(158,184,217,.25);transition:all .06s';
  const tip = document.createElement('div');
  tip.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;background:#161616;color:#F2F2F2;font:500 12px -apple-system,system-ui,sans-serif;padding:6px 10px;border-radius:8px;border:1px solid #2A2A2A;white-space:nowrap';
  document.documentElement.append(box, tip);
  let cur = null;
  const pickTarget = (el) => {
    if (!el || el === box || el === tip) return null;
    const img = el.closest('img, picture, figure');
    if (img) return img.tagName === 'PICTURE' ? (img.querySelector('img') || img) : img;
    let p = el;
    for (let i = 0; i < 4 && p && p !== document.body; i++, p = p.parentElement) {
      const bg = getComputedStyle(p).backgroundImage;
      if (bg && bg !== 'none' && bg.includes('url(')) return p;
    }
    return el;
  };
  const move = (e) => {
    const el = pickTarget(document.elementFromPoint(e.clientX, e.clientY));
    if (!el) return;
    cur = el;
    const r = el.getBoundingClientRect();
    Object.assign(box.style, { left: Math.max(0, r.left - 3) + 'px', top: Math.max(0, r.top - 3) + 'px', width: Math.max(12, r.width + 6) + 'px', height: Math.max(12, r.height + 6) + 'px' });
    tip.textContent = 'Image  ' + Math.round(r.width) + '×' + Math.round(r.height) + '  · click to save image, Esc to stop';
    tip.style.left = Math.min(Math.max(8, r.left), innerWidth - 340) + 'px';
    tip.style.top = (r.top > 42 ? r.top - 34 : r.bottom + 8) + 'px';
  };
  const done = (val) => { delete window.__auraCancelPick; removeEventListener('mousemove', move, true); removeEventListener('click', click, true); removeEventListener('keydown', key, true); box.remove(); tip.remove(); resolve(val); };
  window.__auraCancelPick = () => done(null);
  const click = (e) => {
    e.preventDefault(); e.stopPropagation();
    const el = cur || pickTarget(e.target);
    if (!el) return done(null);
    const r = el.getBoundingClientRect();
    const img = el.tagName === 'IMG' ? el : el.querySelector && el.querySelector('img');
    const bg = getComputedStyle(el).backgroundImage || '';
    const m = /url\\(["']?([^"')]+)["']?\\)/.exec(bg);
    const src = (img && (img.currentSrc || img.src)) || (m && m[1]) || '';
    const alt = ((img && img.alt) || '').trim();
    const fig = el.closest && el.closest('figure,article');
    const fc = fig && fig.querySelector('figcaption,h2,h3');
    const caption = ((fc && fc.innerText) || (img && img.getAttribute && img.getAttribute('title')) || '').trim().replace(/\\s+/g, ' ').slice(0, 140);
    const natW = Math.round((img && img.naturalWidth) || r.width);
    const natH = Math.round((img && img.naturalHeight) || r.height);
    const aspect = Math.max(natW, natH) <= 120 ? 'thumbnail' : (natW > natH * 1.3 ? 'landscape' : natH > natW * 1.2 ? 'portrait' : 'square');
    const format = /\\.svg(\\?|$)/i.test(src) ? 'vector' : /\\.gif(\\?|$)/i.test(src) ? 'animated' : 'photo';
    done({
      src, alt, caption, aspect, format,
      width: natW,
      height: natH,
      rect: { x: Math.max(0, r.left), y: Math.max(0, r.top), width: Math.max(12, Math.min(r.width, innerWidth)), height: Math.max(12, Math.min(r.height, innerHeight)) }
    });
  };
  const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); done(null); } };
  addEventListener('mousemove', move, true); addEventListener('click', click, true); addEventListener('keydown', key, true);
})`;

// Pick a specific element on the page to inspect its HTML & computed CSS.
const PICK_ELEMENT = `new Promise((resolve) => {
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;border:2px solid #9EB8D9;border-radius:4px;background:rgba(158,184,217,.1);transition:all .05s';
  const toHex = (c) => {
    const m = c && c.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
    if (p.length < 3 || p.slice(0, 3).some(v => !Number.isFinite(v))) return null;
    if (p.length > 3 && p[3] < 0.15) return null;
    return '#' + p.slice(0, 3).map(v => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
  };
  const tip = document.createElement('div');
  tip.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;background:#161616;color:#F2F2F2;font:500 11.5px ui-monospace,monospace;padding:6px 10px;border-radius:8px;border:1px solid #2A2A2A;white-space:nowrap;display:flex;align-items:center;gap:8px;box-shadow:0 10px 28px rgba(0,0,0,.45)';
  document.documentElement.append(box, tip);
  let cur = null;
  const labelOf = (el) => {
    let s = el.tagName.toLowerCase();
    if (el.id) s += '#' + el.id;
    if (typeof el.className === 'string' && el.className.trim()) s += '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.');
    return s;
  };
  const swatch = (hex, lbl) => {
    const wrap = document.createElement('span');
    wrap.style.cssText = 'display:inline-flex;align-items:center;gap:4px';
    const dot = document.createElement('i');
    dot.style.cssText = 'width:9px;height:9px;border-radius:50%;background:' + hex + ';border:1px solid rgba(255,255,255,.25);display:inline-block';
    wrap.append(dot, document.createTextNode((lbl ? lbl + ' ' : '') + hex));
    return wrap;
  };
  const move = (e) => {
    try {
      if (!box.isConnected || !tip.isConnected) document.documentElement.append(box, tip);
      const el = document.elementFromPoint(e.clientX, e.clientY);
      if (!el || el === box || el === tip || tip.contains(el)) return;
      cur = el;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      const fam = (cs.fontFamily || '').split(',')[0].replace(/["']/g, '').trim();
      const sz = Math.round(parseFloat(cs.fontSize)) + 'px';
      const fg = toHex(cs.color);
      const bg = toHex(cs.backgroundColor);
      Object.assign(box.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
      const lbl = document.createElement('span');
      lbl.style.color = '#9EB8D9';
      lbl.textContent = labelOf(el);
      const meta = document.createElement('span');
      meta.textContent = fam + ' ' + cs.fontWeight + ' ' + sz;
      const parts = [lbl, meta];
      if (fg) parts.push(swatch(fg, ''));
      if (bg) parts.push(swatch(bg, 'bg'));
      tip.replaceChildren(...parts);
      const tipW = tip.offsetWidth || 360;
      tip.style.left = Math.min(Math.max(8, r.left), Math.max(8, innerWidth - tipW - 8)) + 'px';
      tip.style.top = (r.top > 40 ? r.top - 34 : r.bottom + 8) + 'px';
    } catch (_) {}
  };
  const done = (val) => { delete window.__auraCancelPick; removeEventListener('mousemove', move, true); removeEventListener('click', click, true); removeEventListener('keydown', key, true); box.remove(); tip.remove(); resolve(val); };
  window.__auraCancelPick = () => done(null);
  const click = (e) => {
    e.preventDefault(); e.stopPropagation();
    const el = cur || e.target;
    if (!el) return done(null);
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    const html = (el.outerHTML || '').replace(/\s+/g, ' ').slice(0, 1200);
    const toHex = (c) => {
      const m = c && c.match(/rgba?\(([^)]+)\)/);
      if (!m) return null;
      const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
      if (p.length > 3 && p[3] < 0.15) return null;
      return '#' + p.slice(0, 3).map(v => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
    };
    const areaColors = [];
    const seenC = new Set();
    const addC = (hex, role) => { if (hex && !seenC.has(hex)) { seenC.add(hex); areaColors.push({ hex, role }); } };
    const areaFonts = [];
    const seenF = new Set();
    const nodes = [el, ...el.querySelectorAll('*')].slice(0, 60);
    for (const nd of nodes) {
      const ncs = getComputedStyle(nd);
      addC(toHex(ncs.backgroundColor), nd === el ? 'Area background' : 'Surface');
      addC(toHex(ncs.color), 'Text');
      if (parseFloat(ncs.borderTopWidth) > 0) addC(toHex(ncs.borderTopColor), 'Border');
      const fam = (ncs.fontFamily || '').split(',')[0].replace(/["']/g, '').trim();
      const fk = fam + '|' + ncs.fontWeight + '|' + Math.round(parseFloat(ncs.fontSize));
      if (fam && !seenF.has(fk) && areaFonts.length < 4) {
        seenF.add(fk);
        areaFonts.push({
          family: fam, stack: ncs.fontFamily, weight: ncs.fontWeight,
          size: Math.round(parseFloat(ncs.fontSize)) + 'px',
          lineHeight: ncs.lineHeight, letterSpacing: ncs.letterSpacing,
          role: nd === el ? 'Element' : (/^H[1-3]$/.test(nd.tagName) ? 'Heading' : 'Text'),
          licence: 'Pointed area'
        });
      }
    }
    done({
      selector: labelOf(el),
      tag: el.tagName.toLowerCase(),
      width: Math.round(r.width),
      height: Math.round(r.height),
      html,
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
    });
  };
  const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); done(null); } };
  addEventListener('mousemove', move, true); addEventListener('click', click, true); addEventListener('keydown', key, true);
})`;

// The page's own eyedropper. Needs a user gesture, which executeJavaScript can supply.
const PICK_COLOUR = `(async () => {
  if (!window.EyeDropper) return null;
  try { const r = await new EyeDropper().open(); return r.sRGBHex; } catch (e) { return null; }
})()`;

module.exports = { READ_LOOK, PICK_TYPE, PICK_AREA, PICK_COLOUR, PICK_ILLUSTRATION, PICK_IMAGE, PICK_ELEMENT };
