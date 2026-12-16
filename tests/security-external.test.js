const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { classifyExternalAppUrl } = require('../src/main/state');
const { Passwords } = require('../src/main/records');

function mockSafeStorage() {
  return {
    isEncryptionAvailable: () => true,
    encryptString: (str) => Buffer.from(Buffer.from(String(str), 'utf8').toString('base64'), 'utf8'),
    decryptString: (buf) => Buffer.from(Buffer.from(buf).toString('utf8'), 'base64').toString('utf8')
  };
}

test('classifyExternalAppUrl allows app deep links and blocks web/dangerous schemes', () => {
  assert.deepEqual(classifyExternalAppUrl('paper://auth/callback?code=xyz'), {
    ok: true,
    kind: 'external-app',
    scheme: 'paper:',
    url: 'paper://auth/callback?code=xyz'
  });
  assert.equal(classifyExternalAppUrl('figma://file/abc').ok, true);
  assert.equal(classifyExternalAppUrl('mailto:team@example.com').ok, true);

  for (const bad of [
    'https://app.paper.design/',
    'http://localhost:4173/',
    'aura://settings/',
    'file:///etc/passwd',
    'javascript:alert(1)',
    'smb://server/share',
    'data:text/html,hi',
    'ms-msdt:/id',
    'paper://bad\nline',
    ''
  ]) {
    assert.equal(classifyExternalAppUrl(bad).ok, false, `Expected reject for ${bad}`);
  }
});

test('Passwords encrypts origin, username, and password on disk and migrates legacy entries', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aura-pw-test-'));
  const pwFile = path.join(dir, 'passwords.json');
  const ss = mockSafeStorage();

  // Seed legacy v1 record with plaintext origin & username
  fs.writeFileSync(pwFile, JSON.stringify({
    items: [{
      id: 'p_legacy',
      origin: 'https://accounts.google.com',
      username: 'alice@gmail.com',
      password: ss.encryptString('old-secret-123').toString('base64'),
      ts: 1000
    }],
    never: ['https://skip.example.com']
  }));

  const store = new Passwords({ file: pwFile, safeStorage: ss });
  const diskAfterMigrate = fs.readFileSync(pwFile, 'utf8');
  assert.equal(diskAfterMigrate.includes('accounts.google.com'), false, 'origin must not be stored in plaintext');
  assert.equal(diskAfterMigrate.includes('alice@gmail.com'), false, 'username must not be stored in plaintext');
  assert.equal(diskAfterMigrate.includes('old-secret-123'), false, 'password must not be stored in plaintext');
  assert.equal(diskAfterMigrate.includes('skip.example.com'), false, 'never origin must be hashed on disk');

  assert.equal(store.count(), 1);
  assert.equal(store.hasOrigin('https://accounts.google.com'), 1);
  assert.equal(store.hasOrigin('https://other.example.com'), 0);
  assert.equal(store.isNever('https://skip.example.com'), true);

  assert.deepEqual(store.forOrigin('https://accounts.google.com'), [
    { username: 'alice@gmail.com', password: 'old-secret-123' }
  ]);
  assert.equal(store.reveal('p_legacy'), 'old-secret-123');

  assert.equal(store.save('https://github.com', 'irohitdman', 'gh-pass-999'), true);
  store.st.save(true);
  const diskFinal = fs.readFileSync(pwFile, 'utf8');
  assert.equal(diskFinal.includes('github.com'), false);
  assert.equal(diskFinal.includes('irohitdman'), false);
  assert.equal(diskFinal.includes('gh-pass-999'), false);
  assert.equal(store.forOrigin('https://github.com')[0].password, 'gh-pass-999');

  fs.rmSync(dir, { recursive: true, force: true });
});
