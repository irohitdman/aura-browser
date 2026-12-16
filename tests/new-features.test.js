const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { cleanFamilyName, normalizeFamily, typefaceProfile, classifyWebsite } = require('../src/main/typefaces');
const { classifyAssetWithAi } = require('../src/main/ai');
const { todayKey, curateItems } = require('../src/main/daily');

test('normalizeFamily strips weight and style suffixes and resolves commercial foundries', () => {
  assert.equal(normalizeFamily('NB Architect Light'), 'NB Architect');
  assert.equal(normalizeFamily('PP Neue Montreal SemiBold Italic'), 'PP Neue Montreal');
  assert.equal(cleanFamilyName('__Inter_e66fe9'), 'Inter');
  assert.equal(normalizeFamily('BentonSansRE'), 'Benton Sans');
  assert.equal(normalizeFamily('RelayCond'), 'Relay');

  const nb = typefaceProfile({ family: 'NB Architect Light', stack: '"NB Architect Light", sans-serif' });
  assert.equal(nb.baseFamily, 'NB Architect');
  assert.ok(nb.url.includes('neubauladen.com'));
  assert.ok(Array.isArray(nb.freeAlternatives) && nb.freeAlternatives.length >= 2);

  const sup = typefaceProfile({ family: 'supply', stack: '"supply", sans-serif' });
  assert.equal(sup.sourceLabel, 'Pangram Pangram');
  assert.ok(!/serif/i.test(sup.classification));

  const firjar = typefaceProfile({ family: 'Firjar', stack: '"Firjar", sans-serif' });
  assert.ok(/Sans-serif/.test(firjar.classification));
  assert.equal(firjar.sourceLabel, 'Find font');
  assert.ok(!/fontsinuse\.com\/search/.test(firjar.url));

  const benton = typefaceProfile({ family: 'BentonSansRE', stack: '"BentonSansRE", sans-serif' });
  assert.equal(benton.sourceLabel, 'Adobe Fonts');
  assert.ok(/Sans-serif/.test(benton.classification));
});

test('todayKey returns YYYY-MM-DD for local date', () => {
  const k = todayKey(new Date(2026, 10, 27, 6, 0, 0));
  assert.equal(k, '2026-11-27');
});

test('curateItems deduplicates, filters noise, auto-categorizes, and interleaves sources', () => {
  const out = curateItems([
    { id: '1', cat: 'sites', title: '404', url: 'https://bad.com', src: 'awwwards' },
    { id: '2', cat: 'sites', title: 'Linear', url: 'https://linear.app/?utm_source=x', src: 'godly', imageUrl: 'https://cdn.example.com/1.webp' },
    { id: '3', cat: 'sites', title: 'Linear', url: 'https://linear.app/', src: 'onepagelove', imageUrl: 'https://cdn.example.com/2.webp' },
    { id: '4', cat: 'sites', title: 'Scroll Animation Micro-interaction', url: 'https://codrops.com/a', src: 'codrops', imageUrl: 'https://cdn.example.com/3.webp' },
    { id: '5', cat: 'sites', title: 'Raycast', url: 'https://raycast.com', src: 'onepagelove', imageUrl: 'https://cdn.example.com/4.webp' }
  ]);
  assert.equal(out.length, 3);
  assert.ok(!out.some(x => x.title === '404'));
  const comp = out.find(x => x.url === 'https://codrops.com/a');
  assert.equal(comp.cat, 'components');
});

