// Daily Inspiration live fetcher & 6:00 AM local scheduler.
const fs = require('fs');
const path = require('path');
const { dir } = require('./store');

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
      imageUrl: it.image || mshotUrl(it.siteUrl),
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
      imageUrl: imgMatch ? imgMatch[1] : mshotUrl(link),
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
      imageUrl: mshotUrl(url),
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
  while ((m = re.exec(xml)) && items.length < 6) {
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
      imageUrl: imgMatch ? imgMatch[1] : mshotUrl(link),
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
  while ((m = re.exec(xml)) && items.length < 6) {
    const block = m[1];
    const title = stripTags((/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i.exec(block) || [])[1] || '');
    const link = stripTags((/<link>([\s\S]*?)<\/link>/i.exec(block) || [])[1] || '');
    const imgMatch = /<(?:img|media:content|enclosure)[^>]+(?:src|url)=["']([^"']+)["']/i.exec(block);
    if (!title || !link) continue;
    items.push({
      id: 'cd_' + items.length,
      cat: 'components',
      title: title.slice(0, 72),
      src: 'codrops',
      by: 'Codrops · Interactions',
      url: link,
      host: 'tympanus.net',
      imageUrl: imgMatch ? imgMatch[1] : mshotUrl(link),
      h: 185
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
  while ((m = re.exec(xml)) && items.length < 6) {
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
      imageUrl: imgMatch ? imgMatch[1] : mshotUrl(link),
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
      imageUrl: mshotUrl(url),
      h: 185
    });
  }
  return items;
}

async function fetchGoogleFonts() {
  const txt = await fetchText('https://fonts.google.com/metadata/fonts');
  if (!txt) return [];
  try {
    const clean = txt.replace(/^\)\]\}'\n?/, '');
    const json = JSON.parse(clean);
    const list = (json.familyMetadataList || [])
      .slice()
      .sort((a, b) => String(b.dateAdded || '').localeCompare(String(a.dateAdded || '')))
      .slice(0, 8);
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

class DailyService {
  constructor(onUpdated) {
    this.file = path.join(dir(), 'daily-cache.json');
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
      fs.writeFileSync(this.file, JSON.stringify(this.cache, null, 2));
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
    const [gf, bdx, opl, htp, aw, cd, abz, bn] = await Promise.all([
      fetchGoogleFonts().catch(() => []),
      fetchBestDesignsOnX().catch(() => []),
      fetchOnePageLove().catch(() => []),
      fetchHttpster().catch(() => []),
      fetchAwwwards().catch(() => []),
      fetchCodrops().catch(() => []),
      fetchAbduzeedo().catch(() => []),
      fetchBrandNew().catch(() => [])
    ]);
    // Interleave website sources so Websites shows diverse inspiration, not a single site.
    const sites = [];
    const maxS = Math.max(bdx.length, opl.length, htp.length, aw.length);
    for (let i = 0; i < maxS; i++) {
      if (bdx[i]) sites.push(bdx[i]);
      if (opl[i]) sites.push(opl[i]);
      if (htp[i]) sites.push(htp[i]);
      if (aw[i]) sites.push(aw[i]);
    }
    const seen = new Set();
    const items = [...gf, ...sites, ...cd, ...abz, ...bn].filter(it => {
      if (!it || !it.url || seen.has(it.url)) return false;
      seen.add(it.url);
      return true;
    });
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

module.exports = { DailyService, todayKey, mshotUrl };
