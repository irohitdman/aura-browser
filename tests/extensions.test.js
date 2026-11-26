const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const {
  parseExtensionId,
  stripCrxHeader,
  extractZipToDir,
  installExtension
} = require('../src/main/extensions');

const SAMPLE_ID = 'cjpalhdlnbpafiamejdnhcphjbkeiagm';

test('parseExtensionId extracts ID from Web Store URLs and raw IDs', () => {
  assert.equal(parseExtensionId(SAMPLE_ID), SAMPLE_ID);
  assert.equal(parseExtensionId(SAMPLE_ID.toUpperCase()), SAMPLE_ID);
  assert.equal(
    parseExtensionId(`https://chromewebstore.google.com/detail/ublock-origin/${SAMPLE_ID}`),
    SAMPLE_ID
  );
  assert.equal(
    parseExtensionId(`https://chromewebstore.google.com/detail/${SAMPLE_ID}?hl=en`),
    SAMPLE_ID
  );
  assert.equal(
    parseExtensionId(`https://chrome.google.com/webstore/detail/ublock-origin/${SAMPLE_ID}/related`),
    SAMPLE_ID
  );
  assert.equal(parseExtensionId('not-an-extension'), null);
  assert.equal(parseExtensionId(''), null);
});

test('stripCrxHeader handles raw ZIP, CRX3, CRX2, and rejects invalid buffers', () => {
  const fakeZip = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]);
  assert.deepEqual(stripCrxHeader(fakeZip), fakeZip);

  // CRX3: "Cr24" + version(3) + headerSize(6) + 6 bytes header + fakeZip
  const crx3 = Buffer.alloc(12 + 6 + fakeZip.length);
  crx3.write('Cr24', 0, 'ascii');
  crx3.writeUInt32LE(3, 4);
  crx3.writeUInt32LE(6, 8);
  crx3.fill(0xaa, 12, 18);
  fakeZip.copy(crx3, 18);
  assert.deepEqual(stripCrxHeader(crx3), fakeZip);

  // CRX2: "Cr24" + version(2) + pubKeyLen(4) + sigLen(5) + 9 bytes + fakeZip
  const crx2 = Buffer.alloc(16 + 9 + fakeZip.length);
  crx2.write('Cr24', 0, 'ascii');
  crx2.writeUInt32LE(2, 4);
  crx2.writeUInt32LE(4, 8);
  crx2.writeUInt32LE(5, 12);
  fakeZip.copy(crx2, 25);
  assert.deepEqual(stripCrxHeader(crx2), fakeZip);

  assert.throws(() => stripCrxHeader(Buffer.from('hello world!!')), /Not a valid CRX or ZIP/);
});

test('extractZipToDir and installExtension unpack CRX3 and nested ZIP archives', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'aura-ext-test-'));
  try {
    const srcDir = path.join(tmp, 'src', 'my-ext');
    fs.mkdirSync(srcDir, { recursive: true });
    fs.writeFileSync(
      path.join(srcDir, 'manifest.json'),
      JSON.stringify({ manifest_version: 3, name: 'Test Ext', version: '1.2.3' })
    );

    const zipPath = path.join(tmp, 'nested.zip');
    execFileSync('zip', ['-rq', zipPath, 'my-ext'], { cwd: path.join(tmp, 'src') });
    const zipBuf = fs.readFileSync(zipPath);

    // Wrap into a CRX3 file named with a 32-char ID
    const crxPath = path.join(tmp, `${SAMPLE_ID}.crx`);
    const crxHeader = Buffer.alloc(16);
    crxHeader.write('Cr24', 0, 'ascii');
    crxHeader.writeUInt32LE(3, 4);
    crxHeader.writeUInt32LE(4, 8);
    fs.writeFileSync(crxPath, Buffer.concat([crxHeader, zipBuf]));

    const root = path.join(tmp, 'userData', 'extensions');
    const res = await installExtension({ filePath: crxPath, extensionsRoot: root });

    assert.equal(res.id, SAMPLE_ID);
    assert.equal(res.path, path.join(root, SAMPLE_ID));
    assert.equal(res.name, 'Test Ext');
    assert.equal(res.version, '1.2.3');
    assert.ok(fs.existsSync(path.join(res.path, 'manifest.json')));

    // Also verify direct extractZipToDir
    const directDest = path.join(root, 'direct');
    const direct = await extractZipToDir(zipBuf, directDest);
    assert.equal(direct.name, 'Test Ext');
    assert.ok(fs.existsSync(path.join(directDest, 'manifest.json')));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
