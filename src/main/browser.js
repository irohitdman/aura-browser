// The Aura window: one shell view (sidebar, toolbar, panels) and one view per live tab.
const path = require('path');
const fs = require('fs');
const { BaseWindow, WebContentsView, session, ipcMain, Menu, clipboard, shell, screen, dialog, app, nativeImage } = require('electron');
const { uid, emptySpace, toUrl, SEARCH, classifyExternalAppUrl } = require('./state');
const { tokens, SPACE_COLOURS, SPACE_ICONS } = require('./theme');
const { READ_LOOK, PICK_TYPE, PICK_AREA, PICK_COLOUR, PICK_ILLUSTRATION, PICK_IMAGE, PICK_ELEMENT } = require('./extract');
const { lookToCss, KINDS } = require('./library');
const { classifyWebsite, WEBSITE_CATEGORIES, typefaceProfile, resolveTypefaceProfile, enrichFaces } = require('./typefaces');
const { computeSplitFrames } = require('./split');
const { askAi, buildSelectionPrompt, buildPageSummaryPrompt, DEFAULT_MODELS, classifyAssetWithAi } = require('./ai');
const { PipManager } = require('./pip');

const ROOT = path.join(__dirname, '..', '..');
const SRC = path.join(__dirname, '..');
const SIDEBAR_W = 252, SIDEBAR_OVERLAY_W = 272, STRIP_W = 60, BAR_H = 40, PANEL_W = 340, GAP = 10;
const NEWTAB = 'aura://newtab/';
const INTERNAL_TITLES = { newtab: 'Daily', welcome: 'Welcome', library: 'Library', history: 'History', downloads: 'Downloads', settings: 'Settings', error: 'Page didn’t load' };

class Browser {
  constructor(ctx) {
    Object.assign(this, ctx); // state, library, history, downloads, passwords
    this.d = this.state.data;
    this.tabs = new Map();       // item id -> { view, space, loading, audible, look, find }
    this.sessions = new Map();   // space id -> session
    this.rt = { overlay: false, revealSide: false, revealW: 0, revealBar: false, revealLights: false, flash: null, downloadsActive: 0, focusAddress: 0, aura: null };
    this.pip = new PipManager({
      onFocusTab: (id) => {
        if (id) this.activate(id);
        if (process.platform === 'darwin') app.focus({ steal: true });
        if (this.win && !this.win.isDestroyed()) {
          if (this.win.isMinimized()) this.win.restore();
          if (!this.win.isVisible()) this.win.show();
          this.win.focus();
          this.layout(true);
        }
      },
      onDetachTab: (t) => {
        if (this.win && !this.win.isDestroyed() && t && t.view) {
          try { this.win.contentView.removeChildView(t.view); } catch (_) {}
        }
      },
      onRestoreTab: (t) => {
        if (this.win && !this.win.isDestroyed() && t && t.view && !t.view.webContents.isDestroyed()) {
          this.win.contentView.addChildView(t.view);
          if (this._shellOnTop && this.shell) this.win.contentView.addChildView(this.shell);
          this.layout(true);
          setImmediate(() => this.layout(true));
        }
      }
    });
    this.pushTimer = null;
    this.win = null;
    this._extPending = new Map();
  }

  // ---------- spaces and sessions ----------
  space(id = this.d.active) { return this.d.spaces.find(s => s.id === id); }
  sp(id = this.d.active) { if (!this.d.sp[id]) this.d.sp[id] = emptySpace(); return this.d.sp[id]; }
  theme(spaceId = this.d.active) {
    const mode = this.d.ui.theme === 'system' ? (require('electron').nativeTheme.shouldUseDarkColors ? 'dark' : 'light') : this.d.ui.theme;
    return Object.assign(tokens(this.space(spaceId) || this.d.spaces[0], mode), { textSize: this.d.ui.textSize || 'sleek' });
  }

  sessionFor(spaceId) {
    if (this.sessions.has(spaceId)) return this.sessions.get(spaceId);
    const ses = session.fromPartition('persist:space-' + spaceId);
    this.setupSession(ses);
    this.sessions.set(spaceId, ses);
    return ses;
  }

  setupSession(ses) {
    ses.setUserAgent(app.userAgentFallback);
    ses.setPermissionRequestHandler(async (wc, perm, cb, details) => {
      if (perm === 'fullscreen' || perm === 'clipboard-sanitized-write') return cb(true);
      if (!['media', 'mediaKeySystem', 'clipboard-read'].includes(perm)) return cb(false);
      let origin = '';
      try { origin = new URL((details && details.requestingUrl) || wc.getURL()).origin; } catch (_) {}
      if (!origin || !/^https:/i.test(origin)) return cb(false);
      this.d.settings.permissions = this.d.settings.permissions || {};
      const key = `${origin}:${perm}`;
      if (typeof this.d.settings.permissions[key] === 'boolean') return cb(this.d.settings.permissions[key]);
      const label = perm === 'clipboard-read' ? 'read your clipboard' : 'use your camera/microphone';
      const { response } = await dialog.showMessageBox(this.win, {
        type: 'question',
        buttons: ['Deny', 'Allow'],
        defaultId: 0,
        cancelId: 0,
        title: 'Permission Request',
        message: `${new URL(origin).hostname} wants to ${label}.`
      });
      const allow = response === 1;
      this.d.settings.permissions[key] = allow;
      this.state.save();
      cb(allow);
    });
    this.protocolHandler(ses);
    ses.on('will-download', (_e, item) => {
      const dir = path.resolve(app.getPath('downloads'));
      const rawName = path.basename(item.getFilename() || 'download').replace(/[/\\]/g, '_') || 'download';
      let target = path.resolve(dir, rawName);
      const ext = path.extname(rawName), base = path.basename(rawName, ext);
      for (let i = 1; fs.existsSync(target) && i < 500; i++) target = path.resolve(dir, `${base} (${i})${ext}`);
      if (!target.startsWith(dir + path.sep)) return item.cancel();
      item.setSavePath(target);
      this.rt.downloadsActive++;
      const rec = this.downloads.track(item, (r, done) => {
        if (done) {
          this.rt.downloadsActive = Math.max(0, this.rt.downloadsActive - 1);
          if (r.state === 'completed') {
            this.flash({ icon: 'download', title: 'Downloaded', text: path.basename(r.path), actions: [['Show in Finder', 'dl-show:' + r.id], ['Open', 'dl-open:' + r.id]] }, 8000);
            if (process.platform === 'darwin') app.dock.downloadFinished(r.path);
          }
        }
        this.broadcastInternal('downloads');
        this.push();
      });
      this.flash({ icon: 'download', title: 'Downloading', text: rec.name, actions: [['Downloads', 'open:aura://downloads/']] }, 4000);
    });
    // Extensions the person added in Settings (unpacked Chrome extensions).
    for (const p of this.d.settings.extensions || []) {
      const api = ses.extensions || ses;
      api.loadExtension(p, { allowFileAccess: false }).catch(e => console.warn('extension failed', p, e.message));
    }
  }

  protocolHandler(ses) {
    if (ses.protocol.isProtocolHandled('aura')) return;
    const PAGES_DIR = path.resolve(SRC, 'pages');
    const ASSETS_DIR = path.resolve(ROOT, 'assets');
    const FONTS_DIR = path.resolve(ROOT, 'assets', 'fonts');
    const LIB_DIR = path.resolve(this.library.root);
    ses.protocol.handle('aura', (req) => {
      const u = new URL(req.url);
      let file, allowedRoot;
      const p = decodeURIComponent(u.pathname);
      if (p.split(/[/\\]/).includes('..')) return new Response('no', { status: 403 });
      if (p === '/' || p === '') {
        allowedRoot = PAGES_DIR;
        file = path.resolve(PAGES_DIR, (u.host === 'newtab' ? 'daily' : INTERNAL_TITLES[u.host] ? u.host : 'error') + '.html');
      } else if (p.startsWith('/fonts/')) {
        allowedRoot = FONTS_DIR;
        file = path.resolve(FONTS_DIR, path.basename(p));
      } else if (p.startsWith('/assets/')) {
        allowedRoot = ASSETS_DIR;
        file = path.resolve(ASSETS_DIR, path.basename(p));
      } else if (p.startsWith('/shot/')) {
        const [, , id, name] = p.split('/');
        if (!/^[a-z0-9]+$/i.test(id) || !/^(shot\.png|thumb\.jpg)$/.test(name)) return new Response('no', { status: 404 });
        allowedRoot = LIB_DIR;
        file = path.resolve(this.library.file(id, name));
      } else {
        allowedRoot = PAGES_DIR;
        file = path.resolve(PAGES_DIR, p.replace(/^([/\\])+/, ''));
      }
      if (!file.startsWith(allowedRoot + path.sep)) return new Response('no', { status: 403 });
      try {
        const body = fs.readFileSync(file);
        const ext = path.extname(file);
        const type = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.json': 'application/json' }[ext] || 'application/octet-stream';
        const headers = { 'content-type': type, 'cache-control': 'no-cache' };
        if (ext === '.html') headers['content-security-policy'] = "default-src 'self'; img-src * data: blob: aura:; style-src 'self' 'unsafe-inline'; font-src 'self'; script-src 'self' 'unsafe-inline'";
        return new Response(body, { headers });
      } catch (e) {
        return new Response('Not found', { status: 404 });
      }
    });
  }

  // ---------- window ----------
  open() {
    const b = this.d.bounds || {};
    const displays = screen.getAllDisplays();
    const area = screen.getPrimaryDisplay().workArea;
    const width = Math.max(760, Math.min(b.width || Math.min(1440, area.width), area.width));
    const height = Math.max(480, Math.min(b.height || Math.min(900, area.height), area.height));
    const hasSavedPos = Number.isFinite(b.x) && Number.isFinite(b.y);
    const onScreen = hasSavedPos && displays.some(d => {
      const wa = d.workArea;
      return b.x + width > wa.x + 80 && b.x < wa.x + wa.width - 80 && b.y + height > wa.y + 40 && b.y < wa.y + wa.height - 40;
    });
    const t = this.theme();
    this.win = new BaseWindow({
      width, height,
      ...(onScreen ? { x: b.x, y: b.y } : {}),
      minWidth: 760, minHeight: 480,
      maximizable: true, minimizable: true, fullscreenable: true,
      ...(process.platform === 'darwin' ? { titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 14, y: 12 } } : {}),
      backgroundColor: t.body, title: 'Aura', show: false
    });
    if (process.platform !== 'darwin') this.win.setMenuBarVisibility(false);
    this.shell = new WebContentsView({
      webPreferences: { preload: path.join(SRC, 'preload', 'shell.js'), contextIsolation: true, sandbox: true, nodeIntegration: false }
    });
    this.shell.setBackgroundColor('#00000000');
    this.win.contentView.addChildView(this.shell);
    this._shellOnTop = false;
    let shown = false;
    let showFallbackTimer = null;
    const ensureShown = () => {
      clearTimeout(showFallbackTimer);
      if (shown || !this.win || this.win.isDestroyed()) return;
      shown = true;
      this.push(true);
      this.win.show();
      this.win.focus();
      this.layout(true);
    };
    this.shell.webContents.once('did-finish-load', ensureShown);
    this.shell.webContents.once('did-fail-load', ensureShown);
    this.shell.webContents.loadFile(path.join(SRC, 'shell', 'index.html'));
    this.shell.webContents.on('before-input-event', (e, input) => {
      if (input.type === 'keyDown' && input.key === 'Escape' && !this.rt.overlay && !this.rt.renameFolder && !this.rt.finding && (this.rt.picking || this.d.ui.panel)) {
        e.preventDefault();
        this.closeInspect();
      }
    });
    showFallbackTimer = setTimeout(ensureShown, 1200);
    if (process.argv.includes('--dev')) this.shell.webContents.openDevTools({ mode: 'detach' });

