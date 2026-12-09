// Daily Inspiration 3-Layer Curation Pipeline (Ingestion -> Processing/Scoring -> Cached Delivery).
const fs = require('fs');
const path = require('path');

function todayKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function mshotUrl(url) {
  return 'https://s0.wp.com/mshots/v1/' + encodeURIComponent(url) + '?w=800&h=520';
}

function stripTags(s) {
  return String(s || '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
}

async function fetchText(url, ms = 7000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: { 'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36' }
    });
    if (!res.ok) return '';
    return await res.text();
  } catch (_) {
    return '';
  } finally {
    clearTimeout(t);
  }
}

async function fetchOgImage(url) {
  const html = await fetchText(url, 3500);
  if (!html) return '';
  const m = /<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)["'][^>]+content=["']([^"']+)["']/i.exec(html)
    || /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og:image|twitter:image)["']/i.exec(html);
  if (!m || !m[1]) return '';
  return m[1].replace(/&amp;/g, '&').trim();
}

async function fetchMuzli() {
  const html = await fetchText('https://me.muz.li/', 8000);
  if (!html) return [];
  const items = [];
  const re = /<li[^>]+data-muzli-id="([^"]+)"[\s\S]{0,600}?<a[^>]+href="([^"]+)"[\s\S]{0,400}?<img[^>]+src="(https:\/\/files\.muzli\.cloud\/[^"]+)"[^>]*alt="([^"]*)"/gi;
  let m;
  while ((m = re.exec(html)) && items.length < 30) {
    const id = m[1];
    const url = m[2].startsWith('http') ? m[2] : 'https://me.muz.li' + m[2];
    const imageUrl = m[3].replace(/&amp;/g, '&');
    const title = stripTags(m[4] || '').replace(/\s*·\s*website$/i, '').slice(0, 72);
    if (!title || !url || !imageUrl) continue;
    const low = title.toLowerCase();
    const cat = /\b(dashboard|ui|ux|app|mobile|saas|shot|poster|3d|illustration)\b/.test(low) ? 'dribbble'
      : /\b(brand|identity|logo|packaging)\b/.test(low) ? 'brand'
      : /\b(motion|animation|interaction|move|scroll|3d|webgl)\b/.test(low) ? 'components'
      : 'sites';
    items.push({
      id: 'mz_' + id.slice(0, 10),
      cat,
      title,
      src: 'muzli',
      by: 'Muzli · Pick',
      url,
      host: 'me.muz.li',
      imageUrl,
      h: 185
    });
  }
  return items;
}

async function fetchBestDesignsOnX() {
  const txt = await fetchText('https://bestdesignsonx.com/api/og-images?limit=12');
  if (!txt) return [];
  try {
    const json = JSON.parse(txt);
    return (json.items || []).slice(0, 12).map((it, idx) => ({
      id: 'bdx_' + (it.id || idx),
      cat: 'sites',
      title: String(it.title || 'Featured Site').slice(0, 60),
      src: 'bestdesigns',
      by: 'Best Designs on X · Fresh',
      url: it.siteUrl || 'https://bestdesignsonx.com/',
      host: (() => { try { return new URL(it.siteUrl).hostname.replace(/^www\./, ''); } catch (_) { return 'bestdesignsonx.com'; } })(),
      imageUrl: it.image || '',
      h: 185
    }));
  } catch (_) {
    return [];
  }
}

async function fetchOnePageLove() {
  const xml = await fetchText('https://onepagelove.com/feed');
  if (!xml) return [];
  const items = [];
  const re = /<item>([\s\S]*?)<\/item>/gi;
  let m;
  while ((m = re.exec(xml)) && items.length < 8) {
    const block = m[1];
    const rawTitle = stripTags((/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i.exec(block) || [])[1] || '');
    const title = rawTitle.replace(/^Website Inspiration:\s*/i, '').trim();
    const link = stripTags((/<link>([\s\S]*?)<\/link>/i.exec(block) || [])[1] || '');
    const imgMatch = /<img[^>]+src=["']([^"']+)["']/i.exec(block);
    if (!title || !link) continue;
    items.push({
      id: 'opl_' + items.length,
      cat: 'sites',
      title: title.slice(0, 60),
      src: 'onepagelove',
      by: 'One Page Love · Fresh',
      url: link,
      host: 'onepagelove.com',
      imageUrl: imgMatch ? imgMatch[1] : '',
      h: 185
    });
  }
  return items;
}

async function fetchHttpster() {
  const html = await fetchText('https://httpster.net/');
  if (!html) return [];
  const items = [];
  const seen = new Set();
  const re = /<a[^>]+href="(\/website\/[^"]+)"[^>]*>([\s\S]{0,400}?)<\/a>/gi;
  let m;
  while ((m = re.exec(html)) && items.length < 6) {
    const slug = m[1];
    if (seen.has(slug)) continue;
    seen.add(slug);
    const title = stripTags(m[2]) || slug.replace(/^\/website\//, '').replace(/[-/]+/g, ' ').trim();
    if (!title || title.length < 2) continue;
    const url = 'https://httpster.net' + slug;
    items.push({
      id: 'htp_' + items.length,
      cat: 'sites',
      title: title.slice(0, 60),
      src: 'httpster',
      by: 'Httpster · Fresh',
      url,
      host: 'httpster.net',
      imageUrl: '',
      h: 185
    });
  }
  return items;
}