test('Library.remove stashes deleted item and Library.restore brings it back', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aura-lib-test-'));
  const electronPath = require.resolve('electron');
  const origCache = require.cache[electronPath];
  require.cache[electronPath] = {
    id: electronPath,
    filename: electronPath,
    loaded: true,
    exports: {
      app: { getPath: () => tmpDir },
      nativeImage: { createFromDataURL: () => ({ isEmpty: () => true }) }
    }
  };
  try {
    const storePath = require.resolve('../src/main/store');
    const libPath = require.resolve('../src/main/library');
    delete require.cache[storePath];
    delete require.cache[libPath];
    const { Library } = require('../src/main/library');
    const lib = new Library();
    const rec = lib.add({ kind: 'website', title: 'Test Site', url: 'https://example.com', host: 'example.com', space: 'sp_1' });
    assert.ok(lib.get(rec.id));
    assert.ok(lib.remove(rec.id));
    assert.ok(!lib.get(rec.id));
    const restored = lib.restore(rec.id);
    assert.ok(restored);
    assert.equal(restored.id, rec.id);
    assert.ok(lib.get(rec.id));
    // Auto-tags (3d, interactive) + custom userTags + note update
    const web3d = lib.add({
      kind: 'website',
      title: 'Sculptural Shader Lab',
      url: 'https://sculpt.example',
      host: 'sculpt.example',
      look: { values: { motion: 'WebGL' }, techTags: ['3d', 'webgl', 'interactive'] }
    });
    assert.ok(web3d.tags.includes('3d'));
    assert.ok(web3d.tags.includes('interactive'));
    assert.equal(lib.search('3d', 'website').length, 1);
    assert.equal(lib.search('3d interactive', 'website')[0].id, web3d.id);
    lib.update(web3d.id, { note: 'Great shader lighting' });
    lib.update(web3d.id, { userTags: ['portfolio', 'hero'] });
    const updated = lib.get(web3d.id);
    assert.equal(updated.note, 'Great shader lighting');
    assert.deepEqual(updated.userTags, ['portfolio', 'hero']);
    assert.equal(lib.search('portfolio', 'website')[0].id, web3d.id);

    // Cross-kind many-to-many collections
    const face = lib.add({ kind: 'type', title: 'Supply', host: 'solea-dj.com', type: { family: 'Supply', stack: '"Supply", sans-serif' } });
    const colA = lib.createCollection('Portfolio 2026', 'website');
    const colB = lib.createCollection('Serif & Display');
    assert.equal(lib.createCollection('portfolio 2026').id, colA.id);
    lib.toggleCollection([web3d.id, face.id], colA.id, true);
    lib.toggleCollection(face.id, colB.id, true);
    assert.equal(lib.search('', 'all', '', colA.id).length, 2);
    assert.equal(lib.search('', 'type', '', colA.id).length, 1);
    assert.equal(lib.counts(colA.id).website, 1);
    assert.equal(lib.counts(colA.id).type, 1);
    assert.equal(lib.search('Portfolio 2026', 'all').length, 2);
    lib.renameCollection(colA.id, 'Studio Pitch');
    assert.equal(lib.collections().find(c => c.id === colA.id).name, 'Studio Pitch');
    assert.equal(lib.search('Studio Pitch', 'all').length, 2);
    lib.toggleCollection(face.id, colA.id, false);
    assert.equal(lib.search('', 'all', '', colA.id).length, 1);
    assert.ok(lib.deleteCollection(colB.id));
    assert.ok(!lib.get(face.id).collectionIds.includes(colB.id));

    // Multi-tag portfolio classification + strict AND search + color/synonym matching
    const darkPort = lib.add({
      kind: 'website',
      title: 'YZA Voku: AI Visual Artist and Creative Director',
      url: 'https://yzavoku.com',
      host: 'yzavoku.com',
      look: { dark: true, values: { motion: 'WebGL' }, techTags: ['3d', 'webgl', 'interactive'], colours: [{ hex: '#08080A', role: 'Background' }] }
    });
    const lightPort = lib.add({
      kind: 'website',
      title: 'Jane Doe — Product Designer',
      url: 'https://janedoe.design',
      host: 'janedoe.design',
      look: { dark: false, values: { motion: 'Still' }, signals: { navLabels: ['Work', 'About', 'Contact'], headings: ['Selected Works'], textSample: 'Independent digital designer' }, colours: [{ hex: '#FFFFFF', role: 'Background' }] }
    });
    const nonPortDark = lib.add({
      kind: 'image',
      title: 'Image — youtube.com',
      url: 'https://youtube.com',
      host: 'youtube.com',
      look: { dark: true, colours: [{ hex: '#101010', role: 'Background' }] }
    });
    assert.equal(darkPort.website.category, '3D & Interactive');
    assert.ok(darkPort.tags.includes('portfolio'));
    assert.ok(lightPort.tags.includes('portfolio'));
    const portIds = lib.search('portfolio', 'all').map(x => x.id);
    assert.ok(portIds.includes(darkPort.id) && portIds.includes(lightPort.id) && !portIds.includes(nonPortDark.id));
    assert.deepEqual(lib.search('dark portfolio', 'all').map(x => x.id), [darkPort.id]);
    assert.deepEqual(lib.search('white portfolio', 'all').map(x => x.id), [lightPort.id]);
    assert.equal(lib.search('3d interaction', 'all').some(x => x.id === darkPort.id), true);
    assert.ok(!lib.search('dark portfolio', 'all').some(x => x.id === nonPortDark.id));

    const pavel = lib.add({
      kind: 'website',
      title: 'Pavel Laptev — Digital Designer',
      url: 'https://pavellaptev.me',
      host: 'pavellaptev.me',
      website: { category: 'Design Studio', styleName: 'Editorial Minimalism' }, // stale non-AI website tag gets refreshed
      look: {
        dark: false,
        values: { motion: 'Still' },
        signals: {
          navLabels: ['GitHub', 'Figma', 'Bluesky', 'LinkedIn'],
          headings: ['Figma plugins'],
          textSample: "I'm Pavel, a digital designer based in Berlin. I love design, open source, and contributing to the community."
        },
        colours: [{ hex: '#F5F5F5', role: 'Background' }]
      }
    });
    assert.equal(pavel.website.category, 'Portfolio');
    assert.ok(pavel.tags.includes('portfolio'));
    assert.ok(!lib.search('studio', 'all').some(x => x.id === pavel.id));
    assert.ok(lib.search('portfolio', 'all').some(x => x.id === pavel.id));

    // Per-asset enrichment across area, image, illustration, colour, and type
    const areaSave = lib.add({
      kind: 'area',
      title: 'Pricing — acme.io',
      url: 'https://acme.io/pricing',
      host: 'acme.io',
      areaMeta: { uiPattern: 'Pricing', regions: ['pricing', 'grid layout'], textSample: 'Pro plan $19/mo', aspect: 'landscape' }
    });
    assert.ok(areaSave.autoTags.includes('pricing'));
    assert.ok(lib.search('pricing landscape', 'area').some(x => x.id === areaSave.id));

    const imgSave = lib.add({
      kind: 'image',
      title: 'Editorial portrait',
      url: 'https://example.com',
      host: 'example.com',
      image: { alt: '', caption: 'Autumn coat lookbook', aspect: 'portrait', format: 'photo', width: 800, height: 1200 }
    });
    assert.ok(imgSave.autoTags.includes('portrait') && imgSave.autoTags.includes('photo'));
    assert.ok(lib.search('lookbook portrait', 'image').some(x => x.id === imgSave.id));

    const colourSave = lib.add({
      kind: 'colour',
      colour: '#FF5A36',
      cssVar: '--brand-accent',
      title: '#FF5A36 (--brand-accent)',
      url: 'https://example.com',
      host: 'example.com'
    });
    assert.ok(colourSave.colourMeta && colourSave.colourMeta.bestInk === '#111111');
    assert.ok(colourSave.autoTags.includes('orange') || colourSave.autoTags.includes('red'));
    assert.ok(lib.search('brand accent vivid', 'colour').some(x => x.id === colourSave.id));

    const boldType = lib.add({
      kind: 'type',
      title: 'Inter',
      url: 'https://rsms.me/inter',
      host: 'rsms.me',
      type: { family: 'Inter', weight: '700', size: '48px', style: 'normal' }
    });
    assert.ok(boldType.autoTags.includes('display') && boldType.autoTags.includes('bold') && boldType.autoTags.includes('free font'));

    // Clean up pending trash timer
    if (lib.trash && lib.trash.get(rec.id)) clearTimeout(lib.trash.get(rec.id).timer);
  } finally {
    if (origCache) require.cache[electronPath] = origCache;
    else delete require.cache[electronPath];
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('classifyAssetWithAi parses multimodal website & image JSON classifications cleanly', async () => {
  let sentBody = null;
  const res = await classifyAssetWithAi({
    aiConfig: { provider: 'gemini', model: 'gemini-3-flash-preview', apiKey: 'test-key' },
    save: {
      kind: 'website',
      title: 'Pavel Laptev — Digital Designer',
      url: 'https://pavellaptev.me',
      host: 'pavellaptev.me',
      look: { signals: { navLabels: ['GitHub', 'Figma'], textSample: "I'm Pavel, a digital designer" } }
    },
    imageDataUrl: 'data:image/jpeg;base64,/9j/4AAQ',
    fetchImpl: async (_url, opts) => {
      sentBody = JSON.parse(opts.body);
      return {
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{
            content: {
              parts: [{
                text: '```json\n{"category":"Portfolio","styleName":"Light Minimal","madeBy":"Pavel Laptev","tags":["portfolio","digital designer","Figma Plugins","Minimal"],"summary":"Independent Berlin digital designer portfolio showcasing Figma plugins."}\n```'
              }]
            }
          }]
        })
      };
    }
  });
  assert.ok(sentBody.contents[0].parts.some(p => p.inlineData && p.inlineData.mimeType === 'image/jpeg'));
  assert.equal(res.category, 'Portfolio');
  assert.equal(res.madeBy, 'Pavel Laptev');
  assert.deepEqual(res.tags, ['portfolio', 'digital designer', 'figma plugins', 'minimal']);
});
