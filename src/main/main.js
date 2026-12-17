// Aura: a browser for designers. Main process entry.
const path = require('path');
const fs = require('fs');
const { app, protocol, ipcMain, BaseWindow, Menu, shell, clipboard, dialog, session, nativeTheme, nativeImage, systemPreferences, screen, powerMonitor } = require('electron');
const { execFile } = require('child_process');

app.setName('Aura Version 2');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
if (process.platform === 'darwin') {
  // Prevent macOS CALayer video overlay desync (purple/blinking frames) inside masked WebContentsViews.
  app.commandLine.appendSwitch('disable-mac-overlays');
}
if (process.env.AURA_USER_DATA) app.setPath('userData', process.env.AURA_USER_DATA);
protocol.registerSchemesAsPrivileged([
  { scheme: 'aura', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }
]);

// Sites treat Electron's user agent as an unknown browser; present as the Chrome it is built on.
app.userAgentFallback = app.userAgentFallback.replace(/\s(Aura|aura-browser)\/[\d.]+/i, '').replace(/\sElectron\/[\d.]+/, '');

const { openState, uid, SEARCH, toUrl } = require('./state');
const { Library, lookToCss } = require('./library');
const { History, Downloads, Passwords } = require('./records');
const { Browser, NEWTAB } = require('./browser');
const { tokens, SPACE_COLOURS, SPACE_ICONS } = require('./theme');
const { askAi, listModels } = require('./ai');
const { installExtension } = require('./extensions');
const { DailyService } = require('./daily');

let B = null;
let sharedServices = null;
const windows = new Set();
const pending = [];

function createWindow() {
  if (!sharedServices) return null;
  const br = new Browser(sharedServices);
  windows.add(br);
  br.open();
  if (br.win) {
    br.win.on('focus', () => { B = br; });
    br.win.on('closed', () => {
      windows.delete(br);
      if (B === br) B = [...windows].find(w => w.win && !w.win.isDestroyed()) || null;
    });
  }
  B = br;
  return br;
}

function browserForShell(wc) {
  return [...windows].find(w => w.shell && !w.shell.webContents.isDestroyed() && w.shell.webContents === wc) || null;
}

function browserForWeb(wc) {
  return [...windows].find(w => w.tabs && [...w.tabs.values()].some(t => t.view && !t.view.webContents.isDestroyed() && t.view.webContents === wc)) || B;
}

function focusOrOpenWindow() {
  if (!sharedServices) return;
  if (B && B.pip) B.pip.exitOnFocus();
  if (process.platform === 'darwin') {
    if (app.dock) app.dock.show().catch(() => {});
    app.show();
  }
  if (!B || !B.win || B.win.isDestroyed()) { createWindow(); return; }
  if (B.win.isMinimized()) B.win.restore();
  if (!B.win.isVisible()) B.win.show();
  B.win.focus();
  B.layout(true);
}