async function fetchAbduzeedo() {
  const xml = await fetchText('https://abduzeedo.com/rss.xml');
  if (!xml) return [];
  const items = [];
  const re = /<item>([\s\S]*?)<\/item>/gi;
  let m;
  while ((m = re.exec(xml)) && items.length < 12) {
    const block = m[1];
    const title = stripTags((/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i.exec(block) || [])[1] || '');
    const link = stripTags((/<link>([\s\S]*?)<\/link>/i.exec(block) || [])[1] || '');
    const imgMatch = /<(?:img|media:content|enclosure)[^>]+(?:src|url)=["']([^"']+)["']/i.exec(block);
    if (!title || !link) continue;
    items.push({
      id: 'abz_' + items.length,
      cat: 'brand',
      title: title.slice(0, 72),
      src: 'abduzeedo',
      by: 'Abduzeedo · Fresh',
      url: link,
      host: 'abduzeedo.com',
      imageUrl: imgMatch ? imgMatch[1] : '',
      h: 190
    });
  }
  return items;
}

async function fetchCodrops() {
  const xml = await fetchText('https://tympanus.net/codrops/feed/');
  if (!xml) return [];
  const items = [];
  const re = /<item>([\s\S]*?)<\/item>/gi;
  let m;
  while ((m = re.exec(xml)) && items.length < 12) {
    const block = m[1];
    const title = stripTags((/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i.exec(block) || [])[1] || '');
    const link = stripTags((/<link>([\s\S]*?)<\/link>/i.exec(block) || [])[1] || '');
    const imgMatch = /<(?:img|media:content|enclosure)[^>]+(?:src|url)=["']([^"']+)["']/i.exec(block);
    const cats = [...block.matchAll(/<category>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/category>/gi)]
      .map(x => stripTags(x[1])).filter(c => c && c.toLowerCase() !== 'articles').slice(0, 3);
    if (!title || !link) continue;
    const isArticle = /<category>(?:<!\[CDATA\[)?Articles(?:\]\]>)?<\/category>/i.test(block) && !imgMatch;
    items.push({
      id: 'cd_' + items.length,
      cat: isArticle ? 'articles' : 'components',
      title: title.slice(0, 72),
      src: 'codrops',
      by: 'Codrops' + (cats.length ? ' · ' + cats.join(', ') : ''),
      url: link,
      host: 'tympanus.net',
      imageUrl: imgMatch ? imgMatch[1] : '',
      h: 185
    });
  }
  return items;
}