    let saveTimer = null;
    const saveBounds = () => {
      if (this.win.isFullScreen() || this.win.isMaximized()) return;
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        if (this.win && !this.win.isFullScreen() && !this.win.isMaximized()) {
          this.d.bounds = this.win.getBounds();
          this.state.save();
        }
      }, 160);
    };
    this.win.on('resize', () => { this.layout(false); if (this.rt.flash) this.syncToast(); saveBounds(); });
    this.win.on('move', saveBounds);
    this.win.on('show', () => this.layout(true));
    this.win.on('restore', () => this.layout(true));
    this.win.on('maximize', () => this.layout(true));
    this.win.on('unmaximize', () => this.layout(true));
    this.win.on('enter-full-screen', () => this.layout(true));
    this.win.on('leave-full-screen', () => this.layout(true));
    this.win.on('focus', async () => {
      await this.pip.exitOnFocus();
      for (const t of this.tabs.values()) { t._lastBounds = null; t._lastRadius = null; t._lastVisible = null; }
      this.layout(true);
    });
    this.win.on('blur', () => {
      setTimeout(() => {
        const canPip = () => !!(this.win && !this.win.isDestroyed() && !this.win.isFocused() && !this.rt.overlay);
        if (canPip() && this.d.settings.autoPip !== false) {
          this.pip.enterOnBlur(this.tabs, this.sp().activeId, canPip);
        }
      }, 90);
    });
    this.win.on('closed', () => {
      this.pip.exitOnFocus();
      this.win = null;
      this.tabs.clear();
      clearTimeout(showFallbackTimer);
      clearTimeout(this.pushTimer);
      clearTimeout(this.flashTimer);
      clearTimeout(this.revealHideTimer);
      clearTimeout(this._shellTopTimer);
      clearInterval(this.edgeTimer);
      clearInterval(this.revealTimer);
      clearInterval(this.splitDragTimer);
      clearInterval(this.idleTimer);
      if (this.toastView && !this.toastView.webContents.isDestroyed()) {
        try { this.toastView.webContents.close(); } catch (_) {}
      }
      this.toastView = null;
    });

    // Restore: the current tab of the current Space comes back live, the rest wait asleep.
    const cur = this.sp();
    if (!cur.activeId || !this.locate(cur.activeId)) this.newTab({ focus: false, url: !this.d.ui.onboarded ? 'aura://welcome/' : undefined });
    else this.activate(cur.activeId);
    this.layout();
    this.syncEdgeWatch();
    this.idleTimer = setInterval(() => this.sleepIdleTabs(), 60000);
  }

  activeSplit(spaceId = this.d.active) {
    const sp = this.sp(spaceId);
    if (!Array.isArray(sp.split) || sp.split.length !== 2) return null;
    const [a, b] = sp.split;
    if (!a || !b || a === b || !this.locate(a, spaceId) || !this.locate(b, spaceId)) return null;
    return [a, b];
  }

  sidebarWidth() {
    const w = Number(this.d && this.d.ui && this.d.ui.sidebarW);
    return w ? Math.max(200, Math.min(440, Math.round(w))) : SIDEBAR_W;
  }

  // Where the page sits. Panels push the page aside; Split View shows two panes side-by-side.
  frame() {
    const [W, H] = this.win.getContentSize();
    const ui = this.d.ui;
    const fullW = this.sidebarWidth();
    const sideW = ui.sidebar === 'full' ? fullW : ui.sidebar === 'icons' ? STRIP_W : (this.rt.revealSide && ui.toolbar !== false ? fullW : 0);
    const barH = (this.rt.htmlFull || ui.toolbar === false) ? 0 : BAR_H;
    const panelW = ui.panel ? PANEL_W : 0;
    const sp = this.sp();
    const hasSplit = !!this.activeSplit();
    const f = computeSplitFrames({ W, H, sideW, barH, panelW, gap: GAP, ratio: sp.splitRatio, hasSplit });
    return Object.assign({ x: f.left.x, y: f.left.y, width: f.left.width, height: f.left.height, r: f.left.r }, f);
  }

  layoutViews() {
    if (!this.win) return;
    const [W, H] = this.win.getContentSize();
    const isOverlay = !!this.rt.overlay;
    const isRevealOverlay = !!(this.rt.revealSide && this.d.ui.toolbar === false && !isOverlay);
    const keepShellOnTop = isOverlay || isRevealOverlay || !!this._hidingRevealOverlay;
    this.shell.setBounds({ x: 0, y: 0, width: (!isOverlay && keepShellOnTop && !this.d.ui.panel) ? Math.min(W, SIDEBAR_OVERLAY_W + 40) : W, height: H });
    const f = this.frame();
    const cur = this.current();
    const split = this.activeSplit();
    if (split) {
      split.forEach(id => { const l = this.locate(id, this.d.active); if (l) this.ensureView(l.item, this.d.active); });
    }
    const setRect = (tObj, rect) => {
      const view = tObj.view;
      const i = rect.r ? 1 : 0;
      const b = {
        x: Math.round(rect.x + i),
        y: Math.round(rect.y + i),
        width: Math.max(40, Math.round(rect.width - 2 * i)),
        height: Math.max(40, Math.round(rect.height - 2 * i))
      };
      const rad = Math.max(0, rect.r - i);
      const lb = tObj._lastBounds;
      if (!lb || lb.x !== b.x || lb.y !== b.y || lb.width !== b.width || lb.height !== b.height) {
        tObj._lastBounds = b;
        view.setBounds(b);
      }
      if (tObj._lastRadius !== rad) {
        tObj._lastRadius = rad;
        view.setBorderRadius(rad);
      }
    };
    for (const [id, t] of this.tabs) {
      if (this.pip && this.pip.kind === 'video' && this.pip.tab === t) continue;
      let rect = null;
      if (split && id === split[0]) rect = f.left;
      else if (split && id === split[1]) rect = f.right;
      else if (!split && cur && id === cur.id) rect = f.left;
      const vis = !!rect;
      if (t._lastVisible !== vis) {
        t._lastVisible = vis;
        t.view.setVisible(vis);
      }
      if (rect) setRect(t, rect);
    }
    if (keepShellOnTop !== !!this._shellOnTop) {
      if (keepShellOnTop) {
        this.push(true);
        clearTimeout(this._shellTopTimer);
        if (isOverlay) {
          this._shellOnTop = true;
          this.win.contentView.addChildView(this.shell);
        } else {
          this._shellTopTimer = setTimeout(() => {
            if (!this.win || this.win.isDestroyed()) return;
            if (!this.rt.overlay && !(this.rt.revealSide && this.d.ui.toolbar === false)) return;
            this._shellOnTop = true;
            this.win.contentView.addChildView(this.shell);
          }, 24);
        }
      } else {
        clearTimeout(this._shellTopTimer);
        this._shellOnTop = false;
        this.win.contentView.addChildView(this.shell, 0);
      }
    } else if (!keepShellOnTop) {
      const kids = this.win.contentView.children;
      if (kids.length > 1 && kids[0] !== this.shell) {
        this.win.contentView.addChildView(this.shell, 0);
      }
    }
    if (this.rt.flash) this.syncToast();
  }

  layout(immediate) {
    if (!this.win) return;
    this.layoutViews();
    if (process.platform === 'darwin' && this.rt.htmlFull) {
      this.win.setWindowButtonVisibility(false);
    }
    this.push(immediate);
  }

  animateReveal(show) {
    clearInterval(this.revealTimer);
    this.revealTimer = null;
    this.rt.revealSide = show;
    const fullW = this.sidebarWidth();
    const from = typeof this.rt.revealW === 'number' ? this.rt.revealW : (show ? 0 : fullW);
    const to = show ? fullW : 0;
    this.push(true);
    if (from === to) { this.rt.revealW = to; this.layoutViews(); return; }
    const start = Date.now();
    const dur = 210;
    this.revealTimer = setInterval(() => {
      if (!this.win || this.win.isDestroyed()) { clearInterval(this.revealTimer); this.revealTimer = null; return; }
      const p = Math.min(1, (Date.now() - start) / dur);
      const ease = 1 - Math.pow(1 - p, 3);
      this.rt.revealW = Math.round(from + (to - from) * ease);
      this.layoutViews();
      if (p >= 1) {
        clearInterval(this.revealTimer);
        this.revealTimer = null;
        this.rt.revealW = to;
        this.push(true);
      }
    }, 16);
  }

  // Hide mode: point at the left edge to reveal the sidebar; stop polling when not hidden to save CPU/RAM.
  syncEdgeWatch() {
    clearInterval(this.edgeTimer);
    this.edgeTimer = null;
    if (this.d.ui.sidebar !== 'hidden') {
      clearInterval(this.revealTimer);
      this.revealTimer = null;
      if (this.rt.revealSide || this.rt.revealW) { this.rt.revealSide = false; this.rt.revealW = 0; if (!this.rt.overlay) this.rt.still = null; this.layout(true); }
      return;
    }
    let leftAt = 0;
    this.edgeTimer = setInterval(() => {
      if (!this.win || this.win.isMinimized() || !this.win.isVisible()) return;
      if (this.d.ui.sidebar !== 'hidden') { this.syncEdgeWatch(); return; }
      const p = screen.getCursorScreenPoint();
      const b = this.win.getContentBounds();
      const inside = p.x >= b.x - 2 && p.x <= b.x + b.width && p.y >= b.y - 2 && p.y <= b.y + b.height;
      const x = p.x - b.x;
      let side = this.rt.revealSide;
      const hoverW = (this.d.ui.toolbar === false ? SIDEBAR_OVERLAY_W : this.sidebarWidth()) + 24;
      if (inside && x <= 14) { side = true; leftAt = 0; }
      else if (side && (x > hoverW || !inside)) { if (!leftAt) leftAt = Date.now(); if (Date.now() - leftAt > 220) side = false; }
      else leftAt = 0;
      if (this.rt.overlay) return;
      if (side !== this.rt.revealSide) {
        if (!side) this.rt.still = null;
        if (this.d.ui.toolbar === false) {
          clearTimeout(this.revealHideTimer);
          this.rt.revealSide = side;
          if (side) {
            this._hidingRevealOverlay = false;
            this.layout(true);
          } else {
            this._hidingRevealOverlay = true;
            this.push(true);
            this.revealHideTimer = setTimeout(() => {
              this._hidingRevealOverlay = false;
              this.layout(true);
            }, 220);
          }
        } else {
          this.animateReveal(side);
        }
      }
    }, 50);
  }

  // Sleep background tabs idle > 10 minutes to reduce Chromium renderer RAM.
  sleepIdleTabs() {
    if (!this.win) return;
    const now = Date.now();
    const cur = this.current();
    const split = this.activeSplit() || [];
    for (const [id, t] of [...this.tabs.entries()]) {
      if ((cur && id === cur.id) || split.includes(id) || t.audible) continue;
      const l = this.locate(id);
      if (l && l.item && l.item.ts && (now - l.item.ts) > 600000) {
        this.sleep(id);
      }
    }
  }

  setSplitDrag(on) {
    clearInterval(this.splitDragTimer);
    this.splitDragTimer = null;
    const active = !!(on && this.win && this.activeSplit());
    this.rt.splitDragging = active;
    if (!active) {
      if (this.win) { this.state.save(); this.push(true); }
      return;
    }
    this.push(true);
    this.splitDragTimer = setInterval(() => {
      if (!this.win || !this.activeSplit()) { this.setSplitDrag(false); return; }
      const p = screen.getCursorScreenPoint();
      const b = this.win.getContentBounds();
      const f = this.frame();
      if (!f.left || !f.right) return;
      const total = f.left.width + 6 + f.right.width;
      const ratio = Math.max(0.2, Math.min(0.8, (p.x - b.x - f.left.x) / Math.max(100, total)));
      const sp = this.sp();
      if (Math.abs((sp.splitRatio || 0.5) - ratio) > 0.002) {
        sp.splitRatio = ratio;
        this.layout(true);
      }
    }, 16);
  }

  setSideDrag(on) {
    clearInterval(this.sideDragTimer);
    this.sideDragTimer = null;
    const active = !!(on && this.win && this.d.ui.sidebar === 'full');
    this.rt.sideDragging = active;
    if (!active) {
      if (this.win) { this.state.save(); this.push(true); }
      return;
    }
    this.push(true);
    this.sideDragTimer = setInterval(() => {
      if (!this.win || this.d.ui.sidebar !== 'full') { this.setSideDrag(false); return; }
      const p = screen.getCursorScreenPoint();
      const b = this.win.getContentBounds();
      const maxW = Math.min(440, Math.max(220, b.width - (this.d.ui.panel ? PANEL_W : 0) - 320));
      const w = Math.round(Math.max(200, Math.min(maxW, p.x - b.x)));
      if (this.d.ui.sidebarW !== w) {
        this.d.ui.sidebarW = w;
        this.layout(true);
      }
    }, 16);
  }

  resetSidebarWidth() {
    this.d.ui.sidebarW = SIDEBAR_W;
    this.state.save();
    this.layout(true);
  }

  // ---------- items: pins, folders, Today ----------
  locate(id, spaceId) {
    const spaces = spaceId ? [spaceId] : Object.keys(this.d.sp);
    for (const s of spaces) {
      const sp = this.d.sp[s];
      if (!sp) continue;
      let i = sp.pins.findIndex(x => x.id === id);
      if (i >= 0) return { space: s, list: sp.pins, index: i, item: sp.pins[i], where: 'pins' };
      i = sp.today.findIndex(x => x.id === id);
      if (i >= 0) return { space: s, list: sp.today, index: i, item: sp.today[i], where: 'today' };
      for (const f of sp.folders) {
        i = f.items.findIndex(x => x.id === id);
        if (i >= 0) return { space: s, list: f.items, index: i, item: f.items[i], where: 'folder', folder: f };
      }
    }
    return null;
  }
  current() { const id = this.sp().activeId; const l = id && this.locate(id, this.d.active); return l ? l.item : null; }
  currentTab() { const c = this.current(); return c ? this.tabs.get(c.id) : null; }
  orderedItems(spaceId = this.d.active) {
    const sp = this.sp(spaceId);
    const out = [...sp.pins];
    sp.folders.forEach(f => out.push(...f.items));
    out.push(...sp.today);
    return out;
  }

  newTab({ url, focus = true, after, background, openerId } = {}) {
    const item = { id: uid('t'), url: url || NEWTAB, title: url ? url.replace(/^https?:\/\/(www\.)?/, '') : 'Daily', fav: null, ts: Date.now(), ...(openerId ? { openerId } : {}) };
    const sp = this.sp();
    if (after) {
      const l = this.locate(after, this.d.active);
      if (l && l.where === 'today') sp.today.splice(l.index + 1, 0, item); else sp.today.push(item);
    } else sp.today.push(item);
    if (background) this.ensureView(item, this.d.active);
    else this.activate(item.id);
    if (focus && !url) this.rt.focusDaily = Date.now();
    this.state.save();
    return item;
  }

  ensureView(item, spaceId) {
    let t = this.tabs.get(item.id);
    if (t) return t;
    const view = new WebContentsView({
      webPreferences: {
        session: this.sessionFor(spaceId), preload: path.join(SRC, 'preload', 'web.js'),
        contextIsolation: true, sandbox: true, nodeIntegration: false, scrollBounce: true, spellcheck: true
      }
    });
    view.setBackgroundColor(/^aura:/.test(item.url) ? this.theme(spaceId).body : '#FFFFFF');
    view.webContents.setAudioMuted(false);
    view.setVisible(false);
    if (this._shellOnTop) this.win.contentView.addChildView(view, 0);
    else this.win.contentView.addChildView(view);
    t = { view, id: item.id, space: spaceId, loading: false, audible: false, look: null, find: null };
    this.tabs.set(item.id, t);
    this.wire(t);
    view.webContents.loadURL(item.url).catch(() => {});
    return t;
  }

  wire(t) {
    const wc = t.view.webContents;
    const item = () => { const l = this.locate(t.id); return l && l.item; };
    const isCur = () => { const c = this.current(); return c && c.id === t.id; };
    wc.on('page-title-updated', (_e, title) => { const it = item(); if (it) { it.title = title; this.history.title(wc.getURL(), title); this.state.save(); this.push(); } });
    wc.on('page-favicon-updated', (_e, favs) => { const it = item(); if (it && favs && favs.length) { it.fav = favs.find(f => /\.(png|svg|ico)/i.test(f)) || favs[0]; this.state.save(); this.push(); } });
    wc.on('did-start-loading', () => { t.loading = true; this.push(); });
    wc.on('did-stop-loading', () => { t.loading = false; this.push(); });
    const nav = (_e, url) => {
      const it = item();
      if (it) {
        it.url = url;
        const internal = url.match(/^aura:\/\/([a-z]+)/);
        if (internal) { it.title = INTERNAL_TITLES[internal[1]] || it.title; it.fav = null; }
        this.state.save();
      }
      t.look = null; t.find = null;
      if (this.d.settings.keepHistory) this.history.add({ url, title: wc.getTitle(), space: t.space });
      this.push();
    };
    wc.on('did-navigate', nav);
    const rearmPick = () => {
      // Hover-to-inspect stays off by default until the user explicitly clicks Point at element.
    };
    wc.on('did-navigate-in-page', (_e, url, isMain) => {
      if (isMain) {
        const it = item();
        if (it) { it.url = url; this.state.save(); }
        if (/^(https?|file):/.test(url)) setTimeout(() => this.readLook(t).catch(() => {}), 500);
        rearmPick(200);
        this.push();
      }
    });
    wc.on('dom-ready', () => {
      if (this.currentTab() === t) {
        this.rt.picking = false;
        this.rt.pickedCode = null;
      }
      rearmPick(150);
    });
    wc.on('did-finish-load', () => {
      const url = wc.getURL();
      if (/^(https?|file|aura):/.test(url)) {
        setTimeout(() => this.readLook(t).catch(() => {}), 350);
        if (/^(https?|file):/.test(url)) {
          setTimeout(() => { if (!t.look) this.readLook(t).catch(() => {}); }, 1500);
        }
      }
      rearmPick(400);
    });
    wc.on('did-fail-load', (_e, code, desc, url, isMain) => {
      if (!isMain || code === -3 || code === -27 || code === -302) return;
      wc.loadURL('aura://error/?code=' + code + '&desc=' + encodeURIComponent(desc) + '&url=' + encodeURIComponent(url)).catch(() => {});
    });
    this.attachExternalProtocolHandlers(wc, () => this.win);
    wc.on('audio-state-changed', (e) => { t.audible = e.audible; this.push(); });
    wc.on('found-in-page', (_e, r) => { if (t.find) { t.find.matches = r.matches; t.find.active = r.activeMatchOrdinal; this.push(); } });
    wc.on('render-process-gone', () => { t.crashed = true; this.push(); });
    wc.on('enter-html-full-screen', () => { this.rt.htmlFull = true; this.preFull = { ...this.d.ui }; this.d.ui.sidebar = 'hidden'; this.d.ui.panel = false; this.layout(); });
    wc.on('leave-html-full-screen', () => {
      this.rt.htmlFull = false;
      if (this.preFull) Object.assign(this.d.ui, this.preFull);
      if (process.platform === 'darwin' && this.win) this.win.setWindowButtonVisibility(true);
      this.layout();
    });
    wc.setWindowOpenHandler(({ url, disposition, features }) => {
      const ext = classifyExternalAppUrl(url);
      if (ext.ok) {
        const src = !wc.isDestroyed() ? wc.getURL() : '';
        setImmediate(() => this.openExternalApp(ext.url, src, this.win));
        return { action: 'deny' };
      }
      const hasDims = /\b(width|height)\s*=/i.test(features || '');
      const isAuthPopup = disposition === 'new-window' && hasDims && (/^about:blank$/i.test(url) || /(accounts\.google|appleid\.apple|login\.|oauth|auth|signin|sso|saml|authorize|checkout)/i.test(url));
      if (isAuthPopup && (/^https?:/i.test(url) || /^about:blank$/i.test(url))) {
        // Sign-in / checkout popups keep their opener.
        return {
          action: 'allow',
          overrideBrowserWindowOptions: {
            width: 520, height: 680, autoHideMenuBar: true, backgroundColor: '#FFFFFF',
            webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true }
          }
        };
      }
      if (/^(https?|aura):/i.test(url)) {
        this.newTab({ url, after: t.id, openerId: t.id, background: disposition === 'background-tab' });
      }
      return { action: 'deny' };
    });
    wc.on('did-create-window', (childWin) => {
      if (!childWin || childWin.isDestroyed()) return;
      const cwc = childWin.webContents;
      this.attachExternalProtocolHandlers(cwc, () => childWin);
      cwc.setWindowOpenHandler(({ url }) => {
        const ext = classifyExternalAppUrl(url);
        if (ext.ok) {
          const src = !cwc.isDestroyed() ? cwc.getURL() : '';
          setImmediate(() => this.openExternalApp(ext.url, src, childWin));
          return { action: 'deny' };
        }
        if (/^https?:/i.test(url)) {
          this.newTab({ url, after: t.id, openerId: t.id });
          if (this.win && !this.win.isDestroyed()) this.win.focus();
        }
        return { action: 'deny' };
      });
      cwc.on('context-menu', () => {
        const u = cwc.getURL();
        const tmpl = [
          {
            label: 'Open in Aura Tab',
            enabled: /^https?:/i.test(u),
            click: () => {
              this.newTab({ url: u, after: t.id, openerId: t.id });
              if (this.win && !this.win.isDestroyed()) this.win.focus();
              if (!childWin.isDestroyed()) childWin.close();
            }
          },
          { label: 'Copy Page Address', enabled: /^https?:/i.test(u), click: () => clipboard.writeText(u) },
          { type: 'separator' },
          { label: 'Back', enabled: cwc.navigationHistory.canGoBack(), click: () => cwc.navigationHistory.goBack() },
          { label: 'Reload', click: () => cwc.reload() }
        ];
        Menu.buildFromTemplate(tmpl).popup({ window: childWin });
      });
    });
    wc.on('context-menu', (_e, p) => this.pageMenu(t, p));
    wc.on('zoom-changed', (_e, dir) => { const z = wc.getZoomLevel() + (dir === 'in' ? 0.5 : -0.5); wc.setZoomLevel(Math.max(-5, Math.min(5, z))); this.push(); });
    wc.on('focus', () => {
      const sp = this.sp(t.space);
      if (sp.split && sp.split.includes(t.id) && sp.activeId !== t.id) { sp.activeId = t.id; this.push(); }
    });
    wc.on('before-input-event', (e, input) => {
      if (input.type === 'keyDown' && input.key === 'Escape' && !this.rt.htmlFull && (this.rt.picking || (this.d.ui.panel && this.d.ui.panelMode !== 'aura'))) {
        e.preventDefault();
        this.closeInspect();
      }
    });
  }

  canGoBack(item, wc) {
    if (wc && wc.navigationHistory.canGoBack()) return true;
    return !!(item && item.openerId && this.locate(item.openerId));
  }

  goBack() {
    const t = this.currentTab();
    const cur = this.current();
    if (!t || !cur) return;
    const wc = t.view.webContents;
    if (wc.navigationHistory.canGoBack()) {
      wc.navigationHistory.goBack();
    } else if (cur.openerId && this.locate(cur.openerId)) {
      this.activate(cur.openerId);
    }
  }

  activate(id) {
    const l = this.locate(id);
    if (!l) return;
    if (l.space !== this.d.active) this.d.active = l.space;
    const sp = this.sp(l.space);
    if (sp.split && !sp.split.includes(id)) {
      const idx = sp.split[1] === sp.activeId ? 1 : 0;
      sp.split[idx] = id;
    }
    sp.activeId = id;
    l.item.ts = Date.now();
    const t = this.ensureView(l.item, l.space);
    this.rt.flashTab = null;
    this.layout(true);
    if (!this.rt.overlay && !(this.rt.revealSide && this.d.ui.toolbar === false)) t.view.webContents.focus();
    this.state.save();
  }

  toggleSplit() {
    const sp = this.sp();
    if (this.activeSplit()) {
      sp.split = null;
      this.state.save();
      this.layout();
      return;
    }
    const cur = this.current();
    if (!cur) return;
    const items = this.orderedItems().filter(x => x.id !== cur.id);
    const other = items[0] || this.newTab({ focus: false });
    if (other && other.id !== cur.id) {
      sp.split = [cur.id, other.id];
      sp.activeId = cur.id;
      this.state.save();
      this.layout();
      if (this.rt.picking) this.cancelPick();
    }
  }

  openInSplit(id) {
    const cur = this.current();
    if (!cur || !id || cur.id === id || !this.locate(id, this.d.active)) return;
    const sp = this.sp();
    sp.split = [cur.id, id];
    sp.activeId = id;
    this.state.save();
    this.layout();
  }

  setSplitRatio(ratio) {
    const sp = this.sp();
    sp.splitRatio = Math.max(0.2, Math.min(0.8, Number(ratio) || 0.5));
    this.state.save();
    this.layout();
  }

  closeTab(id) {
    id = id || (this.current() && this.current().id);
    const l = this.locate(id);
    if (!l) return;
    const t = this.tabs.get(id);
    const sp = this.sp(l.space);
    const wasCurrent = sp.activeId === id;
    let splitSibling = null;
    if (sp.split && sp.split.includes(id)) {
      splitSibling = sp.split.find(x => x !== id) || null;
      sp.split = null;
    }
    if (t) {
      if (this.pip && this.pip.tab === t) this.pip.exitOnFocus();
      this.win.contentView.removeChildView(t.view); t.view.webContents.close(); this.tabs.delete(id);
    }
    if (l.where === 'today') {
      l.list.splice(l.index, 1);
      if (!/^aura:\/\/newtab/.test(l.item.url)) { this.d.closed.unshift({ ...l.item, space: l.space }); this.d.closed.length = Math.min(this.d.closed.length, 30); }
    }
    if (wasCurrent) {
      let next = splitSibling && this.locate(splitSibling, l.space) ? this.locate(splitSibling, l.space).item : null;
      if (!next && l.where === 'today') next = sp.today[Math.min(l.index, sp.today.length - 1)];
      if (!next) next = [...sp.today].sort((a, b) => b.ts - a.ts)[0];
      if (!next) next = this.orderedItems(l.space).find(i => this.tabs.has(i.id));
      sp.activeId = null;
      if (next) this.activate(next.id); else this.newTab({ focus: false });
    }
    this.state.save();
    this.layout();
  }

  reopenClosed() {
    const it = this.d.closed.shift();
    if (!it) return;
    if (it.space && it.space !== this.d.active && this.space(it.space)) this.switchSpace(it.space);
    this.newTab({ url: it.url });
  }

  sleep(id) {
    const t = this.tabs.get(id);
    if (!t) return;
    if (this.pip && this.pip.tab === t) return;
    const wasCur = this.current() && this.current().id === id;
    this.win.contentView.removeChildView(t.view); t.view.webContents.close(); this.tabs.delete(id);
    if (wasCur) {
      const sp = this.sp();
      const next = [...sp.today].sort((a, b) => b.ts - a.ts).find(i => i.id !== id);
      sp.activeId = null;
      if (next) this.activate(next.id); else this.newTab({ focus: false });
    }
    this.layout();
  }

  move(id, to) {
    // to: { where: 'pins'|'today'|'folder', folderId, index }
    const l = this.locate(id, this.d.active);
    if (!l) return;
    l.list.splice(l.index, 1);
    const sp = this.sp();
    let list = to.where === 'pins' ? sp.pins : to.where === 'folder' ? (sp.folders.find(f => f.id === to.folderId) || {}).items : sp.today;
    if (!list) list = sp.today;
    let i = to.index == null ? list.length : to.index;
    if (list === l.list && to.index != null && l.index < to.index) i--;
    i = Math.max(0, Math.min(list.length, i));
    list.splice(i, 0, l.item);
    if (to.where === 'folder') { const f = sp.folders.find(x => x.id === to.folderId); if (f) f.open = true; }
    this.state.save(); this.push();
  }

  moveToSpace(id, spaceId) {
    const l = this.locate(id);
    if (!l || l.space === spaceId) return;
    const t = this.tabs.get(id);
    if (t) {
      if (this.pip && this.pip.tab === t) this.pip.exitOnFocus();
      this.win.contentView.removeChildView(t.view); t.view.webContents.close(); this.tabs.delete(id);
    }
    l.list.splice(l.index, 1);
    this.sp(spaceId).today.push(l.item);
    if (this.sp(l.space).activeId === id) { this.sp(l.space).activeId = null; }
    this.switchSpace(spaceId);
    this.activate(id);
  }

  switchSpace(id) {
    if (!this.space(id)) return;
    this.d.active = id;
    const sp = this.sp(id);
    if (sp.activeId && this.locate(sp.activeId, id)) this.activate(sp.activeId);
    else { sp.activeId = null; this.newTab({ focus: false }); }
    const t = this.theme();
    this.win.setBackgroundColor(t.body);
    this.shell.setBackgroundColor('#00000000');
    this.broadcastInternal('theme');
    this.state.save();
    this.layout();
  }

  attachExternalProtocolHandlers(targetWc, getWin) {
    const handle = (e, url) => {
      const ext = classifyExternalAppUrl(url);
      if (!ext.ok) return false;
      e.preventDefault();
      const src = !targetWc.isDestroyed() ? targetWc.getURL() : '';
      setImmediate(() => this.openExternalApp(ext.url, src, typeof getWin === 'function' ? getWin() : this.win));
      return true;
    };
    targetWc.on('will-navigate', handle);
    targetWc.on('will-redirect', handle);
  }

  async openExternalApp(rawUrl, sourceUrl, parentWin) {
    const ext = classifyExternalAppUrl(rawUrl);
    if (!ext.ok) return false;
    const now = Date.now();
    const prev = this._extPending.get(ext.url) || 0;
    if (now - prev < 2500) return false;
    this._extPending.set(ext.url, now);
    if (this._extPending.size > 20) {
      for (const [k, ts] of this._extPending) { if (now - ts > 10000) this._extPending.delete(k); }
    }

    let appName = '';
    if (typeof app.getApplicationInfoForProtocol === 'function') {
      try {
        const info = await app.getApplicationInfoForProtocol(ext.url);
        appName = (info && info.name ? String(info.name).replace(/\.app$/i, '') : '').trim();
      } catch (_) {
        this.flash({ icon: 'ext', title: 'No app installed', text: `Nothing is set up to open ${ext.scheme.replace(':', '')} links.` }, 5000);
        return false;
      }
    }
    if (!appName) appName = ext.scheme.replace(':', '').replace(/^./, c => c.toUpperCase());

    let sourceHost = '';
    try {
      const u = new URL(sourceUrl || '');
      if (/^https?:$/i.test(u.protocol)) sourceHost = u.hostname;
    } catch (_) {}

    const map = (this.d.settings && this.d.settings.externalApps) || {};
    const allowKey = `${sourceHost || '*'}|${ext.scheme}`;
    if (!map[allowKey]) {
      const hostWin = (parentWin && !parentWin.isDestroyed()) ? parentWin : ((this.win && !this.win.isDestroyed()) ? this.win : null);
      if (!hostWin) return false;
      const opts = {
        type: 'question',
        buttons: ['Cancel', `Open ${appName}`],
        defaultId: 1,
        cancelId: 0,
        title: `Open ${appName}?`,
        message: sourceHost ? `${sourceHost} wants to open ${appName}.` : `Open link in ${appName}?`,
        detail: `Redirects via ${ext.scheme}// to hand off your session cleanly.`
      };
      if (sourceHost) {
        opts.checkboxLabel = `Always allow ${sourceHost} to open ${appName}`;
        opts.checkboxChecked = false;
      }
      const res = await dialog.showMessageBox(hostWin, opts);
      if (res.response !== 1) return false;
      if (sourceHost && res.checkboxChecked) {
        this.d.settings.externalApps = Object.assign({}, this.d.settings.externalApps, { [allowKey]: true });
        this.state.save();
      }
    }

    try {
      await shell.openExternal(ext.url);
      this.flash({ icon: 'ext', title: `Opened ${appName}`, text: sourceHost ? `Sent redirect from ${sourceHost}` : 'Handed off to desktop app' }, 3500);
      return true;
    } catch (_) {
      return false;
    }
  }

  // ---------- navigation ----------
  navigate(input, opts = {}) {
    const ext = classifyExternalAppUrl(input);
    if (ext.ok) {
      const curTab = this.currentTab();
      const src = curTab && !curTab.view.webContents.isDestroyed() ? curTab.view.webContents.getURL() : '';
      this.openExternalApp(ext.url, src, this.win);
      return;
    }
    const url = toUrl(input, this.d.settings.search);
    if (!url) return;
    const cur = this.current();
    if (opts.newTab || !cur) return this.newTab({ url });
    const t = this.ensureView(cur, this.d.active);
    cur.url = url;
    t.view.webContents.loadURL(url).catch(() => {});
    t.view.webContents.focus();
    this.push();
  }
  wc() { const t = this.currentTab(); return t && t.view.webContents; }

  // ---------- page look ----------
  async readLook(t) {
    const wc = t.view.webContents;
    const url = !wc.isDestroyed() ? wc.getURL() : '';
    if (!url || !/^(https?|file|aura):/.test(url)) return null;
    try {
      const look = await wc.executeJavaScript(READ_LOOK, false);
      if (wc.isDestroyed() || wc.getURL() !== url) return null;
      if (look && (!look.colours || !look.colours.length) && /^aura:/.test(url)) {
        const th = this.theme(t.space);
        look.colours = [
          { hex: th.body, role: 'Ground' },
          { hex: th.ink, role: 'Ink' },
          { hex: th.accent, role: 'Accent' },
          { hex: th.plate, role: 'Surface' }
        ];
      }
      if (look && Array.isArray(look.faces)) {
        look.faces = await enrichFaces(look.faces);
      }
      t.look = look;
      if (this.currentTab() === t) this.push();
      return look;
    } catch (_) {
      return null;
    }
  }

  async cancelPick() {
    this.pickSeq = (this.pickSeq || 0) + 1;
    this.rt.picking = false;
    this.unflash();
    const t = this.currentTab();
    if (t && !t.view.webContents.isDestroyed()) {
      const wc = t.view.webContents;
      const dbg = wc.debugger;
      if (dbg && dbg.isAttached()) {
        await dbg.sendCommand('Overlay.setInspectMode', { mode: 'none', highlightConfig: {} }).catch(() => {});
        if (t._inspectHandler) { dbg.removeListener('message', t._inspectHandler); t._inspectHandler = null; }
        try { dbg.detach(); } catch (_) {}
      }
      await wc.executeJavaScript('window.__auraCancelPick && window.__auraCancelPick()', false).catch(() => {});
    }
    this.push(true);
  }

  async closeInspect() {
    await this.cancelPick();
    this.d.ui.panel = false;
    this.rt.pickedCode = null;
    this.state.save();
    this.layout(true);
  }

  async pickElement(targetMode) {
    const t = this.currentTab();
    if (!t || t.view.webContents.isDestroyed()) return;
    if (this.rt.picking) await this.cancelPick();
    const seq = (this.pickSeq = (this.pickSeq || 0) + 1);
    const wc = t.view.webContents;
    this.rt.picking = true;
    this.push(true);
    this.flash({ icon: 'area', title: 'Point and click any section to inspect', text: 'Esc to cancel', bottom: true }, 3500);
    wc.focus();

    const inspectHighlight = {
      showInfo: true,
      showStyles: true,
      contentColor: { r: 111, g: 168, b: 220, a: 0.66 },
      paddingColor: { r: 147, g: 196, b: 125, a: 0.55 },
      borderColor: { r: 255, g: 229, b: 153, a: 0.66 },
      marginColor: { r: 246, g: 178, b: 107, a: 0.66 }
    };

    try {
      const dbg = wc.debugger;
      if (!dbg.isAttached()) dbg.attach('1.3');
      await dbg.sendCommand('DOM.enable');
      await dbg.sendCommand('Overlay.enable');
      if (t._inspectHandler) dbg.removeListener('message', t._inspectHandler);
      t._inspectHandler = async (_event, method, params) => {
        if (seq !== this.pickSeq) return;
        if (method === 'Overlay.inspectModeCanceled') {
          await this.closeInspect();
          return;
        }
        if (method === 'Overlay.inspectNodeRequested' && params && params.backendNodeId) {
          try {
            const { object } = await dbg.sendCommand('DOM.resolveNode', { backendNodeId: params.backendNodeId });
            if (object && object.objectId) {
              const res = await dbg.sendCommand('Runtime.callFunctionOn', {
                objectId: object.objectId,
                returnByValue: true,
                functionDeclaration: `function () {
                  const el = this;
                  if (!el || el.nodeType !== 1) return null;
                  const r = el.getBoundingClientRect();
                  const cs = getComputedStyle(el);
                  const toHex = (c) => {
                    const m = c && c.match(/rgba?\\(([^)]+)\\)/);
                    if (!m) return null;
                    const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
                    if (p.length < 3 || p.slice(0, 3).some(v => !Number.isFinite(v))) return null;
                    if (p.length > 3 && p[3] < 0.15) return null;
                    return '#' + p.slice(0, 3).map(v => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
                  };
                  const labelOf = (n) => {
                    let s = n.tagName.toLowerCase();
                    if (n.id) s += '#' + n.id;
                    if (typeof n.className === 'string' && n.className.trim()) s += '.' + n.className.trim().split(/\\s+/).slice(0, 2).join('.');
                    return s;
                  };
                  const areaColors = [], seenC = new Set();
                  const addC = (hex, role) => { if (hex && !seenC.has(hex)) { seenC.add(hex); areaColors.push({ hex, role }); } };
                  const areaFonts = [], seenF = new Set();
                  const nodes = [el, ...el.querySelectorAll('*')].slice(0, 60);
                  for (const nd of nodes) {
                    const ncs = getComputedStyle(nd);
                    addC(toHex(ncs.backgroundColor), nd === el ? 'Area background' : 'Surface');
                    addC(toHex(ncs.color), 'Text');
                    if (parseFloat(ncs.borderTopWidth) > 0) addC(toHex(ncs.borderTopColor), 'Border');
                    const fam = (ncs.fontFamily || '').split(',')[0].replace(/["']/g, '').trim();
                    const fk = fam + '|' + ncs.fontWeight + '|' + Math.round(parseFloat(ncs.fontSize));
                    if (fam && !seenF.has(fk) && areaFonts.length < 4) {
                      seenF.add(fk);
                      areaFonts.push({
                        family: fam, stack: ncs.fontFamily, weight: ncs.fontWeight,
                        size: Math.round(parseFloat(ncs.fontSize)) + 'px',
                        lineHeight: ncs.lineHeight, letterSpacing: ncs.letterSpacing,
                        role: nd === el ? 'Element' : (/^H[1-3]$/.test(nd.tagName) ? 'Heading' : 'Text'),
                        licence: 'Pointed area'
                      });
                    }
                  }
                  return {
                    selector: labelOf(el),
                    tag: el.tagName.toLowerCase(),
                    width: Math.round(r.width),
                    height: Math.round(r.height),
                    html: (el.outerHTML || '').replace(/\\s+/g, ' ').slice(0, 1200),
                    areaColors: areaColors.slice(0, 6),
                    areaFonts,
                    styles: {
                      display: cs.display,
                      fontFamily: cs.fontFamily.split(',')[0].replace(/["']/g, ''),
                      fontSize: cs.fontSize,
                      color: cs.color,
                      background: cs.backgroundColor,
                      padding: cs.padding,
                      borderRadius: cs.borderRadius
                    }
                  };
                }`
              });
              const picked = res && res.result && res.result.value;
              if (picked && seq === this.pickSeq) {
                if (Array.isArray(picked.areaFonts) && picked.areaFonts.length) {
                  picked.areaFonts = await enrichFaces(picked.areaFonts);
                }
                this.rt.pickedCode = picked;
                this.d.ui.panel = true;
                this.d.ui.panelMode = targetMode === 'code' ? 'code' : 'look';
                this.state.save();
                this.layout();
              }
            }
          } catch (_) {}
          if (seq === this.pickSeq && this.d.ui.panel && this.d.ui.panelMode !== 'aura' && dbg.isAttached()) {
            await dbg.sendCommand('Overlay.setInspectMode', { mode: 'searchForNode', highlightConfig: inspectHighlight }).catch(() => {});
          }
        }
      };
      dbg.on('message', t._inspectHandler);
      await dbg.sendCommand('Overlay.setInspectMode', { mode: 'searchForNode', highlightConfig: inspectHighlight });
      return;
    } catch (_) {
      // Fallback to JS overlay if debugger attach is unavailable.
    }

    const picked = await wc.executeJavaScript(PICK_ELEMENT, true).catch(err => { console.error('[pickElement]', err && err.message); return null; });
    if (seq !== this.pickSeq) return;
    this.rt.picking = false;
    this.unflash();
    if (!picked) { this.push(true); return; }
    if (Array.isArray(picked.areaFonts) && picked.areaFonts.length) {
      picked.areaFonts = await enrichFaces(picked.areaFonts);
    }
    this.rt.pickedCode = picked;
    this.d.ui.panel = true;
    this.d.ui.panelMode = targetMode === 'code' ? 'code' : 'look';
    this.state.save();
    this.layout();
  }

  async save(kind) {
    const t = this.currentTab();
    const cur = this.current();
    if (!t || !cur) return;
    const wc = t.view.webContents;
    const url = wc.getURL();
    if (!/^https?:/.test(url)) { this.flash({ icon: 'info', title: 'Nothing to save here', text: 'Open a website first.' }, 3000); return; }
    const sp = this.space();
    const base = { url, title: wc.getTitle() || cur.title, host: new URL(url).hostname.replace(/^www\./, ''), spaceId: sp.id, spaceName: sp.name, fav: cur.fav };
    try {
      if (kind === 'website' || kind === 'look') {
        const look = await this.readLook(t).catch(() => t.look);
        const image = await wc.capturePage();
        const website = classifyWebsite({ url, host: base.host, title: base.title, description: look && look.description, look, madeBy: look && look.madeBy });
        const rec = this.library.add(Object.assign(base, { kind: 'website', look, website }), image);
        this.flashSaved(rec);
        void this.tagSaveWithAi(rec).catch(() => {});
      } else if (kind === 'page' || kind === 'area') {
        if (kind === 'page') {
          const look = t.look || await this.readLook(t).catch(() => null);
          const image = await wc.capturePage();
          const areaMeta = { uiPattern: 'Full Page', regions: ['full page'], textSample: (look && look.signals && look.signals.textSample) ? look.signals.textSample.slice(0, 220) : '', aspect: 'portrait' };
          const rec = this.library.add(Object.assign(base, { kind: 'area', fullPage: true, areaMeta, look }), image);
          this.flashSaved(rec);
          void this.tagSaveWithAi(rec).catch(() => {});
        } else {
          this.unflash();
          wc.focus();
          const rect = await wc.executeJavaScript(PICK_AREA, true);
          if (!rect) return;
          await new Promise(r => setTimeout(r, 60));
          const capRect = {
            x: Math.max(0, Math.round(rect.x)),
            y: Math.max(0, Math.round(rect.y)),
            width: Math.max(8, Math.round(rect.width)),
            height: Math.max(8, Math.round(rect.height))
          };
          const image = await wc.capturePage(capRect);
          const look = t.look || await this.readLook(t).catch(() => null);
          const areaMeta = Object.assign({ uiPattern: 'UI Capture', regions: [], textSample: '', aspect: 'balanced' }, rect.areaMeta || {});
          const areaTitle = (areaMeta.uiPattern && areaMeta.uiPattern !== 'UI Capture')
            ? `${areaMeta.uiPattern} — ${base.host}`
            : base.title;
          const rec = this.library.add(Object.assign(base, { kind: 'area', title: areaTitle, rect: capRect, areaMeta, look }), image);
          this.flashSaved(rec);
          void this.tagSaveWithAi(rec).catch(() => {});
        }
      } else if (kind === 'image') {
        this.flash({ icon: 'image', title: 'Click an image or visual', text: 'Photo or graphic. Esc to stop' }, 0);
        wc.focus();
        const item = await wc.executeJavaScript(PICK_IMAGE, true);
        this.unflash();
        if (!item) return;
        await new Promise(r => setTimeout(r, 60));
        const r = item.rect;
        const image = await wc.capturePage({ x: Math.round(r.x), y: Math.round(r.y), width: Math.max(16, Math.round(r.width)), height: Math.max(16, Math.round(r.height)) });
        const look = t.look || await this.readLook(t).catch(() => null);
        const imgTitle = item.alt || item.caption || ('Image — ' + base.host);
        const rec = this.library.add(Object.assign(base, {
          kind: 'image',
          title: imgTitle,
          look,
          image: { src: item.src, alt: item.alt, caption: item.caption || '', aspect: item.aspect || '', format: item.format || '', width: item.width, height: item.height },
          aiTags: [...new Set([item.format || 'photo', item.aspect || '', (look && look.style && look.style.name) || '', base.host.split('.')[0]].filter(Boolean))]
        }), image);
        this.flashSaved(rec);
        void this.tagSaveWithAi(rec).catch(() => {});
      } else if (kind === 'type') {
        const look = await this.readLook(t).catch(() => t.look);
        const faces = (look && Array.isArray(look.faces)) ? look.faces : [];
        if (faces.length && this.shell && !this.shell.webContents.isDestroyed()) {
          this.rt.typeChoices = { tabId: t.id, faces, base, look };
          this.shell.webContents.focus();
          this.shell.webContents.send('cmd', 'typeMenu', { faces, host: base.host });
          return;
        }
        await this.pickTypeFromPage();
        return;
      } else if (kind === 'colour') {
        wc.focus();
        const hex = await wc.executeJavaScript(PICK_COLOUR, true);
        if (!hex) return;
        const up = hex.toUpperCase();
        clipboard.writeText(up);
        const look = t.look || await this.readLook(t).catch(() => null);
        let cssVar = '';
        if (look && look.vars) {
          const hit = Object.entries(look.vars).find(([, val]) => String(val || '').trim().toUpperCase() === up);
          if (hit) cssVar = hit[0];
        }
        const img = nativeImage.createFromBuffer(solidPng(up));
        const rec = this.library.add(Object.assign(base, {
          kind: 'colour',
          colour: up,
          cssVar,
          title: cssVar ? `${up} (${cssVar})` : `${up} from ${base.host}`
        }), img);
        this.flashSaved(rec, 'Copied ' + up + (cssVar ? ' · ' + cssVar : ''));
      } else if (kind === 'illustration') {
        this.flash({ icon: 'sparkles', title: 'Click an illustration or visual', text: 'SVG, artwork or 3D scene. Esc to stop' }, 0);
        wc.focus();
        const item = await wc.executeJavaScript(PICK_ILLUSTRATION, true);
        this.unflash();
        if (!item) return;
        await new Promise(r => setTimeout(r, 60));
        const r = item.rect;
        const image = await wc.capturePage({ x: Math.round(r.x), y: Math.round(r.y), width: Math.max(16, Math.round(r.width)), height: Math.max(16, Math.round(r.height)) });
        const look = t.look || await this.readLook(t).catch(() => null);
        const illMeta = {
          style: item.style || ((look && look.illustration && look.illustration.style) || 'Visual Artwork'),
          medium: item.medium || ((look && look.illustration && look.illustration.medium) || 'Visual'),
          how: item.how || ((look && look.illustration && look.illustration.how) || ''),
          caption: item.caption || '',
          aspect: item.aspect || '',
          width: item.width,
          height: item.height,
          src: item.src || '',
          svgMarkup: item.svgMarkup || '',
          svgDataUri: item.svgMarkup ? ('data:image/svg+xml;utf8,' + encodeURIComponent(item.svgMarkup)) : ''
        };
        const aiTags = [...new Set([illMeta.style, illMeta.medium, illMeta.aspect, (look && look.style && look.style.name) || ''].filter(Boolean))];
        const title = (illMeta.caption || illMeta.style || item.medium || 'Illustration') + (illMeta.caption ? '' : ' — ' + base.host);
        const rec = this.library.add(Object.assign(base, { kind: 'illustration', title, look, illustration: illMeta, aiTags, rect: r }), image);
        this.flashSaved(rec);
        void this.tagSaveWithAi(rec).catch(() => {});
      }
    } catch (e) {
      console.error('save failed', e);
      this.flash({ icon: 'info', title: 'Couldn’t save', text: e.message.slice(0, 80) }, 4000);
    }
    this.broadcastInternal('library');
  }

  _toastCollectionsMeta(saveIds, saveKind) {
    const ids = (Array.isArray(saveIds) ? saveIds : [saveIds]).filter(Boolean);
    const saves = ids.map(id => this.library.get(id)).filter(Boolean);
    const assigned = new Set();
    if (saves.length) {
      const sets = saves.map(s => new Set(s.collectionIds || []));
      for (const cid of sets[0]) {
        if (sets.every(st => st.has(cid))) assigned.add(cid);
      }
    }
    return {
      saveIds: ids,
      saveKind: saveKind || (saves[0] && saves[0].kind) || '',
      collections: this.library.collections(),
      assignedCollectionIds: [...assigned]
    };
  }

  flashSaved(rec, extra) {
    const what = { website: 'Website saved', illustration: 'Illustration saved', image: 'Image saved', page: 'Page saved', look: 'This look saved', area: 'Area saved', type: 'Typeface saved', colour: 'Color saved' }[rec.kind] || 'Saved';
    const look = rec.look || {};
    const { describeColour } = require('./library');
    const bits = [];
    if (look.colours && look.colours.length) {
      bits.push(look.dark ? 'dark' : 'light');
      const acc = look.colours.find(c => c.role === 'Accent');
      if (acc) bits.push(describeColour(acc.hex).filter(w => !['light', 'dark', 'bright', 'vivid', 'deep', 'pastel'].includes(w))[0] + ' accent');
    }
    if (rec.type) bits.push(rec.type.family + ' ' + rec.type.weight);
    else if (look.faces && look.faces[0]) bits.push(look.faces[0].family);
    if (look.values && look.values.motion && look.values.motion !== 'Still') bits.push(look.values.motion);
    bits.push(rec.host);
    const words = bits.filter(Boolean).join(', ');
    this.flash(Object.assign({
      icon: 'check',
      title: what,
      text: extra || words,
      actions: [['Library', 'open:aura://library/#' + rec.kind + ':' + rec.id], ['Undo', 'undo-save:' + rec.id]],
      saved: true
    }, this._toastCollectionsMeta([rec.id], rec.kind)), 7000);
  }
  async pickTypeFromPage() {
    const t = this.currentTab();
    const cur = this.current();
    if (!t || !cur) return;
    const wc = t.view.webContents;
    const url = wc.getURL();
    if (!/^https?:/.test(url)) return;
    const sp = this.space();
    const base = { url, title: wc.getTitle() || cur.title, host: new URL(url).hostname.replace(/^www\./, ''), spaceId: sp.id, spaceName: sp.name, fav: cur.fav };
    try {
      this.flash({ icon: 'type', title: 'Click any text', text: 'to save its typeface. Esc to stop' }, 0);
      wc.focus();
      const type = await wc.executeJavaScript(PICK_TYPE, true);
      this.unflash();
      if (!type) return;
      const r = type.rect;
      const image = await wc.capturePage({ x: Math.round(r.x), y: Math.round(r.y), width: Math.max(10, Math.round(r.width)), height: Math.max(10, Math.round(r.height)) });
      const look = t.look || await this.readLook(t).catch(() => null);
      const typeMeta = await resolveTypefaceProfile(type);
      const rec = this.library.add(Object.assign(base, { kind: 'type', type, typeMeta, title: typeMeta.family || type.family, look }), image);
      this.flashSaved(rec);
      this.broadcastInternal('library');
      void this.tagSaveWithAi(rec).catch(() => {});
    } catch (e) {
      this.unflash();
    }
  }

  async saveTypes(families = []) {
    const ctx = this.rt.typeChoices;
    this.rt.typeChoices = null;
    const t = this.currentTab();
    if (!ctx || !t || !Array.isArray(families) || !families.length) return;
    const want = new Set(families);
    const chosen = ctx.faces.filter(f => want.has(f.family));
    if (!chosen.length) return;
    const wc = t.view.webContents;
    const image = await wc.capturePage().catch(() => null);
    const saved = [];
    for (const face of chosen) {
      const type = {
        family: face.family,
        stack: face.stack,
        weight: face.weight,
        size: face.size,
        style: 'normal',
        sample: face.sample || '',
        url: face.url || '',
        sourceUrl: face.sourceUrl || ''
      };
      const typeMeta = await resolveTypefaceProfile(type);
      const rec = this.library.add(Object.assign({}, ctx.base, {
        kind: 'type',
        type,
        typeMeta,
        title: typeMeta.family || face.family,
        look: ctx.look
      }), image);
      saved.push(rec);
      void this.tagSaveWithAi(rec).catch(() => {});
    }
    this.broadcastInternal('library');
    if (saved.length === 1) {
      this.flashSaved(saved[0]);
    } else if (saved.length > 1) {
      const ids = saved.map(r => r.id);
      this.flash(Object.assign({
        icon: 'check',
        title: `${saved.length} typefaces saved`,
        text: saved.map(r => r.title).join(', '),
        actions: [['Library', 'open:aura://library/#type:' + ids[0]], ['Undo', 'undo-save:' + ids.join(',')]],
        saved: true
      }, this._toastCollectionsMeta(ids, 'type')), 7000);
    }
  }

  _readSavePreviewDataUrl(id) {
    try {
      const thumbPath = this.library.file(id, 'thumb.jpg');
      if (fs.existsSync(thumbPath)) {
        return 'data:image/jpeg;base64,' + fs.readFileSync(thumbPath).toString('base64');
      }
      const shotPath = this.library.file(id, 'shot.png');
      if (fs.existsSync(shotPath)) {
        const img = nativeImage.createFromPath(shotPath);
        if (!img.isEmpty()) {
          const w = Math.min(720, img.getSize().width || 720);
          return 'data:image/jpeg;base64,' + img.resize({ width: w, quality: 'good' }).toJPEG(80).toString('base64');
        }
      }
    } catch (_) {}
    return '';
  }

  async tagSaveWithAi(recOrId, { force = false } = {}) {
    const rec = typeof recOrId === 'string' ? this.library.get(recOrId) : recOrId;
    if (!rec) return { ok: false, error: 'Saved item not found.' };
    const ai = this.d.settings && this.d.settings.ai;
    if (!ai || !String(ai.apiKey || '').trim()) {
      return { ok: false, error: 'Add an AI API key in Settings → AI & Aura Farming to enable AI tagging.' };
    }
    const imageDataUrl = this._readSavePreviewDataUrl(rec.id);
    const customCats = Array.isArray(this.d.settings && this.d.settings.customCategories) ? this.d.settings.customCategories : [];
    const res = await classifyAssetWithAi({
      aiConfig: ai,
      save: rec,
      imageDataUrl,
      categories: [...new Set([...WEBSITE_CATEGORIES, ...customCats])]
    });
    const latest = this.library.get(rec.id);
    if (!latest) return { ok: false, error: 'Saved item was removed.' };
    const patch = {};
    if (latest.kind === 'website') {
      const nextWeb = Object.assign({}, latest.website || {}, {
        aiTagged: true,
        tags: [...new Set([...(res.tags || []), ...((latest.website && latest.website.tags) || [])])].slice(0, 14)
      });
      if (res.category && (!(latest.website && latest.website.userCategory) || force)) {
        nextWeb.category = res.category;
        if (force) nextWeb.userCategory = false;
      }
      if (res.styleName) nextWeb.styleName = res.styleName;
      if (res.madeBy) nextWeb.madeBy = res.madeBy;
      if (res.summary) nextWeb.aiSummary = res.summary;
      patch.website = nextWeb;
      if (res.tags && res.tags.length) patch.aiTags = res.tags;
    } else {
      if (res.tags && res.tags.length) patch.aiTags = res.tags;
      if (res.summary) patch.aiSummary = res.summary;
      if (latest.kind === 'type') {
        const aiTm = res.typeMeta || {};
        const nextTm = Object.assign({}, latest.typeMeta || {});
        if (res.tags && res.tags.length) nextTm.tags = [...new Set([...res.tags, ...(nextTm.tags || [])])].slice(0, 12);
        if (res.summary) nextTm.usage = res.summary;
        if (aiTm.classification) nextTm.classification = aiTm.classification;
        if (aiTm.creator && (!nextTm.creator || /Independent Foundry/i.test(nextTm.creator))) nextTm.creator = aiTm.creator;
        if (aiTm.year && (!nextTm.year || /^Web release$/i.test(nextTm.year))) nextTm.year = aiTm.year;
        if (aiTm.whereToFind && (!nextTm.whereToFind || nextTm.whereToFind === 'Web Font Search')) nextTm.whereToFind = aiTm.whereToFind;
        if (typeof aiTm.free === 'boolean' && nextTm.whereToFind === 'Web Font Search') nextTm.free = aiTm.free;
        if (aiTm.pairings && aiTm.pairings.length) nextTm.pairings = aiTm.pairings;
        if (aiTm.freeAlternatives && aiTm.freeAlternatives.length) nextTm.freeAlternatives = aiTm.freeAlternatives;
        patch.typeMeta = nextTm;
      }
      if (latest.kind === 'illustration' && (res.styleName || res.summary)) {
        patch.illustration = Object.assign({}, latest.illustration || {}, {
          style: res.styleName || (latest.illustration && latest.illustration.style) || '',
          how: res.summary || (latest.illustration && latest.illustration.how) || ''
        });
      }
      if (res.title && (!latest.title || /^(Image|Area|Screenshot)\s*—/i.test(latest.title))) {
        patch.title = res.title;
      }
    }
    const updated = this.library.update(rec.id, patch);
    this.broadcastInternal('library');
    return { ok: true, save: updated };
  }

  refreshToastCollections() {
    if (!this.rt.flash || !Array.isArray(this.rt.flash.saveIds) || !this.rt.flash.saveIds.length) return null;
    Object.assign(this.rt.flash, this._toastCollectionsMeta(this.rt.flash.saveIds, this.rt.flash.saveKind));
    this.syncToast();
    return this.rt.flash;
  }

  setToastDrawerOpen(open) {
    this.rt.toastDrawerOpen = !!open;
    clearTimeout(this.flashTimer);
    if (!open && this.rt.flash) {
      this.flashTimer = setTimeout(() => {
        if (!this.rt.toastDrawerOpen) { this.rt.flash = null; this.syncToast(); this.push(); }
      }, 4500);
      const t = this.currentTab();
      if (t && !this.rt.overlay && !t.view.webContents.isDestroyed()) t.view.webContents.focus();
    }
    this.syncToast();
    if (open && this.toastView && !this.toastView.webContents.isDestroyed()) {
      this.toastView.webContents.focus();
    }
  }

  syncToast() {
    if (!this.win || this.win.isDestroyed()) return;
    const show = !!(this.rt.flash && !this.rt.overlay && (!this.d.ui.toolbar || this.rt.flash.saved || this.rt.flash.bottom));
    if (!show) {
      if (this.toastView) {
        try { this.win.contentView.removeChildView(this.toastView); } catch (_) {}
      }
      return;
    }
    const [W, H] = this.win.getContentSize();
    const tw = Math.min(620, Math.max(360, W - 32));
    const th = this.rt.toastDrawerOpen ? Math.min(316, Math.max(120, H - 24)) : 84;
    const tx = Math.round((W - tw) / 2);
    const ty = Math.max(12, H - th);
    if (!this.toastView || this.toastView.webContents.isDestroyed()) {
      this.toastView = new WebContentsView({
        webPreferences: {
          preload: path.join(__dirname, '..', 'preload', 'toast.js'),
          contextIsolation: true,
          sandbox: true,
          nodeIntegration: false
        }
      });
      this.toastView.setBackgroundColor('#00000000');
      this.toastView.webContents.loadFile(path.join(__dirname, '..', 'pages', 'toast.html'));
      this.toastView.webContents.once('did-finish-load', () => {
        if (!this.toastView || this.toastView.webContents.isDestroyed() || !this.rt.flash) return;
        this.toastView.webContents.send('toast', this.rt.flash);
      });
    } else {
      this.toastView.webContents.send('toast', this.rt.flash);
    }
    try {
      this.win.contentView.addChildView(this.toastView);
      this.toastView.setBounds({ x: tx, y: ty, width: tw, height: th });
    } catch (_) {}
  }

  flash(f, ms) {
    clearTimeout(this.flashTimer);
    this.rt.toastDrawerOpen = false;
    this.rt.flash = Object.assign({ at: Date.now() }, f);
    if (ms) this.flashTimer = setTimeout(() => { if (!this.rt.toastDrawerOpen) { this.rt.flash = null; this.syncToast(); this.push(); } }, ms);
    this.syncToast();
    this.push();
  }
  unflash() { clearTimeout(this.flashTimer); this.rt.toastDrawerOpen = false; this.rt.flash = null; this.syncToast(); this.push(); }

  // ---------- menus ----------
  tabMenu(id) {
    const l = this.locate(id, this.d.active);
    if (!l) return;
    const sp = this.sp();
    const live = this.tabs.has(id);
    const tmpl = [
      { label: l.where === 'pins' ? 'Unpin' : 'Pin', click: () => this.move(id, { where: l.where === 'pins' ? 'today' : 'pins' }) },
      { label: 'Move to folder', submenu: sp.folders.length ? sp.folders.map(f => ({ label: f.name, click: () => this.move(id, { where: 'folder', folderId: f.id }) })).concat([{ type: 'separator' }, { label: 'New folder…', click: () => { const f = this.folderCreate(); this.move(id, { where: 'folder', folderId: f.id }); } }]) : [{ label: 'New folder', click: () => { const f = this.folderCreate(); this.move(id, { where: 'folder', folderId: f.id }); } }] },
      { label: 'Move to Space', submenu: this.d.spaces.filter(s => s.id !== this.d.active).map(s => ({ label: s.name, click: () => this.moveToSpace(id, s.id) })) },
      { type: 'separator' },
      { label: 'Copy address', click: () => clipboard.writeText(l.item.url) },
      { label: 'Duplicate', click: () => this.newTab({ url: l.item.url, after: id }) },
      { label: 'Open in Split View', enabled: !this.current() || this.current().id !== id, click: () => this.openInSplit(id) },
      { label: 'Reload', enabled: live, click: () => this.tabs.get(id) && this.tabs.get(id).view.webContents.reload() },
      { type: 'separator' },
      l.where === 'today' ? { label: 'Close tab', click: () => this.closeTab(id) } : { label: 'Put to sleep', enabled: live, click: () => this.sleep(id) },
      l.where !== 'today' ? { label: 'Remove', click: () => { this.sleep(id); const k = this.locate(id); if (k) { k.list.splice(k.index, 1); this.state.save(); this.push(); } } } : null,
      l.where === 'today' ? { label: 'Close tabs below', click: () => { const ids = sp.today.slice(l.index + 1).map(i => i.id); ids.forEach(x => this.closeTab(x)); } } : null
    ].filter(Boolean);
    Menu.buildFromTemplate(tmpl).popup({ window: this.win });
  }

  pageMenu(t, p) {
    const wc = t.view.webContents;
    const items = [];
    if (p.linkURL) {
      items.push({ label: 'Open link in new tab', click: () => this.newTab({ url: p.linkURL, after: t.id, background: true }) });
      const others = this.d.spaces.filter(s => s.id !== t.space);
      if (others.length) items.push({ label: 'Open link in Space', submenu: others.map(s => ({ label: s.name, click: () => { this.switchSpace(s.id); this.newTab({ url: p.linkURL }); } })) });
      items.push({ label: 'Copy link', click: () => clipboard.writeText(p.linkURL) }, { type: 'separator' });
    }
    if (p.hasImageContents && p.srcURL) {
      items.push({ label: 'Open image in new tab', click: () => this.newTab({ url: p.srcURL, after: t.id }) });
      items.push({ label: 'Copy image', click: () => wc.copyImageAt(p.x, p.y) });
      items.push({ label: 'Save image…', click: () => wc.downloadURL(p.srcURL) }, { type: 'separator' });
    }
    if (p.selectionText) {
      const q = p.selectionText.trim().slice(0, 200);
      items.push({ label: 'Copy', role: 'copy' });
      items.push({ label: 'Explain with Aura', click: () => this.auraSelection('explain', p.selectionText) });
      items.push({ label: 'Summarize with Aura', click: () => this.auraSelection('summarize', p.selectionText) });
      items.push({ label: 'Translate with Aura', click: () => this.auraSelection('translate', p.selectionText) });
      items.push({ type: 'separator' });
      items.push({ label: `Search for “${q.length > 30 ? q.slice(0, 30) + '…' : q}”`, click: () => this.newTab({ url: toUrl(q, this.d.settings.search), after: t.id }) }, { type: 'separator' });
    }
    if (p.isEditable) {
      if (p.misspelledWord && p.dictionarySuggestions.length) {
        p.dictionarySuggestions.slice(0, 4).forEach(s => items.push({ label: s, click: () => wc.replaceMisspelling(s) }));
        items.push({ type: 'separator' });
      }
      items.push({ role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }, { type: 'separator' });
    }
    if (!p.linkURL && !p.selectionText && !p.isEditable) {
      const loc = this.locate(t.id);
      items.push({ label: 'Back', enabled: this.canGoBack(loc && loc.item, wc), click: () => this.goBack() });
      items.push({ label: 'Forward', enabled: wc.navigationHistory.canGoForward(), click: () => wc.navigationHistory.goForward() });
      items.push({ label: 'Reload', click: () => wc.reload() }, { type: 'separator' });
      items.push({ label: 'Save to Library…', accelerator: 'CmdOrCtrl+S', click: () => this.win && this.shell && this.shell.webContents.send('cmd', 'saveMenu') });
      items.push({ label: 'Save website', click: () => this.save('website') });
      items.push({ label: 'Save illustration', click: () => this.save('illustration') });
      items.push({ label: 'Save image', click: () => this.save('image') });
      items.push({ label: 'Save an area', click: () => this.save('area') });
      items.push({ label: 'Save a typeface', click: () => this.save('type') }, { type: 'separator' });
    }
    items.push({ label: 'Inspect', click: () => { wc.inspectElement(p.x, p.y); } });
    Menu.buildFromTemplate(items).popup({ window: this.win });
  }

  folderCreate(name) {
    const f = { id: uid('f'), name: name || 'New folder', open: true, items: [] };
    this.sp().folders.push(f);
    this.rt.renameFolder = f.id;
    this.state.save(); this.push();
    return f;
  }

  // ---------- AI: Aura Farming & selection ----------
  auraClear() {
    const cur = this.current();
    this.rt.aura = { loading: false, mode: 'qa', title: (cur && cur.title) || 'Aura Farming', url: (cur && cur.url) || '', messages: [], error: '' };
    this.push(true);
  }

  async auraFarm(question = '', opts = {}) {
    const t = this.currentTab();
    const cur = this.current();
    this.d.ui.panel = true;
    this.d.ui.panelMode = 'aura';
    const ai = this.d.settings.ai || {};
    const prev = (this.rt.aura && Array.isArray(this.rt.aura.messages)) ? [...this.rt.aura.messages] : [];
    let cleanQ = String(question || '').trim();
    let messages = prev;

    if (opts && opts.retry && messages.length) {
      if (messages[messages.length - 1].role === 'assistant') messages.pop();
      const lastUser = [...messages].reverse().find(m => m.role === 'user');
      cleanQ = lastUser ? String(lastUser.question || '').trim() : cleanQ;
    } else {
      const displayQ = cleanQ || 'Summarize this page';
      messages.push({ id: 'u_' + Date.now(), role: 'user', text: displayQ, question: cleanQ, ts: Date.now() });
    }

    const priorTurns = messages.slice(0, -1);
    const activeModel = ai.model || DEFAULT_MODELS[ai.provider || 'gemini'] || DEFAULT_MODELS.gemini;
    this.rt.aura = {
      loading: true,
      mode: cleanQ ? 'qa' : 'summary',
      title: (cur && cur.title) || 'Page summary',
      url: (cur && cur.url) || '',
      model: activeModel,
      messages,
      question: cleanQ,
      result: '',
      error: ''
    };
    this.state.save();
    this.layout();
    this.push(true);
    try {
      let pageText = '';
      if (t && !t.view.webContents.isDestroyed()) {
        pageText = await t.view.webContents.executeJavaScript('document.body ? document.body.innerText.slice(0, 12000) : ""', false).catch(() => '');
      }
      const { system, prompt } = buildPageSummaryPrompt(cur && cur.title, cur && cur.url, pageText || (cur && cur.url) || '', cleanQ, priorTurns);
      const result = await askAi({ provider: ai.provider, model: activeModel, apiKey: ai.apiKey, system, prompt });
      const nextMsgs = [...messages, { id: 'a_' + Date.now(), role: 'assistant', text: result, model: activeModel, ts: Date.now() }];
      this.rt.aura = Object.assign({}, this.rt.aura, { loading: false, messages: nextMsgs, result, error: '' });
    } catch (e) {
      const errMsg = e.message || 'AI request failed';
      const nextMsgs = [...messages, { id: 'a_' + Date.now(), role: 'assistant', text: '', error: errMsg, model: activeModel, ts: Date.now() }];
      this.rt.aura = Object.assign({}, this.rt.aura, { loading: false, messages: nextMsgs, error: errMsg });
    }
    this.push(true);
  }

  async auraSelection(action, selectedText) {
    const clean = String(selectedText || '').trim();
    if (!clean) return;
    const cur = this.current();
    this.d.ui.panel = true;
    this.d.ui.panelMode = 'aura';
    const ai = this.d.settings.ai || {};
    const label = { explain: 'Explain', summarize: 'Summarize', translate: 'Translate' }[action] || 'Explain';
    const prev = (this.rt.aura && Array.isArray(this.rt.aura.messages)) ? [...this.rt.aura.messages] : [];
    const snippet = clean.slice(0, 140) + (clean.length > 140 ? '…' : '');
    const messages = [...prev, { id: 'u_' + Date.now(), role: 'user', text: `${label}: "${snippet}"`, question: `${label}: ${clean}`, ts: Date.now() }];
    const activeModel = ai.model || DEFAULT_MODELS[ai.provider || 'gemini'] || DEFAULT_MODELS.gemini;
    this.rt.aura = {
      loading: true,
      mode: action,
      title: label + ' selection',
      url: (cur && cur.url) || '',
      model: activeModel,
      messages,
      text: clean.slice(0, 400),
      result: '',
      error: ''
    };
    this.state.save();
    this.layout();
    this.push(true);
    try {
      const { system, prompt } = buildSelectionPrompt(action, clean, ai.translateTo || 'English');
      const result = await askAi({ provider: ai.provider, model: activeModel, apiKey: ai.apiKey, system, prompt });
      const nextMsgs = [...messages, { id: 'a_' + Date.now(), role: 'assistant', text: result, model: activeModel, ts: Date.now() }];
      this.rt.aura = Object.assign({}, this.rt.aura, { loading: false, messages: nextMsgs, result, error: '' });
    } catch (e) {
      const errMsg = e.message || 'AI request failed';
      const nextMsgs = [...messages, { id: 'a_' + Date.now(), role: 'assistant', text: '', error: errMsg, model: activeModel, ts: Date.now() }];
      this.rt.aura = Object.assign({}, this.rt.aura, { loading: false, messages: nextMsgs, error: errMsg });
    }
    this.push(true);
  }

  // ---------- popovers ----------
  // Popovers float directly over the live page with a subtle shell dim scrim.
  async overlay(on) {
    if (on === this.rt.overlay) return;
    const t = this.currentTab();
    this.rt.still = null;
    this.rt.overlay = on;
    this.syncToast();
    this.layout(true);
    if (on) this.shell.webContents.focus();
    else if (t && !t.view.webContents.isDestroyed()) t.view.webContents.focus();
  }

  // ---------- state to the shell ----------
  push(now) {
    if (!this.win || !this.shell) return;
    clearTimeout(this.pushTimer);
    const send = () => { if (this.shell && !this.shell.webContents.isDestroyed()) this.shell.webContents.send('state', this.snapshot()); };
    if (now) send(); else this.pushTimer = setTimeout(send, 16);
  }

  snapshot() {
    const sp = this.sp();
    const cur = this.current();
    const ct = this.currentTab();
    const wc = ct && ct.view.webContents;
    const dec = (it) => {
      const t = this.tabs.get(it.id);
      return { id: it.id, url: it.url, title: it.title || it.url, fav: it.fav, live: !!t, loading: !!(t && t.loading), audible: !!(t && t.audible), on: cur && cur.id === it.id };
    };
    const f = this.win ? this.frame() : null;
    return {
      platform: process.platform,
      spaces: this.d.spaces, active: this.d.active,
      pins: sp.pins.map(dec), folders: sp.folders.map(x => ({ id: x.id, name: x.name, open: x.open, items: x.items.map(dec) })), today: sp.today.map(dec),
      split: this.activeSplit(), splitRatio: sp.splitRatio || 0.5,
      ui: this.d.ui, settings: { search: this.d.settings.search, searchName: (SEARCH[this.d.settings.search] || SEARCH.google).name, aiConfigured: !!(this.d.settings.ai && this.d.settings.ai.apiKey) },
      theme: this.theme(), frame: f, full: this.win && this.win.isFullScreen(),
      rt: { overlay: this.rt.overlay, still: this.rt.overlay ? this.rt.still : null, revealSide: this.rt.revealSide, hidingReveal: !!this._hidingRevealOverlay, revealBar: this.rt.revealBar, revealLights: this.rt.revealLights, flash: this.rt.flash, downloads: this.rt.downloadsActive, renameFolder: this.rt.renameFolder, focusDaily: this.rt.focusDaily, aura: this.rt.aura, splitDragging: !!this.rt.splitDragging, picking: !!this.rt.picking, pickedCode: this.rt.pickedCode || null },
      page: cur ? {
        id: cur.id, url: wc ? wc.getURL() || cur.url : cur.url, title: cur.title,
        back: this.canGoBack(cur, wc), fwd: !!(wc && wc.navigationHistory.canGoForward()),
        loading: !!(ct && ct.loading), look: ct ? ct.look : null, find: ct ? ct.find : null,
        zoom: wc ? Math.round(Math.pow(1.2, wc.getZoomLevel()) * 100) : 100, crashed: !!(ct && ct.crashed),
        secure: /^https:/.test(cur.url),
        savedLook: !!(wc && this.library.all().some(x => (x.kind === 'website' || x.kind === 'look') && x.url === wc.getURL()))
      } : null,
      icons: SPACE_ICONS, colours: Object.keys(SPACE_COLOURS), saves: this.library.all().length
    };
  }

  broadcastInternal(what) {
    for (const t of this.tabs.values()) {
      const wc = t.view.webContents;
      if (!wc.isDestroyed() && /^aura:/.test(wc.getURL())) wc.send('aura:changed', what);
    }
  }

  // ---------- command bar search ----------
  commandResults(q) {
    const s = String(q || '').trim();
    const low = s.toLowerCase();
    const out = [];
    if (s) {
      const url = toUrl(s, this.d.settings.search);
      const isSearch = url && url.startsWith((SEARCH[this.d.settings.search] || SEARCH.google).url.split('%s')[0]);
      const histMatches = this.history.suggest(s, 12);
      // Promote top domain match from history (e.g. typing "youtube" -> youtube.com/ at top)
      if (isSearch && !/[\s./:]/.test(s)) {
        const hostScore = (u) => {
          try {
            const p = new URL(u);
            const h = p.hostname.replace(/^www\./, '').toLowerCase();
            if (!h.startsWith(low)) return 9999;
            return (p.pathname === '/' && !p.search ? 0 : 100) + h.length + p.pathname.length;
          } catch (_) { return 9999; }
        };
        const bestHist = histMatches
          .map(h => ({ h, sc: hostScore(h.url) }))
          .filter(x => x.sc < 9999)
          .sort((a, b) => a.sc - b.sc)[0];
        if (bestHist) {
          let bestOrigin = bestHist.h.url;
          try {
            const uo = new URL(bestHist.h.url);
            if (uo.pathname === '/' && !uo.search) bestOrigin = uo.href;
            else bestOrigin = uo.origin + '/';
          } catch (_) {}
          const cleanHost = bestOrigin.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
          out.push({ group: 'Go', kind: 'url', title: cleanHost, sub: 'Open ' + cleanHost + ' · From history', url: bestOrigin });
        }
      }
      out.push({ group: 'Go', kind: isSearch ? 'search' : 'url', title: isSearch ? s : url.replace(/^https?:\/\//, ''), sub: isSearch ? 'Search ' + (SEARCH[this.d.settings.search] || SEARCH.google).name : 'Open address', url });
    }
    // Open tabs in this Space
    const tabs = this.orderedItems().filter(it => !low || (it.title || '').toLowerCase().includes(low) || (it.url || '').toLowerCase().includes(low)).slice(0, s ? 5 : 6);
    tabs.forEach(it => out.push({ group: 'Tabs', kind: 'tab', id: it.id, title: it.title || it.url, sub: (it.url || '').replace(/^https?:\/\/(www\.)?/, '').slice(0, 70), fav: it.fav }));
    // Saves, described in words (and matching collections)
    const cols = s ? this.library.collections().filter(c => c.name.toLowerCase().includes(low)).slice(0, 2) : [];
    cols.forEach(c => out.push({ group: 'Saves', kind: 'save', id: 'col:' + c.id, title: c.name, sub: `Collection · ${c.count || 0} ${c.count === 1 ? 'item' : 'items'}` }));
    const saves = s ? this.library.search(s).slice(0, 5) : this.library.all().slice(0, 3);
    saves.forEach(x => out.push({ group: 'Saves', kind: 'save', id: x.id, title: x.title, sub: (KINDS[x.kind] || x.kind).replace(/s$/, '') + ' from ' + (x.host || '') + ', ' + ago(x.created), thumb: x.hasShot ? `aura://library/shot/${x.id}/thumb.jpg` : null, colour: x.colour }));
    if (s) this.history.suggest(s, 5).forEach(h => { if (!out.some(o => o.url === h.url)) out.push({ group: 'History', kind: 'url', title: h.title || h.url, sub: h.url.replace(/^https?:\/\/(www\.)?/, '').slice(0, 70), url: h.url }); });
    // Commands
    const cmds = [
      ['New tab', 'cmd:newtab', '⌘T'], ['Library', 'open:aura://library/', '⌘⇧O'], ['History', 'open:aura://history/', '⌘Y'], ['Downloads', 'open:aura://downloads/', '⌥⌘L'],
      ['Settings', 'open:aura://settings/', '⌘,'], ['Save to Library…', 'cmd:saveMenu', '⌘S'], ['Save website', 'save:website', '⌘⇧S'], ['Save illustration', 'save:illustration', '⌥⌘G'], ['Save image', 'save:image', ''], ['Save a typeface', 'save:type', '⌥⌘T'], ['Save a color', 'save:colour', '⌥⌘C'], ['Save an area', 'save:area', '⌘⇧A'],
      ['This page panel', 'cmd:panel', '⌘I'], ['Inspiration Zone', 'cmd:inspoMenu', '⇧⌘I'], ['Aura Farming (AI)', 'cmd:aura', '⌘J'], ['Toggle Split View', 'cmd:split', '⌘⇧\\'],
      ['Sidebar: Sticky', 'ui:sidebar:full', '⌘⇧1'], ['Sidebar: Collapsed', 'ui:sidebar:icons', '⌘⇧2'], ['Sidebar: Hidden', 'ui:sidebar:hidden', '⌘⇧3'],
      ['Light chrome', 'ui:theme:light', ''], ['Dark chrome', 'ui:theme:dark', ''], ['New Space', 'cmd:newspace', '⌘⇧N'], ['New folder', 'cmd:newfolder', ''], ['Make Aura the default browser', 'cmd:default', '']
    ].concat(this.d.spaces.map((sp, i) => ['Switch to ' + sp.name, 'space:' + sp.id, i < 4 ? '⌃' + (i + 1) : '']));
    cmds.filter(c => !low || c[0].toLowerCase().includes(low)).slice(0, s ? 4 : 0).forEach(c => out.push({ group: 'Commands', kind: 'cmd', title: c[0], action: c[1], key: c[2] }));
    return out;
  }
}

function ago(ts) {
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return m + ' min ago';
  const h = Math.round(m / 60);
  if (h < 24) return 'today';
  const d = new Date(ts);
  return d.getDate() + ' ' + d.toLocaleString('en-GB', { month: 'short' });
}

// A tiny solid PNG for colour saves.
function solidPng(hex) {
  const zlib = require('zlib');
  const w = 240, h = 160;
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const row = Buffer.alloc(1 + w * 3);
  for (let x = 0; x < w; x++) { row[1 + x * 3] = r; row[2 + x * 3] = g; row[3 + x * 3] = b; }
  const raw = Buffer.concat(Array(h).fill(row));
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td) >>> 0);
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
function crc32(buf) {
  let c, crc = 0xFFFFFFFF;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xFF;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return crc ^ 0xFFFFFFFF;
}

module.exports = { Browser, lookToCss, NEWTAB };
