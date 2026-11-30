// Typeface knowledge base, website categorization, and complementary colour math.

const TYPEFACE_DB = {
  geist: {
    classification: 'Neo-grotesk Sans-serif',
    tags: ['Sans-serif', 'Neo-grotesk', 'Variable', 'UI'],
    creator: 'Vercel (Rauno Freiberg & Evil Martians)',
    year: '2023',
    whereToFind: 'Vercel Font / Google Fonts',
    url: 'https://fonts.google.com/specimen/Geist',
    usage: 'Engineered for product UI, dark-ground interfaces, and sharp tight-tracked headings (-0.02em) alongside tabular metrics.',
    pairings: ['Geist Mono', 'Instrument Serif', 'Newsreader']
  },
  'geist mono': {
    classification: 'Geometric Monospace',
    tags: ['Monospace', 'Technical', 'Variable'],
    creator: 'Vercel (Rauno Freiberg & Evil Martians)',
    year: '2023',
    whereToFind: 'Vercel Font / Google Fonts',
    url: 'https://fonts.google.com/specimen/Geist+Mono',
    usage: 'Ideal for uppercase section labels, tabular data, code blocks, shortcuts, and metadata paired with a clean grotesk display face.',
    pairings: ['Geist', 'Inter', 'PP Neue Montreal']
  },
  inter: {
    classification: 'Humanist Neo-grotesk',
    tags: ['Sans-serif', 'UI', 'Variable', 'Readable'],
    creator: 'Rasmus Andersson',
    year: '2017',
    whereToFind: 'Google Fonts / rsms.me/inter',
    url: 'https://fonts.google.com/specimen/Inter',
    usage: 'High x-height workhorse built for small UI labels, dashboards, and long-form web reading at 13px–16px.',
    pairings: ['JetBrains Mono', 'Instrument Serif', 'Fraunces']
  },
  'redaction 50': {
    classification: 'Editorial Display Serif',
    tags: ['Serif', 'Display', 'Expressive'],
    creator: 'Titus Kaphar, Reginald Dwayne Betts & Forest Young',
    year: '2019',
    whereToFind: 'Redaction.us / GitHub (Open Source)',
    url: 'https://www.redaction.us/',
    usage: 'Expressive distressed editorial serif crafted for evocative hero titles, essays, cultural projects, and storytelling headlines.',
    pairings: ['Geist Mono', 'IBM Plex Mono', 'Inter']
  },
  redaction: {
    classification: 'Editorial Serif',
    tags: ['Serif', 'Editorial', 'Historical'],
    creator: 'Titus Kaphar, Reginald Dwayne Betts & Forest Young',
    year: '2019',
    whereToFind: 'Redaction.us / GitHub',
    url: 'https://www.redaction.us/',
    usage: 'Strong for narrative headlines and editorial subheads balanced against clean monospace captions.',
    pairings: ['IBM Plex Mono', 'Geist', 'Inter']
  },
  'helvetica neue': {
    classification: 'Neo-grotesk Sans-serif',
    tags: ['Sans-serif', 'Swiss', 'Neo-grotesk'],
    creator: 'Max Miedinger & Eduard Hoffmann (Linotype / Haas)',
    year: '1983 (orig. 1957)',
    whereToFind: 'Linotype / MyFonts / macOS System',
    url: 'https://www.fonts.com/font/linotype/neue-helvetica',
    usage: 'Timeless Swiss modernist clarity for grid layouts, signage, minimalist portfolios, and bold poster lockups.',
    pairings: ['Garamond', 'Georgia', 'IBM Plex Mono']
  },
  helvetica: {
    classification: 'Neo-grotesk Sans-serif',
    tags: ['Sans-serif', 'Swiss', 'Classic'],
    creator: 'Max Miedinger & Eduard Hoffmann (Haas Type Foundry)',
    year: '1957',
    whereToFind: 'Linotype / MyFonts',
    url: 'https://fontsinuse.com/typefaces/44/helvetica',
    usage: 'Iconic neutral grotesk suited for disciplined typographic grids, brand marks, and crisp contrast-led layouts.',
    pairings: ['Georgia', 'Times New Roman', 'Courier Prime']
  },
  'neue haas grotesk': {
    classification: 'Neo-grotesk Sans-serif',
    tags: ['Sans-serif', 'Swiss', 'Editorial'],
    creator: 'Max Miedinger (revived by Christian Schwartz, Commercial Type)',
    year: '2010 (orig. 1957)',
    whereToFind: 'Commercial Type / Adobe Fonts',
    url: 'https://fonts.adobe.com/fonts/neue-haas-grotesk',
    usage: 'Warm optical-size restoration of original Helvetica; excels in large editorial display titles and art direction.',
    pairings: ['Newsreader', 'Caslon', 'GT America Mono']
  },
  'instrument serif': {
    classification: 'Condensed Editorial Serif',
    tags: ['Serif', 'Editorial', 'Condensed', 'Display'],
    creator: 'Rodrigo Fuenzalida & Jordan Egstad (Instrument)',
    year: '2023',
    whereToFind: 'Google Fonts',
    url: 'https://fonts.google.com/specimen/Instrument+Serif',
    usage: 'Refined condensed editorial serif tailored for luxury hero typography, lookbooks, and modern SaaS brand headers.',
    pairings: ['Geist', 'Inter', 'DM Sans']
  },
  'playfair display': {
    classification: 'Transitional High-Contrast Serif',
    tags: ['Serif', 'High-contrast', 'Editorial'],
    creator: 'Claus Eggers Sørensen',
    year: '2011',
    whereToFind: 'Google Fonts',
    url: 'https://fonts.google.com/specimen/Playfair+Display',
    usage: 'Commanding high-contrast titling face; reserve for H1/H2 display moments over warm ivory or dark obsidian surfaces.',
    pairings: ['Lato', 'Inter', 'Source Sans 3']
  },
  newsreader: {
    classification: 'Editorial Optical Serif',
    tags: ['Serif', 'Long-form', 'Optical-size'],
    creator: 'Production Type',
    year: '2021',
    whereToFind: 'Google Fonts / Production Type',
    url: 'https://fonts.google.com/specimen/Newsreader',
    usage: 'Designed specifically for sustained digital reading, long-form articles, and literary headlines at 17px–22px body or 40px display.',
    pairings: ['Inter', 'Geist', 'IBM Plex Mono']
  },
  fraunces: {
    classification: 'Soft Old-Style Serif',
    tags: ['Serif', 'Variable', 'Warm', 'Expressive'],
    creator: 'Undercase Type (Phaedra Charles & Flavia Zimbardi)',
    year: '2020',
    whereToFind: 'Google Fonts',
    url: 'https://fonts.google.com/specimen/Fraunces',
    usage: 'Wonky expressive variable serif with Softness/Wonk axes; ideal for characterful consumer brands and editorial headers.',
    pairings: ['Plus Jakarta Sans', 'DM Sans', 'Inter']
  },
  'space grotesk': {
    classification: 'Proportional Geometric Grotesk',
    tags: ['Sans-serif', 'Geometric', 'Quirky'],
    creator: 'Florian Karsten',
    year: '2018',
    whereToFind: 'Google Fonts / Florian Karsten',
    url: 'https://fonts.google.com/specimen/Space+Grotesk',
    usage: 'Geometric sans with subtle technical ink-traps; shines in creative tech brands, startups, and bold poster scales.',
    pairings: ['Space Mono', 'IBM Plex Sans', 'Inter']
  },
  'plus jakarta sans': {
    classification: 'Geometric Sans-serif',
    tags: ['Sans-serif', 'Geometric', 'Modern'],
    creator: 'Tokotype (Gumpita Rahayu)',
    year: '2020',
    whereToFind: 'Google Fonts / Tokotype',
    url: 'https://fonts.google.com/specimen/Plus+Jakarta+Sans',
    usage: 'Friendly contemporary geometric sans well-suited for marketing sites, fintech dashboards, and clean card grids.',
    pairings: ['JetBrains Mono', 'Fraunces', 'Inter']
  },
  'dm sans': {
    classification: 'Low-Contrast Geometric Sans',
    tags: ['Sans-serif', 'Geometric', 'Minimal'],
    creator: 'Colophon Foundry & Jonny Pinhorn (DeepMind / Google)',
    year: '2019',
    whereToFind: 'Google Fonts',
    url: 'https://fonts.google.com/specimen/DM+Sans',
    usage: 'Balanced geometric proportions for clean marketing copy, navigation bars, and tight SaaS interfaces.',
    pairings: ['DM Mono', 'Instrument Serif', 'Newsreader']
  },
  'ibm plex sans': {
    classification: 'Industrial Grotesk Sans-serif',
    tags: ['Sans-serif', 'Technical', 'Grotesque'],
    creator: 'Mike Abbink & Bold Monday (IBM)',
    year: '2017',
    whereToFind: 'Google Fonts / IBM Plex',
    url: 'https://fonts.google.com/specimen/IBM+Plex+Sans',
    usage: 'Engineered humanist-grotesk built for documentation, technical platforms, financial interfaces, and structured editorial.',
    pairings: ['IBM Plex Mono', 'IBM Plex Serif', 'Newsreader']
  },
  'ibm plex mono': {
    classification: 'Humanist Monospace',
    tags: ['Monospace', 'Technical', 'Documentation'],
    creator: 'Mike Abbink & Bold Monday (IBM)',
    year: '2017',
    whereToFind: 'Google Fonts / IBM Plex',
    url: 'https://fonts.google.com/specimen/IBM+Plex+Mono',
    usage: 'Crisp serif-tailed monospace ideal for code snippets, data specs, indices, and architectural grid labels.',
    pairings: ['IBM Plex Sans', 'Geist', 'Neue Haas Grotesk']
  },
  'jetbrains mono': {
    classification: 'Developer Monospace',
    tags: ['Monospace', 'Coding', 'Ligatures'],
    creator: 'JetBrains & Philipp Nurullin',
    year: '2020',
    whereToFind: 'Google Fonts / JetBrains.com',
    url: 'https://fonts.google.com/specimen/JetBrains+Mono',
    usage: 'Tall x-height coding font built for terminals, technical inspectors, hex tokens, and developer tooling.',
    pairings: ['Inter', 'Geist', 'Space Grotesk']
  },
  'pp neue montreal': {
    classification: 'Swiss Neo-grotesk',
    tags: ['Sans-serif', 'Grotesque', 'Editorial'],
    creator: 'Pangram Pangram Foundry (Mathieu Desjardins)',
    year: '2019',
    whereToFind: 'Pangram Pangram Foundry',
    url: 'https://pangrampangram.com/products/neue-montreal',
    usage: 'Crisp studio grotesk popular in portfolio showcases, creative agencies, and tightly spaced display systems.',
    pairings: ['PP Editorial New', 'Geist Mono', 'JetBrains Mono']
  },
  'sf pro': {
    classification: 'Humanist Neo-grotesk',
    tags: ['Sans-serif', 'System', 'UI'],
    creator: 'Apple Design Team',
    year: '2015',
    whereToFind: 'developer.apple.com/fonts (macOS / iOS)',
    url: 'https://developer.apple.com/fonts/',
    usage: 'Native Apple system UI typeface with optical Display/Text sizing for crisp legibility across desktop and mobile.',
    pairings: ['SF Mono', 'New York Serif', 'Geist Mono']
  },
  georgia: {
    classification: 'Transitional Screen Serif',
    tags: ['Serif', 'System', 'Long-form'],
    creator: 'Matthew Carter (Microsoft)',
    year: '1993',
    whereToFind: 'System Standard / Monotype',
    url: 'https://fontsinuse.com/typefaces/4507/georgia',
    usage: 'Generous x-height serif optimized for long-form editorial articles and pull quotes on any screen.',
    pairings: ['Helvetica Neue', 'Inter', 'SF Pro'],
    freeAlternatives: [
      { name: 'Newsreader', url: 'https://fonts.google.com/specimen/Newsreader' },
      { name: 'Libre Baskerville', url: 'https://fonts.google.com/specimen/Libre+Baskerville' }
    ]
  },
  'nb architect': {
    classification: 'Technical Geometric Grotesk',
    tags: ['Sans-serif', 'Technical', 'Architectural', 'Commercial'],
    creator: 'Stefan Gandl (Neubau Berlin)',
    year: '2016',
    whereToFind: 'Neubau Laden (neubauladen.com)',
    url: 'https://neubauladen.com/product/nb-architect-pro/',
    usage: 'Crisp architectural grotesk with engineered proportions for editorial grids, studio sites, and technical captions.',
    pairings: ['IBM Plex Mono', 'Geist Mono', 'Inter'],
    freeAlternatives: [
      { name: 'Space Grotesk', url: 'https://fonts.google.com/specimen/Space+Grotesk' },
      { name: 'Archivo', url: 'https://fonts.google.com/specimen/Archivo' },
      { name: 'IBM Plex Sans', url: 'https://fonts.google.com/specimen/IBM+Plex+Sans' }
    ]
  },
  'nb international': {
    classification: 'Neo-grotesk Sans-serif',
    tags: ['Sans-serif', 'Swiss', 'Commercial'],
    creator: 'Stefan Gandl (Neubau Berlin)',
    year: '2011',
    whereToFind: 'Neubau Laden (neubauladen.com)',
    url: 'https://neubauladen.com/product/nb-international-pro/',
    usage: 'Disciplined Swiss grotesk with mono companion, built for design portfolios, art books, and stark UI.',
    pairings: ['Geist Mono', 'Newsreader', 'Inter'],
    freeAlternatives: [
      { name: 'Inter', url: 'https://fonts.google.com/specimen/Inter' },
      { name: 'Plus Jakarta Sans', url: 'https://fonts.google.com/specimen/Plus+Jakarta+Sans' }
    ]
  },
  'suisse intl': {
    classification: 'Neo-grotesk Sans-serif',
    tags: ['Sans-serif', 'Swiss', 'Commercial'],
    creator: 'Ian Party (Swiss Typefaces)',
    year: '2011',
    whereToFind: 'Swiss Typefaces',
    url: 'https://www.swisstypefaces.com/fonts/suisse/',
    usage: 'Utilitarian Swiss neo-grotesk prized by design studios and luxury editorial sites.',
    pairings: ['Suisse Works', 'IBM Plex Mono', 'Instrument Serif'],
    freeAlternatives: [
      { name: 'Inter', url: 'https://fonts.google.com/specimen/Inter' },
      { name: 'DM Sans', url: 'https://fonts.google.com/specimen/DM+Sans' }
    ]
  },
  'gt america': {
    classification: 'American Gothic / Swiss Grotesk',
    tags: ['Sans-serif', 'Editorial', 'Commercial'],
    creator: 'Noël Leu (Grilli Type)',
    year: '2016',
    whereToFind: 'Grilli Type (grillitype.com)',
    url: 'https://www.grillitype.com/typeface/gt-america',
    usage: 'Bridges 19th-century American Gothic and Swiss Neo-Grotesk; strong for bold headlines and tight captions.',
    pairings: ['GT Super', 'IBM Plex Mono', 'Newsreader'],
    freeAlternatives: [
      { name: 'Archivo', url: 'https://fonts.google.com/specimen/Archivo' },
      { name: 'Work Sans', url: 'https://fonts.google.com/specimen/Work+Sans' }
    ]
  },
  'abc diatype': {
    classification: 'Neo-grotesk Sans-serif',
    tags: ['Sans-serif', 'UI', 'Commercial'],
    creator: 'Oskar Kaufmann & Dinamo',
    year: '2020',
    whereToFind: 'ABC Dinamo (abcdinamo.com)',
    url: 'https://abcdinamo.com/typefaces/diatype',
    usage: 'Warm, subtly quirky grotesk for modern product UI, creative studios, and brand systems.',
    pairings: ['ABC Arizona', 'Geist Mono', 'Instrument Serif'],
    freeAlternatives: [
      { name: 'Geist', url: 'https://fonts.google.com/specimen/Geist' },
      { name: 'DM Sans', url: 'https://fonts.google.com/specimen/DM+Sans' }
    ]
  },
  'pp neue montreal': {
    classification: 'Neue Grotesk Sans-serif',
    tags: ['Sans-serif', 'Display', 'Commercial'],
    creator: 'Mathieu Desjardins (Pangram Pangram)',
    year: '2018',
    whereToFind: 'Pangram Pangram Foundry',
    url: 'https://pangrampangram.com/products/neue-montreal',
    usage: 'Tight-tracked contemporary grotesk widely used on Awwwards studios and editorial hero headers.',
    pairings: ['Editorial New', 'Geist Mono', 'Instrument Serif'],
    freeAlternatives: [
      { name: 'Manrope', url: 'https://fonts.google.com/specimen/Manrope' },
      { name: 'Plus Jakarta Sans', url: 'https://fonts.google.com/specimen/Plus+Jakarta+Sans' }
    ]
  },
  'editorial new': {
    classification: 'Narrow Editorial Serif',
    tags: ['Serif', 'Editorial', 'Condensed', 'Commercial'],
    creator: 'Mathieu Desjardins (Pangram Pangram)',
    year: '2019',
    whereToFind: 'Pangram Pangram Foundry',
    url: 'https://pangrampangram.com/products/editorial-new',
    usage: '90s-inspired narrow editorial serif for dramatic headlines paired with tight grotesk body text.',
    pairings: ['PP Neue Montreal', 'Geist', 'Inter'],
    freeAlternatives: [
      { name: 'Instrument Serif', url: 'https://fonts.google.com/specimen/Instrument+Serif' },
      { name: 'Cormorant Garamond', url: 'https://fonts.google.com/specimen/Cormorant+Garamond' }
    ]
  }
};