async function fetchSidebar() {
  const xml = await fetchText('https://sidebar.io/feed.xml');
  if (!xml) return [];
  const items = [];
  const re = /<item>([\s\S]*?)<\/item>/gi;
  let m;
  while ((m = re.exec(xml)) && items.length < 8) {
    const block = m[1];
    const title = stripTags((/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i.exec(block) || [])[1] || '');
    const link = stripTags((/<link>([\s\S]*?)<\/link>/i.exec(block) || [])[1] || '');
    if (!title || !link) continue;
    let host = 'sidebar.io';
    try { host = new URL(link).hostname.replace(/^www\./, ''); } catch (_) {}
    items.push({
      id: 'sb_' + items.length,
      cat: 'articles',
      title: title.slice(0, 80),
      src: 'sidebar',
      by: 'Sidebar · ' + host,
      url: link,
      host,
      imageUrl: '',
      h: 175
    });
  }
  return items;
}

async function fetchBrandNew() {
  const xml = await fetchText('https://www.underconsideration.com/brandnew/feed');
  if (!xml) return [];
  const items = [];
  const re = /<item>([\s\S]*?)<\/item>/gi;
  let m;
  while ((m = re.exec(xml)) && items.length < 12) {
    const block = m[1];
    const title = stripTags((/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i.exec(block) || [])[1] || '');
    const link = stripTags((/<link>([\s\S]*?)<\/link>/i.exec(block) || [])[1] || '');
    const imgMatch = /<img[^>]+src=["']([^"']+)["']/i.exec(block);
    if (!title || !link) continue;
    items.push({
      id: 'bn_' + items.length,
      cat: 'brand',
      title: title.slice(0, 80),
      src: 'brandnew',
      by: 'Brand New · Fresh',
      url: link,
      host: 'underconsideration.com',
      imageUrl: imgMatch ? imgMatch[1] : '',
      h: 190
    });
  }
  return items;
}

async function fetchAwwwards() {
  const html = await fetchText('https://www.awwwards.com/websites/sites_of_the_day/');
  if (!html) return [];
  const items = [];
  const seen = new Set();
  const re = /href="(\/sites\/[a-z0-9-]+)"[^>]*>([\s\S]{1,140}?)<\/a>/gi;
  let m;
  while ((m = re.exec(html)) && items.length < 8) {
    const slug = m[1];
    if (seen.has(slug)) continue;
    const title = stripTags(m[2]);
    if (!title || title.length < 2 || /view|visit|vote/i.test(title)) continue;
    seen.add(slug);
    const url = 'https://www.awwwards.com' + slug;
    items.push({
      id: 'aw_' + items.length,
      cat: 'sites',
      title: title.slice(0, 60),
      src: 'awwwards',
      by: 'Awwwards SOTD · Fresh',
      url,
      host: 'awwwards.com',
      imageUrl: '',
      h: 185
    });
  }
  return items;
}

async function fetchFontshare() {
  const txt = await fetchText('https://api.fontshare.com/v2/fonts?offset=0&limit=12');
  if (!txt) return [];
  try {
    const json = JSON.parse(txt);
    const list = (json.fonts || []).slice(0, 10);
    return list.map((f, idx) => ({
      id: 'fs_' + (f.slug || idx),
      cat: 'type',
      title: f.name,
      slug: f.slug,
      src: 'fontshare',
      by: 'Fontshare · ' + ((f.designers && f.designers[0] && f.designers[0].name) || f.category || 'ITF'),
      url: 'https://www.fontshare.com/fonts/' + f.slug,
      host: 'fontshare.com',
      h: 185,
      th: {
        kind: 'font',
        bg: idx % 2 === 0 ? '#181A1F' : '#EAE6DF',
        fg: idx % 2 === 0 ? '#F2F2F2' : '#141414',
        ff: `'${f.name}', sans-serif`,
        fw: 600,
        fs: 40,
        word: f.name,
        tl: f.category || 'Typeface',
        tr: 'Fontshare',
        bl: 'Free (ITF)',
        br: `${(f.styles && f.styles.length) || 1} styles`
      }
    }));
  } catch (_) {
    return [];
  }
}

