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
    sourceLabel: 'Pangram Pangram',
    url: 'https://pangrampangram.com/products/editorial-new',
    usage: '90s-inspired narrow editorial serif for dramatic headlines paired with tight grotesk body text.',
    pairings: ['PP Neue Montreal', 'Geist', 'Inter'],
    freeAlternatives: [
      { name: 'Instrument Serif', url: 'https://fonts.google.com/specimen/Instrument+Serif' },
      { name: 'Cormorant Garamond', url: 'https://fonts.google.com/specimen/Cormorant+Garamond' }
    ]
  },
  supply: {
    classification: 'Technical Monospace',
    tags: ['Monospace', 'Technical', 'Swiss', 'Commercial'],
    creator: 'Mathieu Desjardins (Pangram Pangram)',
    year: '2020',
    whereToFind: 'Pangram Pangram Foundry',
    sourceLabel: 'Pangram Pangram',
    url: 'https://pangrampangram.com/products/supply',
    usage: 'Industrial, Swiss-inspired technical mono built for DJ hardware UIs, sound tools, labels, and bold display headlines.',
    pairings: ['Inter', 'Geist', 'Space Mono'],
    freeAlternatives: [
      { name: 'Space Mono', url: 'https://fonts.google.com/specimen/Space+Mono' },
      { name: 'IBM Plex Mono', url: 'https://fonts.google.com/specimen/IBM+Plex+Mono' },
      { name: 'JetBrains Mono', url: 'https://fonts.google.com/specimen/JetBrains+Mono' }
    ]
  },
  'benton sans': {
    classification: 'Humanist Grotesk Sans-serif',
    tags: ['Sans-serif', 'Editorial', 'Grotesque', 'Commercial'],
    creator: 'Tobias Frere-Jones & Cyrus Highsmith (Font Bureau)',
    year: '1995',
    whereToFind: 'Adobe Fonts / Type Network',
    sourceLabel: 'Adobe Fonts',
    url: 'https://fonts.adobe.com/fonts/benton-sans',
    usage: 'Refined News Gothic revival engineered for dense editorial navigation, UI tables, and clear multi-weight hierarchy.',
    pairings: ['Georgia', 'Newsreader', 'IBM Plex Mono'],
    freeAlternatives: [
      { name: 'Libre Franklin', url: 'https://fonts.google.com/specimen/Libre+Franklin' },
      { name: 'Inter', url: 'https://fonts.google.com/specimen/Inter' }
    ]
  },
  relay: {
    classification: 'Geometric Grotesk Sans-serif',
    tags: ['Sans-serif', 'Condensed', 'Editorial', 'Commercial'],
    creator: 'Cyrus Highsmith (Font Bureau)',
    year: '1999',
    whereToFind: 'Adobe Fonts / Type Network',
    sourceLabel: 'Adobe Fonts',
    url: 'https://fonts.adobe.com/fonts/relay',
    usage: 'Lively narrow grotesk suited for compact headlines, editorial callouts, and interactive UI tabs.',
    pairings: ['Benton Sans', 'Inter', 'IBM Plex Mono'],
    freeAlternatives: [
      { name: 'Archivo Narrow', url: 'https://fonts.google.com/specimen/Archivo+Narrow' },
      { name: 'Space Grotesk', url: 'https://fonts.google.com/specimen/Space+Grotesk' }
    ]
  },
  satoshi: {
    classification: 'Modernist Sans-serif',
    tags: ['Sans-serif', 'Geometric', 'UI', 'Free'],
    creator: 'Deni Anggara (Indian Type Foundry)',
    year: '2021',
    whereToFind: 'Fontshare (Free)',
    sourceLabel: 'Fontshare',
    free: true,
    url: 'https://www.fontshare.com/fonts/satoshi',
    usage: 'Crisp modernist sans combining clean geometric letterforms with grotesk utility for product sites and studios.',
    pairings: ['Zodiak', 'JetBrains Mono', 'Instrument Serif']
  },
  'clash display': {
    classification: 'Expressive Display Sans-serif',
    tags: ['Sans-serif', 'Display', 'Bold', 'Free'],
    creator: 'Indian Type Foundry',
    year: '2021',
    whereToFind: 'Fontshare (Free)',
    sourceLabel: 'Fontshare',
    free: true,
    url: 'https://www.fontshare.com/fonts/clash-display',
    usage: 'High-impact geometric display sans crafted for oversized hero headlines, dark-ground posters, and kinetic web layouts.',
    pairings: ['Satoshi', 'Inter', 'Geist Mono']
  },
  'cabinet grotesk': {
    classification: 'Expressive Neo-grotesk',
    tags: ['Sans-serif', 'Display', 'Editorial', 'Free'],
    creator: 'Indian Type Foundry',
    year: '2021',
    whereToFind: 'Fontshare (Free)',
    sourceLabel: 'Fontshare',
    free: true,
    url: 'https://www.fontshare.com/fonts/cabinet-grotesk',
    usage: 'Sharp-contrast grotesk built for creative studio headlines, feature cards, and modern editorial layouts.',
    pairings: ['General Sans', 'Inter', 'IBM Plex Mono']
  },
  'general sans': {
    classification: 'Rationalist Grotesk Sans-serif',
    tags: ['Sans-serif', 'UI', 'Neutral', 'Free'],
    creator: 'Frodo Type (Indian Type Foundry)',
    year: '2021',
    whereToFind: 'Fontshare (Free)',
    sourceLabel: 'Fontshare',
    free: true,
    url: 'https://www.fontshare.com/fonts/general-sans',
    usage: 'Clean, compact grotesk for body copy, UI controls, and quiet design systems.',
    pairings: ['Clash Display', 'Cabinet Grotesk', 'Geist Mono']
  },
  switzer: {
    classification: 'Swiss Neo-grotesk',
    tags: ['Sans-serif', 'Swiss', 'UI', 'Free'],
    creator: 'Jérémie Hornus (Indian Type Foundry)',
    year: '2021',
    whereToFind: 'Fontshare (Free)',
    sourceLabel: 'Fontshare',
    free: true,
    url: 'https://www.fontshare.com/fonts/switzer',
    usage: '80s/90s Swiss magazine grotesk versatile enough for both tightly-tracked headlines and clean product UI.',
    pairings: ['Boska', 'JetBrains Mono', 'Geist Mono']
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

function badFontUrl(u) {
  if (!u) return true;
  if (/fontsinuse\.com\/search/i.test(u)) return true;
  if (/\.(woff2?|ttf|otf|eot)(\?|$)/i.test(u)) return true;
  return false;
}

function cleanFamilyName(name) {
  let s = String(name || '').trim().replace(/^["']|["']$/g, '');
  // Strip Next.js / CSS-module font hashes like "__Inter_e66fe9" or "__Inter_Fallback_e66fe9"
  if (/^__/.test(s)) {
    s = s.replace(/^__/, '').replace(/_Fallback_[a-f0-9]+$/i, '').replace(/_[a-f0-9]{5,}$/i, '').replace(/_/g, ' ').trim();
  }
  // Split CamelCase boundaries (e.g. BentonSansRE -> Benton Sans RE, RelayCond -> Relay Cond)
  s = s.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2');
  return s.replace(/\s+/g, ' ').trim();
}

function normalizeFamily(name) {
  return cleanFamilyName(name)
    .replace(/\b(thin|extralight|extra light|ultralight|ultra light|light|regular|book|roman|normal|medium|semibold|semi bold|demibold|demi bold|bold|extrabold|extra bold|ultrabold|ultra bold|black|heavy|italic|oblique|variable|var|pro|std|web|webfont|re|cond|condensed|comp|compressed|extended|ext)\b/gi, ' ')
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
  if (!/sans/i.test(classification) && /serif/i.test(classification)) {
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

function isFreeLicence(lic, url, where) {
  if (/google fonts|fontsource|fontshare|open source|free|system/i.test(String(lic || ''))) return true;
  if (/fonts\.google\.com\/specimen|fontsource\.org|fontshare\.com/i.test(String(url || ''))) return true;
  if (/google fonts|fontsource|fontshare|open source|system/i.test(String(where || ''))) return true;
  return false;
}

function sourceLabelFor({ url = '', licence = '', whereToFind = '', sourceUrl = '', isSys = false } = {}) {
  if (isSys || /system/i.test(licence)) return 'System';
  if (/fonts\.google\.com\/specimen/i.test(url) || /google fonts/i.test(licence) || /google fonts/i.test(whereToFind)) return 'Google Fonts';
  if (/fontsource\.org/i.test(url) || /fontsource/i.test(licence) || /fontsource/i.test(whereToFind)) return 'Fontsource';
  if (/fontshare\.com/i.test(url) || /fontshare/i.test(licence) || /fontshare/i.test(whereToFind)) return 'Fontshare';
  if (/pangrampangram\.com/i.test(url) || /pangram/i.test(whereToFind)) return 'Pangram Pangram';
  if (/fonts\.adobe\.com|typekit/i.test(url + ' ' + sourceUrl + ' ' + licence + ' ' + whereToFind)) return 'Adobe Fonts';
  if (/redaction\.us/i.test(url)) return 'Redaction';
  if (/neubauladen/i.test(url)) return 'Neubau Laden';
  if (/swisstypefaces/i.test(url)) return 'Swiss Typefaces';
  if (/grillitype/i.test(url)) return 'Grilli Type';
  if (/abcdinamo/i.test(url)) return 'ABC Dinamo';
  if (/vercel\.com/i.test(url)) return 'Vercel Font';
  return 'Find font';
}

function findFontUrl(fam) {
  return 'https://www.google.com/search?q=' + encodeURIComponent('"' + fam + '" font typeface');
}

function typefaceProfile(face = {}) {
  const rawName = String(face.family || 'Sans-serif').trim();
  const famRaw = cleanFamilyName(rawName) || rawName;
  const baseFam = normalizeFamily(famRaw) || famRaw;
  const key = famRaw.toLowerCase();
  const baseKey = baseFam.toLowerCase();
  const hit = TYPEFACE_DB[key] || TYPEFACE_DB[baseKey] || TYPEFACE_DB[key.replace(/\s+\d+$/, '')] || TYPEFACE_DB[baseKey.replace(/\s+\d+$/, '')] || null;
  const safeFaceUrl = badFontUrl(face.url) ? '' : face.url;
  if (hit) {
    const resolvedUrl = hit.url || safeFaceUrl || findFontUrl(baseFam);
    const free = hit.free !== undefined ? !!hit.free : isFreeLicence(face.licence, resolvedUrl, hit.whereToFind);
    return Object.assign({ family: famRaw, baseFamily: baseFam }, hit, {
      url: resolvedUrl,
      free,
      sourceLabel: hit.sourceLabel || sourceLabelFor({ url: resolvedUrl, licence: face.licence, whereToFind: hit.whereToFind }),
      freeAlternatives: hit.freeAlternatives || defaultFreeAlternatives(hit.classification || '')
    });
  }
  const haystack = (famRaw + ' ' + (face.stack || '')).toLowerCase();
  const isMono = /mono|code|courier|menlo|consolas/.test(haystack);
  // Strip generic sans-serif / ui-sans-serif tokens before testing for serif keywords.
  const serifHay = haystack.replace(/\b(ui-sans-serif|sans-serif|sans)\b/g, ' ');
  const isSerif = !isMono && (/serif|garamond|caslon|baskerville|georgia|times|palatino|bodoni|didot|editorial/.test(serifHay));
  const isGrotesk = !isMono && !isSerif && /grotesk|grotesque|neue|sans|display/.test(haystack);
  const classification = isMono ? 'Monospace' : isSerif ? 'Serif' : isGrotesk ? 'Neo-grotesk Sans-serif' : 'Sans-serif';
  const tags = isMono ? ['Monospace', 'Technical'] : isSerif ? ['Serif', 'Editorial'] : ['Sans-serif', 'Modern'];
  const lic = String(face.licence || '');
  const isGoogle = /google fonts/i.test(lic) || /fonts\.google\.com/i.test(safeFaceUrl);
  const isFontshare = /fontshare/i.test(lic) || /fontshare\.com/i.test(safeFaceUrl);
  const isFontsource = /fontsource/i.test(lic) || /fontsource\.org/i.test(safeFaceUrl);
  const isAdobe = /adobe/i.test(lic) || /use\.typekit\.net/i.test(String(face.sourceUrl || ''));
  const isSys = /system/i.test(lic);
  const resolvedUrl = isSys ? ''
    : safeFaceUrl || (isGoogle ? ('https://fonts.google.com/specimen/' + encodeURIComponent(baseFam).replace(/%20/g, '+'))
      : isFontshare ? ('https://www.fontshare.com/fonts/' + baseKey.replace(/\s+/g, '-'))
        : isAdobe ? ('https://fonts.adobe.com/search?query=' + encodeURIComponent(baseFam))
          : findFontUrl(baseFam));
  const whereToFind = isSys ? 'Built into macOS / Web'
    : isGoogle ? 'Google Fonts'
      : isFontsource ? 'Fontsource (Open Source)'
        : isFontshare ? 'Fontshare'
          : isAdobe ? 'Adobe Fonts'
            : 'Web Font Search';
  const free = isSys || isGoogle || isFontshare || isFontsource;
  const sourceLabel = sourceLabelFor({ url: resolvedUrl, licence: lic, whereToFind, sourceUrl: face.sourceUrl, isSys });
  return {
    family: famRaw,
    baseFamily: baseFam,
    classification,
    tags,
    free,
    sourceLabel,
    creator: isSys ? 'System Standard Foundry' : isGoogle ? 'Google Fonts Partner Foundry' : isFontsource ? 'Open Source Type Foundry' : 'Independent Foundry / Web Font',
    year: isSys ? 'System built-in' : 'Web release',
    whereToFind,
    url: resolvedUrl,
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

const RESOLVED_CACHE = new Map();

const GENERIC_FONT_ALIASES = new Set(['grotesk', 'grotesque', 'sans', 'serif', 'mono', 'monospace', 'display', 'text', 'body', 'heading', 'custom', 'font', 'type', 'ui']);

async function resolveTypefaceProfile(face = {}) {
  const baseProf = typefaceProfile(face);
  const cacheKey = (baseProf.baseFamily || baseProf.family || '').toLowerCase();
  if (!cacheKey) return baseProf;
  const hit = TYPEFACE_DB[cacheKey] || TYPEFACE_DB[(baseProf.family || '').toLowerCase()];
  if (hit || baseProf.free || /System|Adobe Fonts/i.test(baseProf.sourceLabel || '')) return baseProf;
  if (GENERIC_FONT_ALIASES.has(cacheKey) && !/fonts\.googleapis|fontsource/i.test(String(face.sourceUrl || ''))) {
    return baseProf;
  }
  if (RESOLVED_CACHE.has(cacheKey)) {
    return Object.assign({}, baseProf, RESOLVED_CACHE.get(cacheKey));
  }

  let resolved = null;
  const gfUrl = 'https://fonts.google.com/specimen/' + encodeURIComponent(baseProf.baseFamily).replace(/%20/g, '+');
  const gfCss = 'https://fonts.googleapis.com/css2?family=' + encodeURIComponent(baseProf.baseFamily).replace(/%20/g, '+') + '&display=swap';
  try {
    const r = await fetch(gfCss, { method: 'GET', signal: AbortSignal.timeout(2400) });
    if (r.ok) {
      resolved = {
        url: gfUrl,
        whereToFind: 'Google Fonts',
        sourceLabel: 'Google Fonts',
        creator: 'Google Fonts Partner Foundry',
        free: true
      };
    }
  } catch (_) {}

  if (!resolved) {
    const slug = cacheKey.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (slug) {
      try {
        const r = await fetch(`https://api.fontsource.org/v1/fonts/${encodeURIComponent(slug)}`, { method: 'GET', signal: AbortSignal.timeout(2400) });
        if (r.ok) {
          const data = await r.json().catch(() => null);
          resolved = {
            url: `https://fontsource.org/fonts/${slug}`,
            whereToFind: 'Fontsource (Open Source)',
            sourceLabel: 'Fontsource',
            creator: (data && data.author) || 'Open Source Type Foundry',
            free: true
          };
        }
      } catch (_) {}
    }
  }

  if (resolved) {
    RESOLVED_CACHE.set(cacheKey, resolved);
    return Object.assign({}, baseProf, resolved);
  }
  RESOLVED_CACHE.set(cacheKey, {});
  return baseProf;
}

async function enrichFaces(faces) {
  if (!Array.isArray(faces) || !faces.length) return [];
  return Promise.all(faces.map(async (f) => {
    const profile = await resolveTypefaceProfile(f);
    const displayFam = profile.family || cleanFamilyName(f.family) || f.family;
    const licence = profile.free && (!f.licence || /^Web font$|^Local$|^Pointed area$/i.test(f.licence))
      ? `${profile.sourceLabel}, free`
      : (f.licence || (profile.sourceLabel !== 'Find font' ? profile.sourceLabel : 'Web font'));
    return Object.assign({}, f, {
      family: displayFam,
      url: profile.url || '',
      licence,
      profile
    });
  }));
}

const WEBSITE_CATEGORIES = [
  'Portfolio',
  'Design Studio',
  'Product & Dev Tool',
  'Product & SaaS',
  'Design Showcase',
  'Editorial',
  'Typography & Type',
  'Commerce & Product',
  'Web App',
  '3D & Interactive',
  'Web Reference'
];

function classifyWebsite({ url = '', host = '', title = '', description = '', look = null, madeBy = '' } = {}) {
  const lk = look || {};
  const sig = lk.signals || {};
  const nav = Array.isArray(sig.navLabels) ? sig.navLabels : [];
  const headings = Array.isArray(sig.headings) ? sig.headings : [];
  const textSample = sig.textSample || '';
  const schemaType = String(sig.schemaType || '').toLowerCase();
  const desc = [description, lk.description, lk.keywords].filter(Boolean).join(' ');
  const identityText = [host, title, desc, ...headings].filter(Boolean).join(' ').toLowerCase();
  const domHints = lk.code && lk.code.domTree ? String(lk.code.domTree).replace(/<[^>]+>/g, ' ').slice(0, 600) : '';
  const hay = [host, url, title, desc, madeBy, lk.madeBy, ...nav, ...headings, textSample, domHints].filter(Boolean).join(' ').toLowerCase();
  const navText = nav.join(' | ').toLowerCase();
  const hostLower = String(host || '').toLowerCase();

  const tags = new Set();
  const hasPersonalIntro = /\b(i['’]?m|i am|hi,?\s+i['’]?m|hello,?\s+i['’]?m|my name is)\b/i.test([title, ...headings, textSample].join(' '))
    || schemaType === 'person';
  const hasSocialNav = (navText.match(/\b(github|linkedin|bluesky|twitter|dribbble|behance|read\.cv|instagram|mastodon|cv|resume|about|work|projects|writing)\b/g) || []).length >= 2;
  const hasPortfolioRole = /\b(portfolio|portfolios|visual artist|3d artist|digital artist|ai visual artist|creative director|art director|digital designer|product designer|brand designer|ui designer|ux designer|web designer|motion designer|interaction designer|graphic designer|type designer|design engineer|creative technologist|freelanc(e|er)?|independent designer|illustrator|photographer|filmmaker|architect|selected works?|featured works?|case stud(y|ies)|my work|curriculum vitae|resume)\b/.test(hay)
    || (hasPersonalIntro && /\b(designer|developer|engineer|artist|creator|maker|freelanc|based in)\b/i.test([title, desc, ...headings, textSample].join(' ')))
    || (hasSocialNav && !/\b(pricing|cart|checkout|signup|sign up|enterprise|book a demo|start free)\b/.test(navText));
  const hasStudio = /\b(design studio|creative studio|creative agency|branding agency|digital agency|\bagency\b|\bstudio\b|\bcollective\b|\bconsultancy\b)\b/.test(identityText)
    || (/\b(we are|we build|our clients|our studio|our team)\b/.test(textSample.toLowerCase()) && /\b(studio|agency|branding|design)\b/.test(identityText));
  const hasShowcase = /awwwards|godly|dribbble|behance|siteinspire|lapa\.ninja|land-book|mobbin|seesaw|onepagelove|abduzeedo|sitesee|recent\.design/.test(hostLower + ' ' + title.toLowerCase());
  const hasType = /fonts\.google|fontsinuse|pangrampangram|fontshare|fonting|type foundry/.test(hostLower + ' ' + identityText)
    || (/\b(typeface|typography|foundry)\b/.test(identityText) && !hasPortfolioRole);
  const isDevHostOrProduct = /(^|\.)(github\.com|vercel\.com|stripe\.com|linear\.app|figma\.com|tailwindcss\.com|raycast\.com|supabase\.com|cloudflare\.com)$/.test(hostLower)
    || /\b(developer|docs|documentation|api|sdk|cli|open[- ]source tool|devtool)\b/.test(identityText)
    || /\b(docs|documentation|pricing|changelog|api)\b/.test(navText);
  const hasDevTool = isDevHostOrProduct && !hasPersonalIntro;
  const hasEditorial = /\b(blog|journal|magazine|news|essay|editorial|substack)\b/.test(hostLower + ' ' + identityText);
  const hasCommerce = /\b(shop|store|commerce|pricing|cart|checkout|buy now)\b/.test(hostLower + ' ' + navText + ' ' + identityText);
  const hasWebApp = /(^|\.)(spotify\.com|youtube\.com|notion\.so|mail\.google\.com)$/.test(hostLower);
  const is3d = (lk.values && lk.values.motion === 'WebGL') || (Array.isArray(lk.techTags) && lk.techTags.includes('3d'));

  let category = 'Web Reference';
  if (hasShowcase) category = 'Design Showcase';
  else if (hasType) category = 'Typography & Type';
  else if (hasDevTool) category = 'Product & Dev Tool';
  else if (hasPortfolioRole && !hasStudio) category = 'Portfolio';
  else if (hasStudio) category = 'Design Studio';
  else if (hasEditorial) category = 'Editorial';
  else if (hasCommerce) category = 'Commerce & Product';
  else if (hasWebApp) category = 'Web App';

  if (is3d && (category === 'Web Reference' || category === 'Design Studio' || category === 'Portfolio')) category = '3D & Interactive';

  if (hasPortfolioRole) { tags.add('portfolio'); tags.add('personal'); }
  if (hasStudio) { tags.add('studio'); tags.add('agency'); }
  if (hasShowcase) { tags.add('showcase'); tags.add('inspiration'); tags.add('curated'); }
  if (hasType) { tags.add('typography'); tags.add('font'); tags.add('typeface'); }
  if (hasDevTool) { tags.add('devtools'); tags.add('product'); tags.add('tool'); }
  if (hasEditorial) { tags.add('editorial'); tags.add('blog'); }
  if (hasCommerce) { tags.add('ecommerce'); tags.add('shop'); }
  if (hasWebApp) { tags.add('webapp'); tags.add('app'); }
  if (is3d) { tags.add('3d'); tags.add('webgl'); tags.add('interactive'); }
  else if (lk.values && lk.values.motion === 'Canvas') { tags.add('canvas'); tags.add('interactive'); }
  else if (lk.values && lk.values.motion && lk.values.motion !== 'Still') { tags.add('motion'); tags.add('animated'); }

  if (lk.dark === true) { tags.add('dark'); tags.add('black'); }
  else if (lk.dark === false) { tags.add('light'); tags.add('white'); }

  const styleName = (lk.style && lk.style.name) || (lk.dark === true ? 'Dark Minimal' : lk.dark === false ? 'Light Minimal' : 'Modern Web');
  String(styleName).toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length > 2 || w === '3d').forEach(w => tags.add(w));
  if (lk.style && Array.isArray(lk.style.tags)) {
    lk.style.tags.forEach(tg => String(tg || '').toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length > 2).forEach(w => tags.add(w)));
  }
  if (/\bminimal/.test(styleName.toLowerCase())) tags.add('minimal');
  if (/\beditorial/.test(styleName.toLowerCase())) tags.add('editorial');

  for (const roleWord of ['artist', 'director', 'creative', 'designer', 'minimal', 'saas', 'ai', 'plugins']) {
    if (new RegExp('\\b' + roleWord + '\\b').test(identityText + ' ' + textSample.toLowerCase())) tags.add(roleWord);
  }

  const face = (lk.faces && lk.faces[0] && lk.faces[0].family) || 'sans-serif';
  const acc = (lk.colours || []).find(c => c.role === 'Accent');
  const bg = (lk.colours && lk.colours[0] && lk.colours[0].hex) || (lk.dark ? '#0B0B0B' : '#FFFFFF');
  const aiSummary = (lk.style && lk.style.reason)
    ? lk.style.reason
    : `${category} with a ${styleName.toLowerCase()} visual language on ${bg} surfaces, led by ${face} typography${acc ? ` and ${acc.hex} accents` : ''}.`;

  return { category, styleName, aiSummary, madeBy: madeBy || lk.madeBy || '', tags: [...tags] };
}

module.exports = {
  TYPEFACE_DB,
  WEBSITE_CATEGORIES,
  complementaryHex,
  cleanFamilyName,
  normalizeFamily,
  typefaceProfile,
  resolveTypefaceProfile,
  enrichFaces,
  classifyWebsite
};