if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', (_e, argv) => {
  const url = argv.find(a => /^https?:\/\//i.test(a));
  focusOrOpenWindow();
  if (url && B && B.win) B.newTab({ url });
});
// Links opened from other apps when Aura is the default browser.
app.on('open-url', (e, url) => {
  e.preventDefault();
  if (!/^https?:\/\//i.test(String(url || ''))) return;
  if (B) { focusOrOpenWindow(); B.newTab({ url }); } else pending.push(url);
});
app.on('open-file', (e, file) => {
  e.preventDefault();
  const url = 'file://' + file;
  if (B) { focusOrOpenWindow(); B.newTab({ url }); } else pending.push(url);
});

app.whenReady().then(() => {
  if (process.platform === 'darwin') {
    if (typeof app.setActivationPolicy === 'function') app.setActivationPolicy('regular');
    if (app.dock) app.dock.show().catch(() => {});
  }
  const state = openState();
  sharedServices = { state, library: new Library(), history: new History(), downloads: new Downloads(), passwords: new Passwords() };
  const daily = new DailyService(() => { for (const w of windows) w.broadcastInternal('daily'); });
  sharedServices.daily = daily;
  daily.startSchedule();
  createWindow();
  B.protocolHandler(session.defaultSession);
  buildMenu();
  wireIpc();
  pending.splice(0).forEach(u => B && B.newTab({ url: u }));
  if (!app.isPackaged && process.env.NODE_ENV === 'development' && process.env.AURA_DRIVE) startDriver(process.env.AURA_DRIVE);
  nativeTheme.on('updated', () => { if (B && B.win && !B.win.isDestroyed() && B.d.ui.theme === 'system') { B.push(); B.broadcastInternal('theme'); } });
  if (powerMonitor) {
    powerMonitor.on('lock-screen', lockPw);
    powerMonitor.on('suspend', lockPw);
  }
  app.on('activate', () => focusOrOpenWindow());
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('before-quit', () => { if (B) { B.state.save(true); if (B.library) B.library.flushTrash(); } });

// ---------- shortcuts ----------
function buildMenu() {
  const go = (fn) => () => { if (B && B.win && !B.win.isDestroyed()) fn(); };
  const wc = () => {
    const fw = BaseWindow.getFocusedWindow();
    if (fw && (!B || fw !== B.win) && fw.webContents && !fw.webContents.isDestroyed()) return fw.webContents;
    return B && B.wc();
  };
  const spaceKeys = [1, 2, 3, 4].map(n => ({ label: 'Space ' + n, accelerator: 'Ctrl+' + n, click: go(() => { const s = B.d.spaces[n - 1]; if (s) B.switchSpace(s.id); }) }));
  const tabKeys = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => ({ label: 'Tab ' + n, accelerator: 'CmdOrCtrl+' + n, visible: false, click: go(() => { const list = B.orderedItems(); const it = n === 9 ? list[list.length - 1] : list[n - 1]; if (it) B.activate(it.id); }) }));
  const tmpl = [
    { label: 'Aura', submenu: [
      { role: 'about', label: 'About Aura' },
      { type: 'separator' },
      { label: 'Settings…', accelerator: 'CmdOrCtrl+,', click: go(() => openInternal('settings')) },
      { label: 'Make Aura the default browser', click: go(() => makeDefault()) },
      { type: 'separator' }, { role: 'services' }, { type: 'separator' },
      { role: 'hide', label: 'Hide Aura' }, { role: 'hideOthers' }, { role: 'unhide' }, { type: 'separator' },
      { role: 'quit', label: 'Quit Aura' }
    ] },
    { label: 'File', submenu: [
      { label: 'New Tab', accelerator: 'CmdOrCtrl+T', click: go(() => B.newTab()) },
      { label: 'New Window', accelerator: 'CmdOrCtrl+N', click: () => createWindow() },
      { label: 'New Space', accelerator: 'CmdOrCtrl+Shift+N', click: go(() => shellCmd('newspace')) },
      { label: 'New Folder', click: go(() => B.folderCreate()) },
      { label: 'Open Location…', accelerator: 'CmdOrCtrl+L', click: go(() => shellCmd('address')) },
      { label: 'Command bar', accelerator: 'CmdOrCtrl+K', click: go(() => shellCmd('cmd')) },
      { type: 'separator' },
      { label: 'Close Tab', accelerator: 'CmdOrCtrl+W', click: go(() => B.closeTab()) },
      { label: 'Reopen Closed Tab', accelerator: 'CmdOrCtrl+Shift+T', click: go(() => B.reopenClosed()) },
      { label: 'Close Window', accelerator: 'CmdOrCtrl+Shift+W', click: go(() => B.win.close()) },
      { type: 'separator' },
      { label: 'Print…', accelerator: 'CmdOrCtrl+P', click: go(() => wc() && wc().print()) }
    ] },
    { label: 'Edit', submenu: [
      { role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'pasteAndMatchStyle' }, { role: 'selectAll' },
      { type: 'separator' },
      { label: 'Find…', accelerator: 'CmdOrCtrl+F', click: go(() => shellCmd('find')) },
      { label: 'Find Next', accelerator: 'CmdOrCtrl+G', click: go(() => findStep(true)) },
      { label: 'Find Previous', accelerator: 'CmdOrCtrl+Shift+G', click: go(() => findStep(false)) },
      { label: 'Copy Page Address', accelerator: 'CmdOrCtrl+Shift+C', visible: false, click: go(() => wc() && clipboard.writeText(wc().getURL())) }
    ] },
    { label: 'Save', submenu: [
      { label: 'Save to Library…', accelerator: 'CmdOrCtrl+S', click: go(() => shellCmd('saveMenu')) },
      { type: 'separator' },
      { label: 'Website', accelerator: 'CmdOrCtrl+Shift+S', click: go(() => B.save('website')) },
      { label: 'Illustration', accelerator: 'Alt+CmdOrCtrl+G', click: go(() => B.save('illustration')) },
      { label: 'Image', click: go(() => B.save('image')) },
      { label: 'Typeface', accelerator: 'Alt+CmdOrCtrl+T', click: go(() => B.save('type')) },
      { label: 'Color', accelerator: 'Alt+CmdOrCtrl+C', click: go(() => B.save('colour')) },
      { label: 'Area snapshot', accelerator: 'CmdOrCtrl+Shift+A', click: go(() => B.save('area')) },
      { type: 'separator' },
      { label: 'Library', accelerator: 'CmdOrCtrl+Shift+O', click: go(() => openInternal('library')) }
    ] },
    { label: 'View', submenu: [
      { label: 'Inspect panel', accelerator: 'CmdOrCtrl+I', click: go(() => { if (B.d.ui.panel && B.d.ui.panelMode !== 'aura') { B.d.ui.panel = false; B.cancelPick(); } else { B.d.ui.panel = true; B.d.ui.panelMode = 'look'; } B.state.save(); B.layout(); if (B.d.ui.panel && B.currentTab()) { B.readLook(B.currentTab()).catch(() => {}); B.pickElement('look').catch(() => {}); } }) },
      { label: 'Inspiration Zone', accelerator: 'CmdOrCtrl+Shift+I', click: go(() => shellCmd('inspoMenu')) },
      { label: 'Aura Farming AI', accelerator: 'CmdOrCtrl+J', click: go(() => B.auraFarm()) },
      { label: 'Toggle Split View', accelerator: 'CmdOrCtrl+Shift+\\', click: go(() => B.toggleSplit()) },
      { type: 'separator' },
      { label: 'Sidebar: Sticky', accelerator: 'CmdOrCtrl+Shift+1', click: go(() => setUi({ sidebar: 'full' })) },
      { label: 'Sidebar: Collapsed', accelerator: 'CmdOrCtrl+Shift+2', click: go(() => setUi({ sidebar: 'icons' })) },
      { label: 'Sidebar: Hidden', accelerator: 'CmdOrCtrl+Shift+3', click: go(() => setUi({ sidebar: 'hidden' })) },
      { label: 'Toggle sidebar', accelerator: 'CmdOrCtrl+\\', click: go(() => setUi({ sidebar: B.d.ui.sidebar === 'full' ? 'hidden' : 'full' })) },
      { label: 'Toggle toolbar', accelerator: 'Option+Cmd+B', click: go(() => setUi({ toolbar: B.d.ui.toolbar === false })) },
      { type: 'separator' },
      { label: 'Reload', accelerator: 'CmdOrCtrl+R', click: go(() => wc() && wc().reload()) },
      { label: 'Hard Reload', accelerator: 'CmdOrCtrl+Shift+R', click: go(() => wc() && wc().reloadIgnoringCache()) },
      { label: 'Stop', accelerator: 'Esc', visible: false, acceleratorWorksWhenHidden: false, click: go(() => wc() && wc().isLoading() && wc().stop()) },
      { type: 'separator' },
      { label: 'Actual Size', accelerator: 'CmdOrCtrl+0', click: go(() => { if (wc()) { wc().setZoomLevel(0); B.push(); } }) },
      { label: 'Zoom In', accelerator: 'CmdOrCtrl+=', click: go(() => zoom(0.5)) },
      { label: 'Zoom In ', accelerator: 'CmdOrCtrl+Plus', visible: false, click: go(() => zoom(0.5)) },
      { label: 'Zoom Out', accelerator: 'CmdOrCtrl+-', click: go(() => zoom(-0.5)) },
      { type: 'separator' },
      { label: 'Developer Tools', accelerator: 'Alt+CmdOrCtrl+I', click: go(() => wc() && wc().toggleDevTools()) },
      { label: 'View Source', accelerator: 'Alt+CmdOrCtrl+U', click: go(() => wc() && B.newTab({ url: 'view-source:' + wc().getURL() })) },
      { type: 'separator' },
      { role: 'togglefullscreen' }
    ] },
    { label: 'History', submenu: [
      { label: 'Back', accelerator: 'CmdOrCtrl+[', click: go(() => B.goBack()) },
      { label: 'Forward', accelerator: 'CmdOrCtrl+]', click: go(() => wc() && wc().navigationHistory.goForward()) },
      { label: 'Back ', accelerator: 'CmdOrCtrl+Left', visible: false, click: go(() => B.goBack()) },
      { label: 'Forward ', accelerator: 'CmdOrCtrl+Right', visible: false, click: go(() => wc() && wc().navigationHistory.goForward()) },
      { type: 'separator' },
      { label: 'Show All History', accelerator: 'CmdOrCtrl+Y', click: go(() => openInternal('history')) },
      { label: 'Downloads', accelerator: 'Alt+CmdOrCtrl+L', click: go(() => openInternal('downloads')) }
    ] },
    { label: 'Spaces', submenu: spaceKeys.concat([{ type: 'separator' }, { label: 'New Space…', click: go(() => shellCmd('newspace')) }]) },
    { label: 'Tabs', submenu: [
      { label: 'Next Tab', accelerator: 'Ctrl+Tab', click: go(() => cycle(1)) },
      { label: 'Previous Tab', accelerator: 'Ctrl+Shift+Tab', click: go(() => cycle(-1)) },
      { label: 'Next Tab ', accelerator: 'Alt+CmdOrCtrl+Down', visible: false, click: go(() => cycle(1)) },
      { label: 'Previous Tab ', accelerator: 'Alt+CmdOrCtrl+Up', visible: false, click: go(() => cycle(-1)) },
      { label: 'Pin or Unpin Tab', accelerator: 'CmdOrCtrl+D', click: go(() => { const c = B.current(); if (c) { const l = B.locate(c.id); B.move(c.id, { where: l.where === 'pins' ? 'today' : 'pins' }); } }) },
      { type: 'separator' }
    ].concat(tabKeys) },
    { role: 'windowMenu' },
    { role: 'help', submenu: [{ label: 'Keyboard shortcuts', click: go(() => openInternal('settings', '#shortcuts')) }] }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(tmpl));
}

function shellCmd(cmd, arg) { if (B && B.shell) { B.shell.webContents.focus(); B.shell.webContents.send('cmd', cmd, arg); } }
function setUi(patch) {
  Object.assign(B.d.ui, patch);
  if (B.d.ui.toolbar === false && B.d.ui.sidebar === 'icons') B.d.ui.sidebar = 'full';
  B.state.save(); B.layout(); B.syncEdgeWatch();
}
function zoom(d) { const w = B.wc(); if (w) { w.setZoomLevel(Math.max(-5, Math.min(5, w.getZoomLevel() + d))); B.push(); } }
function cycle(d) {
  const list = B.orderedItems(); const c = B.current();
  if (!list.length) return;
  const i = c ? list.findIndex(x => x.id === c.id) : -1;
  B.activate(list[(i + d + list.length) % list.length].id);
}
function findStep(fwd) {
  const t = B.currentTab();
  if (t && t.find && t.find.text) t.view.webContents.findInPage(t.find.text, { forward: fwd, findNext: true });
  else shellCmd('find');
}
function openInternal(page, hash = '') {
  const url = 'aura://' + page + '/' + hash;
  const existing = B.orderedItems().find(i => i.url && i.url.startsWith('aura://' + page + '/'));
  if (existing) { B.activate(existing.id); if (hash) { const t = B.tabs.get(existing.id); t && t.view.webContents.loadURL(url); } }
  else {
    const c = B.current();
    if (c && /^aura:\/\/newtab/.test(c.url)) B.navigate(url); else B.newTab({ url });
  }
}
function isDefault() { return app.isDefaultProtocolClient('https') && app.isDefaultProtocolClient('http'); }
function makeDefault() {
  // macOS asks the person to confirm. Unpackaged dev runs register Electron itself, so only packaged builds take.
  const a = app.setAsDefaultProtocolClient('http');
  const b = app.setAsDefaultProtocolClient('https');
  if (!app.isPackaged) B.flash({ icon: 'info', title: 'Default browser needs the packaged app', text: 'Open Aura.app from Applications and try again.' }, 6000);
  return a && b;
}

const POPULAR_SITES = [
  { title: 'YouTube', url: 'https://www.youtube.com' },
  { title: 'Spotify', url: 'https://open.spotify.com' },
  { title: 'Facebook', url: 'https://www.facebook.com' },
  { title: 'GitHub', url: 'https://github.com' },
  { title: 'Figma', url: 'https://www.figma.com' },
  { title: 'Dribbble', url: 'https://dribbble.com' },
  { title: 'Behance', url: 'https://www.behance.net' },
  { title: 'Pinterest', url: 'https://www.pinterest.com' },
  { title: 'Notion', url: 'https://www.notion.so' },
  { title: 'Linear', url: 'https://linear.app' },
  { title: 'Awwwards', url: 'https://www.awwwards.com' },
  { title: 'Google Fonts', url: 'https://fonts.google.com' },
  { title: 'Stripe', url: 'https://stripe.com' },
  { title: 'Vercel', url: 'https://vercel.com' },
  { title: 'Raycast', url: 'https://www.raycast.com' },
  { title: 'Framer', url: 'https://www.framer.com' },
  { title: 'Instagram', url: 'https://www.instagram.com' },
  { title: 'X', url: 'https://x.com' },
  { title: 'Reddit', url: 'https://www.reddit.com' },
  { title: 'Wikipedia', url: 'https://www.wikipedia.org' },
  { title: 'Gmail', url: 'https://mail.google.com' },
  { title: 'Google Drive', url: 'https://drive.google.com' }
];

function suggestForQuery(raw) {
  const q = String(raw || '').trim().toLowerCase();
  if (!q) return [];
  const out = [];
  const seen = new Set();
  const push = (item) => {
    if (!item || !item.url || seen.has(item.url)) return;
    seen.add(item.url);
    out.push(item);
  };
  for (const it of B.orderedItems()) {
    if (!it.url || /^aura:/i.test(it.url)) continue;
    if ((it.title || '').toLowerCase().includes(q) || it.url.toLowerCase().includes(q)) {
      push({ kind: 'tab', title: it.title || it.url, url: it.url, host: hostOf(it.url), sub: 'Open tab' });
    }
  }
  for (const h of B.history.suggest(q, 5)) {
    push({ kind: 'history', title: h.title || h.url, url: h.url, host: hostOf(h.url), sub: 'History' });
  }
  for (const s of B.library.search(q).slice(0, 4)) {
    if (!s.url) continue;
    push({ kind: 'library', title: s.title || s.host || s.url, url: s.url, host: s.host || hostOf(s.url), sub: 'Library · ' + (s.kind || 'save') });
  }
  for (const p of POPULAR_SITES) {
    const h = hostOf(p.url);
    if (p.title.toLowerCase().includes(q) || h.toLowerCase().includes(q)) {
      push({ kind: 'popular', title: p.title, url: p.url, host: h, sub: h });
    }
  }
  return out.slice(0, 7);
}

function hostOf(u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (_) { return ''; } }

let pwUnlockedUntil = 0;
let pwAuthInFlight = null;
let pwClipTimer = null;
const PW_UNLOCK_MS = 2 * 60 * 1000;

function lockPw() {
  pwUnlockedUntil = 0;
}

function isPwUnlocked() {
  return Date.now() < pwUnlockedUntil;
}

async function verifyMacUser(reason = 'reveal saved password') {
  if (process.platform !== 'darwin') return true;
  const cleanReason = String(reason || 'authenticate').replace(/[\r\n]/g, ' ').slice(0, 120);
  try {
    if (systemPreferences.canPromptTouchID && systemPreferences.canPromptTouchID()) {
      await systemPreferences.promptTouchID(cleanReason);
      return true;
    }
  } catch (_) {
    return false;
  }
  return new Promise((resolve) => {
    execFile('osascript', ['-e', 'do shell script "true" with administrator privileges'], (err) => resolve(!err));
  });
}

async function ensurePwUnlocked(reason, { alwaysPrompt = false } = {}) {
  const ctx = sharedServices || B;
  if (!ctx || !ctx.passwords || !ctx.passwords.ok()) return false;
  const requireAuth = !(B && B.d && B.d.settings && B.d.settings.pwRequireAuth === false);
  if (!requireAuth) return true;
  if (!alwaysPrompt && isPwUnlocked()) return true;
  if (pwAuthInFlight) return pwAuthInFlight;
  pwAuthInFlight = verifyMacUser(reason)
    .then((ok) => {
      if (ok) pwUnlockedUntil = Date.now() + PW_UNLOCK_MS;
      return ok;
    })
    .finally(() => { pwAuthInFlight = null; });
  return pwAuthInFlight;
}

function copySecretClipboard(secret) {
  const s = String(secret || '');
  clipboard.writeText(s);
  clearTimeout(pwClipTimer);
  if (!s) return;
  pwClipTimer = setTimeout(() => {
    try {
      if (clipboard.readText() === s) clipboard.clear();
    } catch (_) {}
  }, 30000);
}

// ---------- IPC ----------
function wireIpc() {
  const fromInternal = (e) => { try { return new URL(e.senderFrame.url).protocol === 'aura:'; } catch (_) { return false; } };

  const findToastWin = (e) => {
    for (const w of windows) {
      if (w.toastView && !w.toastView.webContents.isDestroyed() && e.sender === w.toastView.webContents) return w;
    }
    return null;
  };
  ipcMain.handle('toast-act', (e, action) => {
    const w = findToastWin(e);
    if (!w) return null;
    B = w;
    return runAction(action);
  });
  ipcMain.handle('toast-col-open', (e, open) => {
    const w = findToastWin(e);
    if (!w) return null;
    w.setToastDrawerOpen(!!open);
    return true;
  });
  ipcMain.handle('toast-col-toggle', (e, a = {}) => {
    const w = findToastWin(e);
    if (!w || !a.collectionId) return null;
    const res = w.library.toggleCollection(a.saveIds, a.collectionId);
    if (!res) return null;
    for (const win of windows) win.broadcastInternal('library');
    return w.refreshToastCollections();
  });
  ipcMain.handle('toast-col-create', (e, a = {}) => {
    const w = findToastWin(e);
    if (!w) return null;
    const col = w.library.createCollection(a.name, a.saveKind || '');
    if (!col) return null;
    if (a.saveIds) w.library.toggleCollection(a.saveIds, col.id, true);
    for (const win of windows) win.broadcastInternal('library');
    return w.refreshToastCollections();
  });
  ipcMain.handle('pip', (e, action) => {
    for (const w of windows) {
      if (!w.pip) continue;
      const fromOverlay = w.pip.overlayView && !w.pip.overlayView.webContents.isDestroyed() && e.sender === w.pip.overlayView.webContents;
      const fromAudio = w.pip.pipWin && !w.pip.pipWin.isDestroyed() && w.pip.pipWin.webContents && e.sender === w.pip.pipWin.webContents;
      if (fromOverlay || fromAudio) return w.pip.control(action);
    }
    return null;
  });
  ipcMain.handle('shell', async (e, type, a = {}) => {
    const br = browserForShell(e.sender);
    if (!br) return null;
    B = br;
    const wcx = br.wc();
    switch (type) {
      case 'navigate': return B.navigate(a.url, a);
      case 'back': return B.goBack();
      case 'forward': return wcx && wcx.navigationHistory.goForward();
      case 'reload': return wcx && (wcx.isLoading() ? wcx.stop() : wcx.reload());
      case 'newTab': return B.newTab(a);
      case 'close': return B.closeTab(a.id);
      case 'activate': return B.activate(a.id);
      case 'tabMenu': return B.tabMenu(a.id);
      case 'move': return B.move(a.id, a.to);
      case 'space': return B.switchSpace(a.id);
      case 'spaceCreate': {
        const s = { id: uid('sp'), name: (a.name || 'New Space').slice(0, 40), icon: a.icon || 'star', color: a.color || 'graphite', tint: a.tint ?? 24 };
        B.d.spaces.push(s); B.sp(s.id); B.state.save(); buildMenu(); B.switchSpace(s.id); return s;
      }
      case 'spaceUpdate': {
        const s = B.space(a.id); if (!s) return;
        ['name', 'icon', 'color', 'tint'].forEach(k => { if (a[k] !== undefined) s[k] = a[k]; });
        B.state.save(); B.layout(); B.broadcastInternal('theme'); buildMenu(); return s;
      }
      case 'spaceDelete': {
        if (B.d.spaces.length < 2) return;
        const r = await dialog.showMessageBox(B.win, { type: 'warning', buttons: ['Delete Space', 'Cancel'], defaultId: 1, cancelId: 1, message: `Delete the ${B.space(a.id).name} Space?`, detail: 'Its pins, folders and tabs go, and so do the logins kept in it. Saves in your Library stay.' });
        if (r.response !== 0) return;
        for (const it of B.orderedItems(a.id)) { const t = B.tabs.get(it.id); if (t) { B.win.contentView.removeChildView(t.view); t.view.webContents.close(); B.tabs.delete(it.id); } }
        B.d.spaces = B.d.spaces.filter(s => s.id !== a.id); delete B.d.sp[a.id];
        session.fromPartition('persist:space-' + a.id).clearStorageData().catch(() => {});
        B.sessions.delete(a.id);
        if (B.d.active === a.id) B.switchSpace(B.d.spaces[0].id);
        B.state.save(); buildMenu(); B.push(); return true;
      }
      case 'folderCreate': return B.folderCreate(a.name);
      case 'folderUpdate': { const f = B.sp().folders.find(x => x.id === a.id); if (f) { if (a.name !== undefined) f.name = a.name.slice(0, 60) || 'Folder'; if (a.open !== undefined) f.open = a.open; B.rt.renameFolder = null; B.state.save(); B.push(); } return; }
      case 'folderDelete': { const sp = B.sp(); const f = sp.folders.find(x => x.id === a.id); if (f) { sp.today.push(...f.items); sp.folders = sp.folders.filter(x => x !== f); B.state.save(); B.push(); } return; }
      case 'folderMenu': {
        const f = B.sp().folders.find(x => x.id === a.id); if (!f) return;
        Menu.buildFromTemplate([
          { label: 'Rename', click: () => { B.rt.renameFolder = f.id; B.push(); } },
          { label: 'Open all', click: () => f.items.forEach(i => B.ensureView(i, B.d.active)) },
          { label: 'Put all to sleep', click: () => f.items.forEach(i => B.sleep(i.id)) },
          { type: 'separator' },
          { label: 'Delete folder (keep tabs)', click: () => { const sp = B.sp(); sp.today.push(...f.items); sp.folders = sp.folders.filter(x => x !== f); B.state.save(); B.push(); } }
        ]).popup({ window: B.win });
        return;
      }
      case 'ui': Object.assign(B.d.ui, a); if (B.d.ui.toolbar === false && B.d.ui.sidebar === 'icons') B.d.ui.sidebar = 'full'; B.state.save(); B.layout(); if (a.sidebar !== undefined || a.toolbar !== undefined) B.syncEdgeWatch(); if (a.theme || a.textSize) { B.push(true); B.broadcastInternal('theme'); } if ((a.panel || a.panelMode) && B.d.ui.panel && B.d.ui.panelMode !== 'aura' && B.currentTab()) { B.readLook(B.currentTab()).catch(() => {}); B.pickElement(B.d.ui.panelMode || 'look').catch(() => {}); } else if (a.panel === false || a.panelMode === 'aura') { B.cancelPick(); } return;
      case 'splitToggle': return B.toggleSplit();
      case 'splitOpen': return B.openInSplit(a.id);
      case 'splitRatio': return B.setSplitRatio(a.ratio);
      case 'splitDrag': return B.setSplitDrag(!!a.on);
      case 'pickElement': return B.pickElement(a.mode);
      case 'cancelPick': return a && a.closePanel ? B.closeInspect() : B.cancelPick();
      case 'closeInspect': return B.closeInspect();
      case 'saveTypes': return B.saveTypes(a.families);
      case 'pickType': return B.pickTypeFromPage();
      case 'clearPicked': B.rt.picking = false; B.rt.pickedCode = null; B.unflash(); B.push(true); return;
      case 'auraFarm': return B.auraFarm(a.question || '');
      case 'auraClear': return B.auraClear();
      case 'auraRetry': return B.auraFarm('', { retry: true });
      case 'auraSelection': return B.auraSelection(a.action, a.text);
      case 'overlay': return B.overlay(!!a.on);
      case 'find': {
        const t = B.currentTab(); if (!t) return;
        if (!a.text) { t.find = { text: '', matches: 0, active: 0 }; t.view.webContents.stopFindInPage('clearSelection'); B.push(); return; }
        const fresh = !t.find || t.find.text !== a.text;
        t.find = Object.assign(t.find || {}, { text: a.text });
        t.view.webContents.findInPage(a.text, { forward: a.forward !== false, findNext: !fresh });
        return;
      }
      case 'findStop': { const t = B.currentTab(); if (t) { t.find = null; t.view.webContents.stopFindInPage('keepSelection'); t.view.webContents.focus(); B.push(); } return; }
      case 'save': return B.save(a.kind);
      case 'saveMenu': return;
      case 'copy': clipboard.writeText(String(a.text || '')); return true;
      case 'copyCss': { const t = B.currentTab(); if (t && t.look) { clipboard.writeText(lookToCss(t.look)); B.flash({ icon: 'check', title: 'Copied as CSS', text: (t.look.colours || []).length + ' colours, ' + (t.look.faces || []).length + ' faces' }, 3000); } return; }
      case 'commands': return B.commandResults(a.q);
      case 'run': return runAction(a.action);
      case 'focusPage': { const t = B.currentTab(); if (t) t.view.webContents.focus(); return; }
      case 'unflash': return B.unflash();
      case 'pwSave': { B.passwords.save(a.origin, a.username, a.password); B.unflash(); return; }
      case 'pwNever': { B.passwords.never(a.origin); B.unflash(); return; }
      case 'menuSpace': {
        const s = B.space(a.id); if (!s) return;
        Menu.buildFromTemplate([
          { label: 'Edit Space…', click: () => shellCmd('editspace', s.id) },
          { label: 'Delete Space…', enabled: B.d.spaces.length > 1, click: () => B.shell.webContents.send('cmd', 'deletespace', s.id) }
        ]).popup({ window: B.win });
        return;
      }
      case 'internal': return openInternal(a.page, a.hash || '');
      case 'devtools': { const t = B.currentTab(); if (t) t.view.webContents.openDevTools({ mode: 'right' }); return true; }
      case 'zoom': { if (!wcx) return; if (a.delta === 0) { wcx.setZoomLevel(0); B.push(); } else zoom(a.delta); return; }
      case 'fullscreen': { if (B.win) B.win.setFullScreen(!B.win.isFullScreen()); return; }
      case 'print': { if (wcx) wcx.print(); return; }
      case 'sideDrag': return B.setSideDrag(a.on);
      case 'sideReset': return B.resetSidebarWidth();
      case 'findOpen': return shellCmd('find');
      case 'default': return makeDefault();
    }
  });

  ipcMain.on('web:mouseup', () => { if (B) { B.setSplitDrag(false); B.setSideDrag(false); } });
  ipcMain.on('web:aura-selection', (e, a) => {
    if (!e.senderFrame || e.senderFrame !== e.sender.mainFrame || !a || !a.text) return;
    const br = [...windows].find(w => w.tabs && [...w.tabs.values()].some(t => t.view && !t.view.webContents.isDestroyed() && t.view.webContents === e.sender));
    if (!br) return;
    const act = ['explain', 'summarize', 'translate'].includes(a.action) ? a.action : 'explain';
    br.auraSelection(act, a.text);
  });
  // Internal pages: Daily, Library, History, Downloads, Settings.
  ipcMain.handle('aura', async (e, type, a = {}) => {
    if (!fromInternal(e)) return null;
    switch (type) {
      case 'theme': {
        const t = B.tabs && [...B.tabs.values()].find(x => x.view.webContents === e.sender);
        return B.theme(t ? t.space : B.d.active);
      }
      case 'open': return a.newTab ? B.newTab({ url: toUrl(a.url, B.d.settings.search) }) : (() => { const t = [...B.tabs.values()].find(x => x.view.webContents === e.sender); if (t) { const l = B.locate(t.id); if (l) l.item.url = a.url; e.sender.loadURL(toUrl(a.url, B.d.settings.search)); } })();
      case 'command': return shellCmd('cmd');
      case 'lib:list': {
        const list = B.library.search(a.q, a.kind, a.space, a.collectionId);
        const { WEBSITE_CATEGORIES } = require('./typefaces');
        const customCats = Array.isArray(B.d.settings && B.d.settings.customCategories) ? B.d.settings.customCategories : [];
        return {
          saves: list,
          counts: B.library.counts(a.collectionId),
          spaces: B.d.spaces,
          collections: B.library.collections(),
          categories: [...new Set([...WEBSITE_CATEGORIES, ...customCats])],
          hasAi: !!(B.d.settings && B.d.settings.ai && String(B.d.settings.ai.apiKey || '').trim())
        };
      }
      case 'lib:cat-add': {
        const name = String(a.name || '').trim().slice(0, 36);
        if (!name) return null;
        const { WEBSITE_CATEGORIES } = require('./typefaces');
        B.d.settings = B.d.settings || {};
        const cur = Array.isArray(B.d.settings.customCategories) ? B.d.settings.customCategories : [];
        if (!WEBSITE_CATEGORIES.includes(name) && !cur.includes(name)) {
          B.d.settings.customCategories = [...cur, name];
          B.save();
        }
        if (a.id) B.library.update(a.id, { category: name });
        B.broadcastInternal('library');
        return { category: name, categories: [...new Set([...WEBSITE_CATEGORIES, ...(B.d.settings.customCategories || [])])] };
      }
      case 'lib:collections': return B.library.collections();
      case 'lib:col-create': {
        const col = B.library.createCollection(a.name, a.kind || '');
        if (!col) return null;
        if (a.saveIds) B.library.toggleCollection(a.saveIds, col.id, true);
        B.broadcastInternal('library');
        B.refreshToastCollections();
        return { collection: col, collections: B.library.collections() };
      }
      case 'lib:col-rename': {
        const col = B.library.renameCollection(a.id, a.name);
        B.broadcastInternal('library');
        B.refreshToastCollections();
        return { collection: col, collections: B.library.collections() };
      }
      case 'lib:col-delete': {
        const ok = B.library.deleteCollection(a.id);
        B.broadcastInternal('library');
        B.refreshToastCollections();
        return { ok, collections: B.library.collections() };
      }
      case 'lib:col-toggle': {
        const res = B.library.toggleCollection(a.saveIds, a.collectionId, a.forceOn);
        B.broadcastInternal('library');
        B.refreshToastCollections();
        return res;
      }
      case 'lib:get': return B.library.get(a.id);
      case 'lib:remove': { const r = B.library.remove(a.id); B.broadcastInternal('library'); B.broadcastInternal('daily'); B.push(); return r; }
      case 'lib:restore': { const r = B.library.restore(a.id); if (r) { B.broadcastInternal('library'); B.broadcastInternal('daily'); B.push(); } return r; }
      case 'daily:data': return B.daily ? B.daily.getSnapshot() : null;
      case 'daily:refresh': return B.daily ? B.daily.refresh(true) : null;
      case 'daily:suggest': return suggestForQuery(a.q);
      case 'daily:saved': {
        const map = {};
        for (const s of B.library.all()) {
          if (s.dailyId) map[s.dailyId] = s.id;
        }
        return map;
      }
      case 'daily:save': {
        const existing = B.library.all().find(s => s.dailyId === a.id);
        if (existing) return existing;
        const sp = B.space();
        const url = a.url || 'https://awwwards.com';
        let host = a.host || '';
        if (!host) { try { host = new URL(url).hostname.replace(/^www\./, ''); } catch (_) { host = 'daily'; } }
        const kind = a.cat === 'type' ? 'type' : a.cat === 'pal' ? 'colour' : 'website';
        const payload = {
          dailyId: a.id,
          kind,
          url,
          host,
          title: a.title || 'Daily Pick',
          spaceId: sp.id,
          spaceName: sp.name,
          aiTags: ['Daily', a.by].filter(Boolean)
        };
        if (kind === 'type') {
          payload.type = { family: a.title, weight: (a.th && a.th.fw) || 700, size: '48px' };
        } else if (kind === 'colour') {
          payload.colour = ((a.pal && a.pal[0] && a.pal[0][0]) || '#9EB8D9').toUpperCase();
          payload.palette = a.pal || [];
          payload.title = a.title + ' Palette';
        } else {
          payload.website = {
            styleName: a.cat === 'brand' ? 'Brand Identity' : a.cat === 'dribbble' ? 'Design Shot' : 'Daily Pick',
            category: a.cat === 'brand' ? 'Identity' : a.cat === 'dribbble' ? 'Visual Exploration' : 'Design Showcase'
          };
        }
        const img = a.thumbDataUrl ? nativeImage.createFromDataURL(a.thumbDataUrl) : null;
        const rec = B.library.add(payload, img);
        B.flashSaved(rec);
        B.broadcastInternal('library');
        B.broadcastInternal('daily');
        B.push();
        return rec;
      }
      case 'daily:unsave': {
        const existing = B.library.all().find(s => s.dailyId === a.id || (a.saveId && s.id === a.saveId));
        if (existing) {
          B.library.remove(existing.id);
          B.broadcastInternal('library');
          B.broadcastInternal('daily');
          B.push();
        }
        return true;
      }
      case 'lib:update': {
        const patch = {};
        if (typeof a.title === 'string') patch.title = a.title;
        if (typeof a.note === 'string') patch.note = a.note;
        if (Array.isArray(a.userTags)) patch.userTags = a.userTags;
        if (typeof a.category === 'string' && a.category.trim()) {
          const cur = B.library.get(a.id);
          if (cur && cur.kind === 'website') {
            patch.website = Object.assign({}, cur.website || {}, { category: a.category.trim(), userCategory: true });
          }
        }
        const r = B.library.update(a.id, patch);
        B.broadcastInternal('library');
        return r;
      }
      case 'lib:retag': {
        try {
          return await B.tagSaveWithAi(a.id, { force: true });
        } catch (err) {
          return { ok: false, error: (err && err.message) || 'AI tagging failed.' };
        }
      }
      case 'lib:retag-all': {
        const ai = B.d.settings && B.d.settings.ai;
        if (!ai || !String(ai.apiKey || '').trim()) {
          return { ok: false, error: 'Add an AI API key in Settings → AI & Aura Farming first.' };
        }
        const candidates = B.library.all().filter(s => a.force || !(s.website && s.website.aiTagged) && !(s.aiTags && s.aiTags.length && s.aiSummary));
        let updated = 0, failed = 0, lastError = '';
        for (const item of candidates.slice(0, 40)) {
          try {
            const res = await B.tagSaveWithAi(item.id, { force: !!a.force });
            if (res && res.ok) updated++;
            else { failed++; if (res && res.error) lastError = res.error; }
          } catch (err) {
            failed++;
            lastError = (err && err.message) || 'Failed';
          }
        }
        return { ok: updated > 0 || candidates.length === 0, updated, failed, total: candidates.length, error: lastError };
      }
      case 'lib:css': { const s = B.library.get(a.id); if (s && s.look) { clipboard.writeText(lookToCss(s.look, s.title)); return true; } return false; }
      case 'lib:reveal': return shell.showItemInFolder(B.library.file(a.id, 'shot.png'));
      case 'lib:export': {
        const s = B.library.get(a.id); if (!s) return;
        const svgText = s.illustration && (s.illustration.svgMarkup || (s.illustration.svgDataUri && s.illustration.svgDataUri.startsWith('data:image/svg+xml') ? decodeURIComponent(s.illustration.svgDataUri.split(',')[1] || '') : ''));
        const asSvg = a.format === 'svg' && svgText;
        const ext = asSvg ? 'svg' : 'png';
        const r = await dialog.showSaveDialog(B.win, { defaultPath: (s.title || 'save').replace(/[^\w\- ]+/g, '').slice(0, 60) + '.' + ext });
        if (!r.canceled && r.filePath) {
          if (asSvg) fs.writeFileSync(r.filePath, svgText, 'utf8');
          else if (fs.existsSync(B.library.file(a.id, 'shot.png'))) fs.copyFileSync(B.library.file(a.id, 'shot.png'), r.filePath);
        }
        return true;
      }
      case 'copy': clipboard.writeText(String(a.text || '')); return true;
      case 'hist:query': return B.history.query(a.q, a.limit || 500);
      case 'hist:remove': return B.history.remove(a.url);
      case 'hist:clear': {
        B.history.clear(a.since);
        if (a.cache) for (const s of B.d.spaces) await B.sessionFor(s.id).clearCache();
        return true;
      }
      case 'dl:list': return B.downloads.list().map(d => Object.assign({ exists: d.path ? fs.existsSync(d.path) : false }, d));
      case 'dl:open': { const d = B.downloads.list().find(x => x.id === a.id); if (d) shell.openPath(d.path); return; }
      case 'dl:show': { const d = B.downloads.list().find(x => x.id === a.id); if (d) shell.showItemInFolder(d.path); return; }
      case 'dl:cancel': return B.downloads.cancel(a.id);
      case 'dl:remove': B.downloads.remove(a.id); return;
      case 'dl:clear': B.downloads.clear(); return;
      case 'settings:get': return {
        settings: B.d.settings, ui: B.d.ui, spaces: B.d.spaces, engines: Object.entries(SEARCH).map(([k, v]) => ({ id: k, name: v.name })),
        isDefault: isDefault(), packaged: app.isPackaged, version: app.getVersion(), electron: process.versions.electron, chrome: process.versions.chrome,
        icons: SPACE_ICONS, colours: SPACE_COLOURS, pwOk: B.passwords.ok(), userData: app.getPath('userData')
      };
      case 'settings:set': {
        if (a.settings) {
          if (a.settings.pwRequireAuth === true) lockPw();
          if (a.settings.ai) { B.d.settings.ai = Object.assign({}, B.d.settings.ai, a.settings.ai); delete a.settings.ai; }
          Object.assign(B.d.settings, a.settings);
        }
        if (a.ui) {
          Object.assign(B.d.ui, a.ui);
          if (B.d.ui.toolbar === false && B.d.ui.sidebar === 'icons') B.d.ui.sidebar = 'full';
        }
        B.state.save(); B.layout(); if (a.ui && (a.ui.sidebar !== undefined || a.ui.toolbar !== undefined)) B.syncEdgeWatch(); if (a.ui && (a.ui.theme || a.ui.textSize)) B.broadcastInternal('theme');
        return true;
      }
      case 'ai:test': {
        const ai = Object.assign({}, B.d.settings.ai, a.ai || {});
        try {
          const reply = await askAi({ provider: ai.provider, model: ai.model, apiKey: ai.apiKey, prompt: 'Reply with OK in two words.' });
          return { ok: true, model: ai.model || '', reply };
        } catch (err) {
          return { ok: false, error: err && err.message ? err.message : 'Connection test failed.' };
        }
      }
      case 'ai:models': {
        const ai = Object.assign({}, B.d.settings.ai, a.ai || {});
        return listModels({ provider: ai.provider, apiKey: ai.apiKey });
      }
      case 'space:update': {
        const s = B.space(a.id); if (!s) return;
        ['name', 'icon', 'color', 'tint'].forEach(k => { if (a[k] !== undefined) s[k] = a[k]; });
        B.state.save(); B.layout(); B.broadcastInternal('theme'); buildMenu(); return s;
      }
      case 'default:set': return makeDefault();
      case 'pw:status': return {
        ok: B.passwords.ok(),
        unlocked: B.d.settings.pwRequireAuth === false || isPwUnlocked(),
        count: B.passwords.count(),
        requireAuth: B.d.settings.pwRequireAuth !== false,
        savePasswords: B.d.settings.savePasswords !== false
      };
      case 'pw:unlock': {
        const ok = await ensurePwUnlocked('unlock your saved passwords', { alwaysPrompt: true });
        return { ok, unlocked: ok };
      }
      case 'pw:lock': {
        lockPw();
        return { ok: true, unlocked: false };
      }
      case 'pw:list': {
        if (B.d.settings.pwRequireAuth !== false && !isPwUnlocked()) {
          return { locked: true, count: B.passwords.count(), items: [] };
        }
        return { locked: false, count: B.passwords.count(), items: B.passwords.list() };
      }
      case 'pw:reveal': {
        const ok = await ensurePwUnlocked('reveal your saved password', { alwaysPrompt: true });
        if (!ok) return { ok: false, error: 'Authentication cancelled' };
        return { ok: true, password: B.passwords.reveal(a.id) };
      }
      case 'pw:copy': {
        const ok = await ensurePwUnlocked('copy your saved password', { alwaysPrompt: true });
        if (!ok) return { ok: false, error: 'Authentication cancelled' };
        const pw = B.passwords.reveal(a.id);
        if (!pw) return { ok: false, error: 'Not found' };
        copySecretClipboard(pw);
        return { ok: true };
      }
      case 'pw:remove': {
        const ok = await ensurePwUnlocked('delete your saved password');
        if (!ok) return false;
        B.passwords.remove(a.id);
        return true;
      }
      case 'pw:import': {
        const ok = await ensurePwUnlocked('import saved passwords');
        if (!ok) return 0;
        const r = await dialog.showOpenDialog(B.win, { properties: ['openFile'], filters: [{ name: 'CSV', extensions: ['csv'] }], message: 'Choose a passwords CSV exported from Chrome, 1Password or another manager' });
        if (r.canceled || !r.filePaths[0]) return 0;
        return B.passwords.importCsv(fs.readFileSync(r.filePaths[0], 'utf8'));
      }
      case 'ext:add': {
        const r = await dialog.showOpenDialog(B.win, { properties: ['openDirectory'], message: 'Choose an unpacked Chrome extension folder (it has a manifest.json)' });
        if (r.canceled || !r.filePaths[0]) return null;
        const p = r.filePaths[0];
        if (!fs.existsSync(path.join(p, 'manifest.json'))) return { error: 'That folder has no manifest.json.' };
        if (!B.d.settings.extensions.includes(p)) B.d.settings.extensions.push(p);
        B.state.save();
        for (const ses of B.sessions.values()) { const api = ses.extensions || ses; await api.loadExtension(p, { allowFileAccess: false }).catch(() => {}); }
        return { ok: true };
      }
      case 'ext:install': {
        let filePath = a && a.filePath;
        if (a && a.pickFile) {
          const r = await dialog.showOpenDialog(B.win, {
            properties: ['openFile'],
            filters: [{ name: 'Chrome Extensions', extensions: ['crx', 'zip'] }],
            message: 'Choose a .crx or .zip Chrome extension package'
          });
          if (r.canceled || !r.filePaths[0]) return null;
          filePath = r.filePaths[0];
        }
        try {
          const extensionsRoot = path.join(app.getPath('userData'), 'extensions');
          const res = await installExtension({
            input: a && a.input,
            filePath,
            extensionsRoot,
            chromeVersion: process.versions.chrome || '130.0.0.0'
          });
          if (!B.d.settings.extensions.includes(res.path)) B.d.settings.extensions.push(res.path);
          B.state.save();
          let loadError = null;
          for (const ses of B.sessions.values()) {
            const api = ses.extensions || ses;
            try { await api.loadExtension(res.path, { allowFileAccess: false }); } catch (e) { loadError = e.message; }
          }
          return { ok: true, ...res, loadError };
        } catch (e) {
          return { error: e.message || 'Could not install extension.' };
        }
      }
      case 'ext:list': {
        const ses = B.sessionFor(B.d.active); const api = ses.extensions || ses;
        const loaded = api.getAllExtensions();
        return B.d.settings.extensions.map(p => { const x = loaded.find(l => l.path === p); return { path: p, name: x ? x.name : path.basename(p), version: x ? x.version : '', loaded: !!x }; });
      }
      case 'ext:remove': {
        B.d.settings.extensions = B.d.settings.extensions.filter(p => p !== a.path); B.state.save();
        for (const ses of B.sessions.values()) { const api = ses.extensions || ses; const x = api.getAllExtensions().find(l => l.path === a.path); if (x) api.removeExtension(x.id); }
        const managedRoot = path.join(app.getPath('userData'), 'extensions') + path.sep;
        if (a.path && path.resolve(a.path).startsWith(managedRoot)) {
          fs.rmSync(a.path, { recursive: true, force: true });
        }
        return true;
      }
      case 'clear-site-data': {
        for (const s of B.d.spaces) await B.sessionFor(s.id).clearStorageData();
        return true;
      }
    }
  });

  // Web pages: only the password bridge, keyed by the top frame's real origin.
  ipcMain.handle('web:pw-has', (e) => {
    if (!e.senderFrame || e.senderFrame !== e.sender.mainFrame) return { has: false, count: 0, requireAuth: true };
    const br = browserForWeb(e.sender) || B;
    const origin = e.senderFrame.origin;
    if (!br || !origin || !/^https:/i.test(origin) || !br.passwords.ok()) return { has: false, count: 0, requireAuth: true };
    const count = br.passwords.hasOrigin(origin);
    return { has: count > 0, count, requireAuth: !(br.d.settings && br.d.settings.pwRequireAuth === false) };
  });
  ipcMain.handle('web:pw-get', async (e) => {
    if (!e.senderFrame || e.senderFrame !== e.sender.mainFrame) return [];
    const br = browserForWeb(e.sender) || B;
    const origin = e.senderFrame.origin;
    if (!br || !origin || !/^https:/i.test(origin) || !br.passwords.ok()) return [];
    if (!br.passwords.hasOrigin(origin)) return [];
    const ok = await ensurePwUnlocked('fill your saved password for ' + (hostOf(origin) || origin));
    if (!ok) return [];
    return br.passwords.forOrigin(origin);
  });
  ipcMain.on('web:pw-offer', (e, a) => {
    if (!e.senderFrame || e.senderFrame !== e.sender.mainFrame) return;
    const br = browserForWeb(e.sender) || B;
    const origin = e.senderFrame.origin;
    if (!br || !origin || !/^https:/i.test(origin) || !a || !a.password) return;
    if (br.d.settings && br.d.settings.savePasswords === false) return;
    if (br.passwords.isNever(origin) || br.passwords.has(origin, a.username || '', a.password)) return;
    if (!br.passwords.ok()) return;
    br.flash({ icon: 'key', title: 'Save password?', text: (a.username ? a.username + ' on ' : '') + new URL(origin).hostname, pw: { origin, username: a.username || '', password: a.password } }, 20000);
  });
}

function runAction(action) {
  if (!action) return;
  const [k, ...rest] = action.split(':');
  const v = rest.join(':');
  if (k === 'open') return v.startsWith('aura://') ? openInternal(v.slice(7).split('/')[0], v.split('/').slice(3).join('/')) : B.newTab({ url: v });
  if (k === 'save') return B.save(v);
  if (k === 'space') return B.switchSpace(v);
  if (k === 'ui') { const [key, val] = v.split(':'); return setUi({ [key]: val }); }
  if (action === 'cmd') return shellCmd('cmd');
  if (k === 'undo-save') { v.split(',').filter(Boolean).forEach(id => B.library.remove(id)); B.unflash(); B.broadcastInternal('library'); return; }
  if (k === 'dl-show') { const d = B.downloads.list().find(x => x.id === v); if (d) shell.showItemInFolder(d.path); return; }
  if (k === 'dl-open') { const d = B.downloads.list().find(x => x.id === v); if (d) shell.openPath(d.path); return; }
  if (k === 'cmd') {
    if (v === 'newtab') return B.newTab();
    if (v === 'panel') { B.d.ui.panel = !B.d.ui.panel; B.state.save(); return B.layout(); }
    if (v === 'aura') return B.auraFarm();
    if (v === 'split') return B.toggleSplit();
    if (v === 'newfolder') return B.folderCreate();
    if (v === 'default') return makeDefault();
    if (v === 'newspace' || v === 'cmd' || v === 'saveMenu' || v === 'inspoMenu') return shellCmd(v);
  }
}

// Development only: run steps written to a file, so the app can be tested headless.
function startDriver(file) {
  if (app.isPackaged || process.env.NODE_ENV !== 'development') return;
  global.B = B; global.runAction = runAction; global.shellCmd = shellCmd; global.openInternal = openInternal;
  let pos = 0;
  setInterval(async () => {
    let txt = '';
    try { txt = fs.readFileSync(file, 'utf8'); } catch (e) { return; }
    if (txt.length <= pos) return;
    const chunk = txt.slice(pos); pos = txt.length;
    for (const line of chunk.split('\n').filter(Boolean)) {
      try { const r = await eval('(async () => { return ' + line + ' })()'); fs.appendFileSync(file + '.out', JSON.stringify(r === undefined ? null : r).slice(0, 4000) + '\n'); }
      catch (e) { fs.appendFileSync(file + '.out', 'ERR ' + e.message + '\n'); }
    }
  }, 200);
}

module.exports = {};