async function fetchGoogleFonts() {
  const txt = await fetchText('https://fonts.google.com/metadata/fonts');
  if (!txt) return [];
  try {
    const clean = txt.replace(/^\)\]\}'\n?/, '');
    const json = JSON.parse(clean);
    const sorted = (json.familyMetadataList || [])
      .slice()
      .sort((a, b) => String(b.dateAdded || '').localeCompare(String(a.dateAdded || '')));
    const seenBase = new Set();
    const list = [];
    for (const f of sorted) {
      const base = String(f.family || '').replace(/\s+\d+$/, '').toLowerCase();
      if (seenBase.has(base)) continue;
      seenBase.add(base);
      list.push(f);
      if (list.length >= 8) break;
    }
    return list.map((f, idx) => ({
      id: 'gf_' + idx,
      cat: 'type',
      title: f.family,
      src: 'googlefonts',
      by: 'Google Fonts · ' + (f.dateAdded || 'Recent'),
      url: 'https://fonts.google.com/specimen/' + encodeURIComponent(f.family).replace(/%20/g, '+'),
      host: 'fonts.google.com',
      h: 185,
      th: {
        kind: 'font',
        bg: idx % 2 === 0 ? '#141414' : '#ECE8DF',
        fg: idx % 2 === 0 ? '#F2F2F2' : '#141414',
        ff: `'${f.family}', sans-serif`,
        fw: 600,
        fs: 46,
        word: f.family,
        tl: f.category || 'Typeface',
        tr: 'Live',
        bl: f.dateAdded || '',
        br: `${Object.keys(f.fonts || {}).length || 1} styles`
      }
    }));
  } catch (_) {
    return [];
  }
}

function normalizeUrlKey(raw) {
  try {
    const u = new URL(raw);
    ['utm_source', 'utm_medium', 'utm_campaign', 'ref'].forEach(p => u.searchParams.delete(p));
    return (u.hostname.replace(/^www\./, '') + u.pathname.replace(/\/+$/, '') + u.search).toLowerCase();
  } catch (_) {
    return String(raw || '').toLowerCase().trim();
  }
}

function autoCategorize(item) {
  if (item.cat && ['type', 'pal', 'articles', 'dribbble'].includes(item.cat)) return item.cat;
  const hay = `${item.title || ''} ${item.by || ''} ${item.url || ''}`.toLowerCase();
  if (/\b(interaction|micro-interaction|animation|motion|scroll|shader|webgl|3d|component|slider|carousel|transition|cursor)\b/.test(hay)) return 'components';
  if (/\b(brand|identity|logo|packaging|rebrand|wordmark|visual system)\b/.test(hay)) return 'brand';
  if (/\b(typeface|font|typography|serif|grotesk|foundry)\b/.test(hay) && item.src !== 'onepagelove') return 'type';
  return item.cat || 'sites';
}

function scoreItem(item) {
  let s = 0;
  if (item.imageUrl && !item.imageUrl.includes('s0.wp.com/mshots')) s += 4;
  else if (item.imageUrl || (item.th && item.th.kind)) s += 2;
  if (['muzli', 'fontshare', 'bestdesigns', 'onepagelove', 'codrops', 'googlefonts', 'abduzeedo', 'sidebar'].includes(item.src)) s += 2;
  if (item.title && item.title.length >= 6 && item.title.length <= 64) s += 1;
  return s;
}