function hslFromHex(hex) {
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
  return { h, s, l };
}

function hexFromHsl(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = ((h % 360) + 360) % 360 / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  let r1 = 0, g1 = 0, b1 = 0;
  if (hp < 1) [r1, g1, b1] = [c, x, 0];
  else if (hp < 2) [r1, g1, b1] = [x, c, 0];
  else if (hp < 3) [r1, g1, b1] = [0, c, x];
  else if (hp < 4) [r1, g1, b1] = [0, x, c];
  else if (hp < 5) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];
  const m = l - c / 2;
  return '#' + [r1 + m, g1 + m, b1 + m].map(v => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
}

function complementaryHex(hex) {
  const { h, s, l } = hslFromHex(hex);
  if (s < 0.08) {
    const invL = l < 0.5 ? Math.min(0.94, l + 0.72) : Math.max(0.08, l - 0.72);
    return {
      hex: hexFromHsl(h, s, invL),
      label: l < 0.5 ? 'High-contrast light pair' : 'High-contrast dark pair',
      achromatic: true
    };
  }
  const compHex = hexFromHsl((h + 180) % 360, s, l);
  return { hex: compHex, label: 'Complementary (180° opposite)', achromatic: false };
}

function normalizeFamily(name) {
  return String(name || '')
    .trim()
    .replace(/\b(thin|extralight|extra light|ultralight|ultra light|light|regular|book|roman|normal|medium|semibold|semi bold|demibold|demi bold|bold|extrabold|extra bold|ultrabold|ultra bold|black|heavy|italic|oblique|variable|var|pro|std|web|webfont)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function defaultFreeAlternatives(classification) {
  if (/mono/i.test(classification)) {
    return [
      { name: 'Geist Mono', url: 'https://fonts.google.com/specimen/Geist+Mono' },
      { name: 'IBM Plex Mono', url: 'https://fonts.google.com/specimen/IBM+Plex+Mono' },
      { name: 'JetBrains Mono', url: 'https://fonts.google.com/specimen/JetBrains+Mono' }
    ];
  }
  if (/serif/i.test(classification)) {
    return [
      { name: 'Instrument Serif', url: 'https://fonts.google.com/specimen/Instrument+Serif' },
      { name: 'Newsreader', url: 'https://fonts.google.com/specimen/Newsreader' },
      { name: 'Fraunces', url: 'https://fonts.google.com/specimen/Fraunces' }
    ];
  }
  return [
    { name: 'Geist', url: 'https://fonts.google.com/specimen/Geist' },
    { name: 'Inter', url: 'https://fonts.google.com/specimen/Inter' },
    { name: 'Space Grotesk', url: 'https://fonts.google.com/specimen/Space+Grotesk' }
  ];
}

function typefaceProfile(face = {}) {
  const famRaw = String(face.family || 'Sans-serif').trim();
  const baseFam = normalizeFamily(famRaw) || famRaw;
  const key = famRaw.toLowerCase();
  const baseKey = baseFam.toLowerCase();
  const hit = TYPEFACE_DB[key] || TYPEFACE_DB[baseKey] || TYPEFACE_DB[key.replace(/\s+\d+$/, '')] || TYPEFACE_DB[baseKey.replace(/\s+\d+$/, '')] || null;
  if (hit) {
    return Object.assign({ family: famRaw, baseFamily: baseFam }, hit, {
      url: hit.url || face.url || 'https://fonts.google.com/?query=' + encodeURIComponent(baseFam),
      freeAlternatives: hit.freeAlternatives || defaultFreeAlternatives(hit.classification || '')
    });
  }
  const haystack = (famRaw + ' ' + (face.stack || '')).toLowerCase();
  const isMono = /mono|code|courier|menlo|consolas/.test(haystack);
  const isSerif = !isMono && (/serif|garamond|caslon|baskerville|georgia|times|palatino|bodoni|didot|editorial/.test(haystack));
  const isGrotesk = !isMono && !isSerif && /grotesk|grotesque|neue|sans|display/.test(haystack);
  const classification = isMono ? 'Monospace' : isSerif ? 'Serif' : isGrotesk ? 'Neo-grotesk Sans-serif' : 'Sans-serif';
  const tags = isMono ? ['Monospace', 'Technical'] : isSerif ? ['Serif', 'Editorial'] : ['Sans-serif', 'Modern'];
  const lic = String(face.licence || '');
  const isGoogle = /google fonts/i.test(lic);
  const isSys = /system/i.test(lic);
  return {
    family: famRaw,
    baseFamily: baseFam,
    classification,
    tags,
    creator: isSys ? 'System Standard Foundry' : isGoogle ? 'Google Fonts Partner Foundry' : 'Independent Foundry / Web Font',
    year: isSys ? 'System built-in' : 'Web release',
    whereToFind: isSys ? 'Built into macOS / Web' : isGoogle ? 'Google Fonts' : (face.sourceUrl ? 'Self-hosted WOFF2 / Foundry' : 'Google Fonts / Foundry Search'),
    url: face.url || (isGoogle ? 'https://fonts.google.com/specimen/' + encodeURIComponent(baseFam).replace(/%20/g, '+') : 'https://fonts.google.com/?query=' + encodeURIComponent(baseFam)),
    usage: isMono
      ? 'Works cleanly for code blocks, tabular figures, keyboard hints, and crisp uppercase metadata labels.'
      : isSerif
        ? 'Suited for editorial headlines, pull quotes, and comfortable long-form storytelling paired with a quiet sans.'
        : 'Versatile for clean interface hierarchy, navigation chrome, and readable body copy.',
    pairings: isMono
      ? ['Geist', 'Inter', 'Instrument Serif']
      : isSerif
        ? ['Geist', 'Inter', 'IBM Plex Mono']
        : ['Geist Mono', 'Newsreader', 'Instrument Serif'],
    freeAlternatives: defaultFreeAlternatives(classification)
  };
}

function classifyWebsite({ url = '', host = '', title = '', description = '', look = null, madeBy = '' } = {}) {
  const hay = `${host} ${title} ${description}`.toLowerCase();
  let category = 'Web Reference';
  if (/awwwards|godly|dribbble|behance|siteinspire|lapa\.ninja|land-book|mobbin/.test(hay)) category = 'Design Showcase';
  else if (/fonts\.google|fontsinuse|pangrampangram|type|typography|foundry|redaction/.test(hay)) category = 'Typography & Type';
  else if (/github|vercel|stripe|linear|figma|tailwind|dev|docs|documentation|api/.test(hay)) category = 'Product & Dev Tool';
  else if (/studio|agency|portfolio|design|creative|freight/.test(hay)) category = 'Design Studio';
  else if (/blog|journal|magazine|news|essay|editorial|medium|substack/.test(hay)) category = 'Editorial';
  else if (/shop|store|commerce|pricing|product/.test(hay)) category = 'Commerce & Product';
  else if (/spotify|youtube|music|stream|mail|notion/.test(hay)) category = 'Web App';

  const lk = look || {};
  const styleName = (lk.style && lk.style.name) || (lk.dark ? 'Dark Minimal' : 'Light Editorial');
  const face = (lk.faces && lk.faces[0] && lk.faces[0].family) || 'sans-serif';
  const acc = (lk.colours || []).find(c => c.role === 'Accent');
  const bg = (lk.colours && lk.colours[0] && lk.colours[0].hex) || (lk.dark ? '#0B0B0B' : '#FFFFFF');
  const aiSummary = (lk.style && lk.style.reason)
    ? lk.style.reason
    : `${category} with a ${styleName.toLowerCase()} visual language on ${bg} surfaces, led by ${face} typography${acc ? ` and ${acc.hex} accents` : ''}.`;

  return { category, styleName, aiSummary, madeBy: madeBy || lk.madeBy || '' };
}

module.exports = { TYPEFACE_DB, complementaryHex, normalizeFamily, typefaceProfile, classifyWebsite };
