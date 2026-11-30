const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { normalizeFamily, typefaceProfile } = require('../src/main/typefaces');
const { todayKey } = require('../src/main/daily');

test('normalizeFamily strips weight and style suffixes and resolves commercial foundries', () => {
  assert.equal(normalizeFamily('NB Architect Light'), 'NB Architect');
  assert.equal(normalizeFamily('PP Neue Montreal SemiBold Italic'), 'PP Neue Montreal');

  const nb = typefaceProfile({ family: 'NB Architect Light', stack: '"NB Architect Light", sans-serif' });
  assert.equal(nb.baseFamily, 'NB Architect');
  assert.ok(nb.url.includes('neubauladen.com'));
  assert.ok(Array.isArray(nb.freeAlternatives) && nb.freeAlternatives.length >= 2);
});

test('todayKey returns YYYY-MM-DD for local date', () => {
  const k = todayKey(new Date(2026, 10, 27, 6, 0, 0));
  assert.equal(k, '2026-11-27');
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
    // Clean up pending trash timer
    if (lib.trash && lib.trash.get(rec.id)) clearTimeout(lib.trash.get(rec.id).timer);
  } finally {
    if (origCache) require.cache[electronPath] = origCache;
    else delete require.cache[electronPath];
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