function curateItems(rawItems) {
  const seenUrls = new Set();
  const seenTitles = new Set();
  const buckets = { type: [], sites: [], components: [], articles: [], brand: [], dribbble: [], pal: [] };

  for (const raw of rawItems || []) {
    if (!raw || !raw.url || !raw.title) continue;
    const title = String(raw.title).trim();
    if (title.length < 3 || /^(404|error|not found|view|visit|vote)$/i.test(title)) continue;
    const uKey = normalizeUrlKey(raw.url);
    const tKey = title.toLowerCase().replace(/[^a-z0-9]+/g, '');
    if (seenUrls.has(uKey) || (tKey && seenTitles.has(tKey))) continue;
    seenUrls.add(uKey);
    if (tKey) seenTitles.add(tKey);

    const cat = autoCategorize(raw);
    const item = Object.assign({}, raw, { cat, score: scoreItem(raw) });
    if (!buckets[cat]) buckets[cat] = [];
    buckets[cat].push(item);
  }

  // Sort each category by quality score, then interleave by source so no single site dominates.
  const out = [];
  for (const cat of Object.keys(buckets)) {
    const sorted = buckets[cat].sort((a, b) => b.score - a.score);
    const bySrc = new Map();
    for (const it of sorted) {
      if (!bySrc.has(it.src)) bySrc.set(it.src, []);
      bySrc.get(it.src).push(it);
    }
    const queues = [...bySrc.values()];
    let added = true;
    while (added) {
      added = false;
      for (const q of queues) {
        if (q.length) { out.push(q.shift()); added = true; }
      }
    }
  }
  return out;
}

async function fetchCuratedDaily() {
  const [mz, fsFonts, gf, bdx, opl, htp, aw, cd, sb, abz, bn] = await Promise.all([
    fetchMuzli().catch(() => []),
    fetchFontshare().catch(() => []),
    fetchGoogleFonts().catch(() => []),
    fetchBestDesignsOnX().catch(() => []),
    fetchOnePageLove().catch(() => []),
    fetchHttpster().catch(() => []),
    fetchAwwwards().catch(() => []),
    fetchCodrops().catch(() => []),
    fetchSidebar().catch(() => []),
    fetchAbduzeedo().catch(() => []),
    fetchBrandNew().catch(() => [])
  ]);
  const curated = curateItems([...mz, ...fsFonts, ...bdx, ...sb, ...gf, ...opl, ...htp, ...aw, ...cd, ...abz, ...bn]);
  await Promise.all(curated.map(async (it) => {
    if (!it.imageUrl && it.cat !== 'type' && it.url) {
      it.imageUrl = await fetchOgImage(it.url).catch(() => '');
    }
  }));
  return curated;
}

class DailyService {
  constructor(onUpdated, cacheFile) {
    this.file = cacheFile || path.join(require('./store').dir(), 'daily-cache.json');
    this.onUpdated = onUpdated;
    this.timer = null;
    this.cache = this.load();
  }

  load() {
    try {
      if (fs.existsSync(this.file)) {
        return JSON.parse(fs.readFileSync(this.file, 'utf8'));
      }
    } catch (_) {}
    return { dateKey: '', fetchedAt: 0, stamp: '', items: [] };
  }

  save() {
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      const tmp = this.file + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(this.cache, null, 2));
      fs.renameSync(tmp, this.file);
    } catch (_) {}
  }

  getSnapshot() {
    return this.cache;
  }

  async refresh(force = false) {
    const key = todayKey();
    if (!force && this.cache.dateKey === key && Array.isArray(this.cache.items) && this.cache.items.length) {
      return this.cache;
    }
    const items = await fetchCuratedDaily();
    if (items.length) {
      const now = new Date();
      this.cache = {
        dateKey: key,
        fetchedAt: now.getTime(),
        stamp: 'Refreshed ' + now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
        items
      };
      this.save();
      if (this.onUpdated) this.onUpdated();
    }
    return this.cache;
  }

  startSchedule() {
    clearTimeout(this.timer);
    // Catch up immediately on startup if cache is from a previous day.
    if (this.cache.dateKey !== todayKey()) {
      this.refresh(false).catch(() => {});
    }
    const scheduleNext = () => {
      const now = new Date();
      const next = new Date(now);
      next.setHours(6, 0, 0, 0);
      if (next <= now) next.setDate(next.getDate() + 1);
      const delay = Math.max(60000, next.getTime() - now.getTime());
      this.timer = setTimeout(async () => {
        await this.refresh(true).catch(() => {});
        scheduleNext();
      }, Math.min(delay, 2147483647));
    };
    scheduleNext();
  }

  stop() {
    clearTimeout(this.timer);
    this.timer = null;
  }
}

module.exports = { DailyService, todayKey, mshotUrl, curateItems, fetchCuratedDaily, fetchMuzli };
