// Chrome extension installer: parses Web Store URLs/IDs, strips CRX2/CRX3 headers,
// extracts ZIP payloads into userData/extensions/<id>/, and validates manifest.json.
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { execFile } = require('child_process');
const { promisify } = require('util');

const execFileAsync = promisify(execFile);

const EXT_ID_RE = /^[a-p]{32}$/i;
const CWS_PATH_RE = /\/detail\/(?:[^/]+\/)?([a-p]{32})(?:[/?#]|$)/i;

function parseExtensionId(input) {
  const s = String(input || '').trim();
  if (!s) return null;
  if (EXT_ID_RE.test(s)) return s.toLowerCase();
  try {
    const u = new URL(s);
    if (u.hostname === 'chromewebstore.google.com' || u.hostname === 'chrome.google.com') {
      const m = u.pathname.match(CWS_PATH_RE);
      if (m && m[1]) return m[1].toLowerCase();
    }
  } catch (e) {}
  const fallback = s.match(CWS_PATH_RE);
  return fallback && fallback[1] ? fallback[1].toLowerCase() : null;
}

function stripCrxHeader(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 12) {
    throw new Error('Archive is empty or too small to be a valid CRX or ZIP.');
  }
  // Already a raw ZIP (PK\x03\x04)
  if (buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04) {
    return buf;
  }
  // CRX magic "Cr24"
  if (buf[0] !== 0x43 || buf[1] !== 0x72 || buf[2] !== 0x32 || buf[3] !== 0x34) {
    throw new Error('Not a valid CRX or ZIP file.');
  }
  const version = buf.readUInt32LE(4);
  let zipOffset = 0;
  if (version === 3) {
    const headerSize = buf.readUInt32LE(8);
    zipOffset = 12 + headerSize;
  } else if (version === 2) {
    if (buf.length < 16) throw new Error('Truncated CRX2 header.');
    const pubKeyLen = buf.readUInt32LE(8);
    const sigLen = buf.readUInt32LE(12);
    zipOffset = 16 + pubKeyLen + sigLen;
  } else {
    throw new Error(`Unsupported CRX version: ${version}`);
  }
  if (zipOffset <= 0 || zipOffset >= buf.length) {
    throw new Error('Corrupt CRX header: ZIP payload offset out of range.');
  }
  const zip = buf.subarray(zipOffset);
  if (zip.length < 4 || zip[0] !== 0x50 || zip[1] !== 0x4b) {
    throw new Error('CRX payload does not contain a valid ZIP archive.');
  }
  return zip;
}

async function fetchCrxBuffer(id, chromeVersion = '130.0.0.0') {
  const cleanId = parseExtensionId(id);
  if (!cleanId) throw new Error('Invalid Chrome Web Store URL or 32-character extension ID.');
  const url = `https://clients2.google.com/service/update2/crx?response=redirect&prodversion=${encodeURIComponent(chromeVersion)}&acceptformat=crx2,crx3&x=id%3D${cleanId}%26uc`;
  const res = await fetch(url, {
    redirect: 'follow',
    signal: AbortSignal.timeout(30000),
    headers: {
      'User-Agent': `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chromeVersion} Safari/537.36`
    }
  });
  if (!res.ok || res.status === 204) {
    throw new Error(`Chrome Web Store returned HTTP ${res.status} for "${cleanId}". Check the URL or ID.`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  if (!buf.length) {
    throw new Error(`Empty package returned for "${cleanId}".`);
  }
  return buf;
}

function findManifestRoot(dir) {
  if (fs.existsSync(path.join(dir, 'manifest.json'))) return dir;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const ent of entries) {
    if (!ent.isDirectory() || ent.name === '__MACOSX' || ent.name.startsWith('.')) continue;
    const sub = path.join(dir, ent.name);
    if (fs.existsSync(path.join(sub, 'manifest.json'))) return sub;
  }
  return null;
}

function assertSafeTree(rootDir) {
  const realRoot = path.resolve(rootDir);
  const walk = (dir) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      const st = fs.lstatSync(full);
      if (st.isSymbolicLink()) throw new Error('Extension archive contains unsupported symlinks.');
      if (!path.resolve(full).startsWith(realRoot + path.sep)) throw new Error('Extension archive contains unsafe path.');
      if (st.isDirectory()) walk(full);
    }
  };
  walk(realRoot);
}

async function extractZipToDir(zipBuf, destDir) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aura-ext-'));
  const tmpZip = path.join(tmpDir, 'ext.zip');
  const stageDir = path.join(tmpDir, 'out');
  try {
    fs.writeFileSync(tmpZip, zipBuf);
    const { stdout } = await execFileAsync('unzip', ['-Z1', tmpZip]);
    for (const entry of String(stdout || '').split(/\r?\n/).filter(Boolean)) {
      if (entry.startsWith('/') || entry.startsWith('\\') || /^[a-zA-Z]:/.test(entry) || entry.split(/[/\\]/).includes('..')) {
        throw new Error(`Unsafe archive entry path: ${entry}`);
      }
    }
    fs.mkdirSync(stageDir, { recursive: true });
    await execFileAsync('unzip', ['-oq', tmpZip, '-d', stageDir]);
    assertSafeTree(stageDir);

    const manifestRoot = findManifestRoot(stageDir);
    if (!manifestRoot) {
      throw new Error('No manifest.json found inside the extension archive.');
    }

    fs.rmSync(destDir, { recursive: true, force: true });
    fs.mkdirSync(path.dirname(destDir), { recursive: true });
    fs.cpSync(manifestRoot, destDir, { recursive: true });

    const manifest = JSON.parse(fs.readFileSync(path.join(destDir, 'manifest.json'), 'utf8'));
    return {
      path: destDir,
      name: manifest.name || path.basename(destDir),
      version: manifest.version || ''
    };
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function localFolderName(filePath) {
  const base = path.basename(filePath, path.extname(filePath));
  const idMatch = parseExtensionId(base);
  if (idMatch) return idMatch;
  const slug = base.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32) || 'extension';
  const hash = crypto.createHash('sha1').update(filePath).digest('hex').slice(0, 8);
  return `${slug}-${hash}`;
}

async function installExtension({ input, filePath, extensionsRoot, chromeVersion }) {
  if (!extensionsRoot) throw new Error('extensionsRoot is required.');
  fs.mkdirSync(extensionsRoot, { recursive: true });

  let rawBuf;
  let folderName;
  let id = null;

  if (filePath) {
    if (!fs.existsSync(filePath)) throw new Error('Selected file does not exist.');
    rawBuf = fs.readFileSync(filePath);
    folderName = localFolderName(filePath);
    id = EXT_ID_RE.test(folderName) ? folderName : null;
  } else {
    id = parseExtensionId(input);
    if (!id) {
      throw new Error('Paste a Chrome Web Store link (https://chromewebstore.google.com/detail/.../<id>) or a 32-character extension ID.');
    }
    rawBuf = await fetchCrxBuffer(id, chromeVersion);
    folderName = id;
  }

  const zipBuf = stripCrxHeader(rawBuf);
  const destDir = path.join(extensionsRoot, folderName);
  const info = await extractZipToDir(zipBuf, destDir);
  return { id: id || folderName, ...info };
}

module.exports = {
  parseExtensionId,
  stripCrxHeader,
  fetchCrxBuffer,
  extractZipToDir,
  installExtension
};
