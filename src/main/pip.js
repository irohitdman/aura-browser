// Universal Picture-in-Picture manager: rounded Arc-style Video PiP + floating Audio Mini-Player.
const path = require('path');
const { BaseWindow, BrowserWindow, WebContentsView, screen } = require('electron');

const MEDIA_ENTER_JS = `(() => {
  const vids = [...document.querySelectorAll('video')].filter(v => !v.paused && !v.ended && v.readyState >= 2 && v.videoWidth > 0);
  if (vids.length) {
    const v = vids.sort((a, b) => (b.clientWidth * b.clientHeight) - (a.clientWidth * a.clientHeight))[0];
    return {
      kind: 'video',
      host: location.hostname,
      playing: !v.paused && !v.ended,
      progress: v.duration > 0 ? v.currentTime / v.duration : 0
    };
  }
  const allMedia = [...document.querySelectorAll('audio, video')];
  const playingMedia = allMedia.filter(m => !m.paused && !m.ended && (m.tagName === 'AUDIO' || m.readyState >= 2));
  const msState = (navigator.mediaSession && navigator.mediaSession.playbackState) || 'none';
  if (msState === 'paused') return null;
  if (allMedia.length > 0 && playingMedia.length === 0) return null;
  const ms = navigator.mediaSession && navigator.mediaSession.metadata;
  const arts = ms && Array.isArray(ms.artwork) ? ms.artwork : [];
  const artwork = arts.length ? arts[arts.length - 1].src : '';
  const hasActiveAudio = playingMedia.length > 0 || msState === 'playing';
  if (!hasActiveAudio && !ms) return null;
  return {
    kind: 'audio',
    hasMedia: hasActiveAudio,
    allowAudibleFallback: allMedia.length === 0 && msState !== 'paused',
    title: (ms && ms.title) || document.title || '',
    artist: (ms && ms.artist) || location.hostname.replace(/^www\\./, ''),
    artwork
  };
})()`;

const VIDEO_PIP_ENTER_CSS_JS = `(() => {
  const vids = [...document.querySelectorAll('video')].filter(v => v.readyState >= 2 && v.videoWidth > 0);
  if (!vids.length) return false;
  const v = vids.sort((a, b) => (b.clientWidth * b.clientHeight) - (a.clientWidth * a.clientHeight))[0];
  v.setAttribute('data-aura-pip-video', '1');
  let st = document.getElementById('__aura_pip_style__');
  if (!st) {
    st = document.createElement('style');
    st.id = '__aura_pip_style__';
    st.textContent = 'html,body{overflow:hidden!important;background:#000!important;}body *{visibility:hidden!important;}video[data-aura-pip-video="1"]{visibility:visible!important;position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;max-width:100vw!important;max-height:100vh!important;margin:0!important;padding:0!important;object-fit:cover!important;z-index:2147483647!important;background:#000!important;transform:none!important;}';
    (document.head || document.documentElement).appendChild(st);
  }
  let el = v.parentElement;
  while (el && el !== document.documentElement) {
    if (!el.hasAttribute('data-aura-pip-prev')) {
      el.setAttribute('data-aura-pip-prev', el.getAttribute('style') || '');
    }
    el.style.setProperty('transform', 'none', 'important');
    el.style.setProperty('filter', 'none', 'important');
    el.style.setProperty('perspective', 'none', 'important');
    el.style.setProperty('contain', 'none', 'important');
    el.style.setProperty('clip-path', 'none', 'important');
    el.style.setProperty('overflow', 'visible', 'important');
    el = el.parentElement;
  }
  return true;
})()`;

const VIDEO_PIP_EXIT_CSS_JS = `(() => {
  const st = document.getElementById('__aura_pip_style__');
  if (st) st.remove();
  document.querySelectorAll('[data-aura-pip-video]').forEach(el => el.removeAttribute('data-aura-pip-video'));
  document.querySelectorAll('[data-aura-pip-prev]').forEach(el => {
    const prev = el.getAttribute('data-aura-pip-prev');
    el.removeAttribute('data-aura-pip-prev');
    if (prev) el.setAttribute('style', prev);
    else el.removeAttribute('style');
  });
})()`;

const VIDEO_PIP_PROGRESS_JS = `(() => {
  const v = document.querySelector('video[data-aura-pip-video="1"]') || [...document.querySelectorAll('video')].find(x => x.readyState >= 1);
  if (!v) return null;
  return {
    playing: !v.paused && !v.ended,
    progress: v.duration > 0 ? Math.max(0, Math.min(1, v.currentTime / v.duration)) : 0
  };
})()`;

const EXIT_VIDEO_PIP_JS = VIDEO_PIP_EXIT_CSS_JS;

function mediaControlJs(action) {
  return `(async () => {
    const act = ${JSON.stringify(action)};
    const clickFirst = (sels) => {
      for (const s of sels) {
        const el = document.querySelector(s);
        if (el) {
          const label = ((el.getAttribute('aria-label') || '') + ' ' + (el.getAttribute('title') || '')).toLowerCase();
          const wasPause = label.includes('pause') || label.includes('stop');
          el.click();
          return { clicked: true, playing: !wasPause };
        }
      }
      return { clicked: false };
    };
    if (act.startsWith('seek:')) {
      const ratio = Math.max(0, Math.min(1, Number(act.slice(5)) || 0));
      const v = document.querySelector('video[data-aura-pip-video="1"]') || [...document.querySelectorAll('video')].find(x => x.duration > 0);
      if (v && v.duration > 0) {
        v.currentTime = v.duration * ratio;
        return { handled: true, progress: ratio, playing: !v.paused && !v.ended };
      }
      return { handled: false };
    }
    if (act === 'playpause') {
      const allMedia = [...document.querySelectorAll('audio, video')];
      const activeMedia = allMedia.filter(m => !m.paused && !m.ended);
      if (activeMedia.length) {
        activeMedia.forEach(m => {
          try {
            m.setAttribute('data-aura-pip-media', '1');
            m.pause();
          } catch (e) {}
        });
        return { handled: true, playing: false };
      }
      const marked = [...document.querySelectorAll('audio[data-aura-pip-media="1"], video[data-aura-pip-media="1"]')];
      const candidates = marked.length
        ? marked
        : allMedia.filter(m => m.readyState >= 1 || m.currentSrc || m.src).slice(0, 1);
      if (candidates.length) {
        for (const m of candidates) {
          try { await m.play(); } catch (e) {}
        }
        const nowPlaying = candidates.some(m => !m.paused && !m.ended);
        if (nowPlaying) return { handled: true, playing: true };
      }
      const btnRes = clickFirst([
        '[data-testid="control-button-playpause"]',
        '[data-testid*="play" i]',
        '[data-testid*="pause" i]',
        '.ytp-play-button',
        'button[aria-label*="Pause" i]',
        'button[aria-label*="Play" i]',
        'button[title*="Pause" i]',
        'button[title*="Play" i]',
        '[role="button"][aria-label*="Pause" i]',
        '[role="button"][aria-label*="Play" i]',
        '[class*="play-pause" i]',
        '[class*="playPause" i]'
      ]);
      if (btnRes.clicked) return { handled: true, playing: btnRes.playing };
      return { handled: false };
    }
    if (act === 'prev') {
      const r = clickFirst(['[data-testid="control-button-skip-back"]', '.ytp-prev-button', 'button[aria-label*="Previous" i]']);
      return { handled: r.clicked };
    }
    if (act === 'next') {
      const r = clickFirst(['[data-testid="control-button-skip-forward"]', '.ytp-next-button', 'button[aria-label*="Next" i]']);
      return { handled: r.clicked };
    }
    return { handled: false };
  })()`;
}

class PipManager {
  constructor({ onFocusTab, onDetachTab, onRestoreTab }) {
    this.onFocusTab = onFocusTab;
    this.onDetachTab = onDetachTab;
    this.onRestoreTab = onRestoreTab;
    this.pipWin = null;
    this.overlayView = null;
    this.tab = null;
    this.kind = null;
    this.progressTimer = null;
    this.entering = false;
  }

  async enterOnBlur(tabs, activeId, shouldContinue = () => true) {
    if (!tabs || !tabs.size || this.pipWin || this.entering) return;
    this.entering = true;
    try {
      const active = activeId ? tabs.get(activeId) : null;
      let target = (active && active.audible) ? active : null;
      if (!target) {
        for (const t of tabs.values()) {
          if (t.audible && !t.view.webContents.isDestroyed()) { target = t; break; }
        }
      }
      if (!target && active && !active.view.webContents.isDestroyed()) target = active;
      if (!target) return;

      let res = null;
      try {
        res = await target.view.webContents.executeJavaScript(MEDIA_ENTER_JS, true);
      } catch (e) { res = null; }
      if (!res || !shouldContinue() || this.pipWin) return;

      if (res.kind === 'video') {
        this.tab = target;
        this.kind = 'video';
        this.closeAudioWindow();
        await this.openVideoWindow(target, res, shouldContinue);
        return;
      }

      if (res.kind === 'audio' && (res.hasMedia || (target.audible && res.allowAudibleFallback))) {
        this.tab = target;
        this.kind = 'audio';
        this.openAudioWindow({
          title: res.title || (target.item && target.item.title) || target.view.webContents.getTitle() || 'Playing',
          artist: res.artist || '',
          artwork: res.artwork || (target.item && target.item.fav) || '',
          playing: true
        });
      }
    } finally {
      this.entering = false;
    }
  }

  _floatWindow(win) {
    if (!win || win.isDestroyed()) return;
    win.setAlwaysOnTop(true, 'pop-up-menu');
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
  }

  _activeWorkArea() {
    try {
      return screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
    } catch (_) {
      return screen.getPrimaryDisplay().workArea;
    }
  }

  async openVideoWindow(target, meta, shouldContinue = () => true) {
    if (this.pipWin && !this.pipWin.isDestroyed()) return;
    await target.view.webContents.executeJavaScript(VIDEO_PIP_ENTER_CSS_JS, true).catch(() => {});
    if (!shouldContinue() || target.view.webContents.isDestroyed()) {
      await target.view.webContents.executeJavaScript(VIDEO_PIP_EXIT_CSS_JS, true).catch(() => {});
      this.tab = null;
      this.kind = null;
      return;
    }

    const wa = this._activeWorkArea();
    const w = 320, h = 180;
    this.pipWin = new BaseWindow({
      width: w,
      height: h,
      minWidth: 260,
      minHeight: 146,
      x: Math.round(wa.x + wa.width - w - 16),
      y: Math.round(wa.y + wa.height - h - 16),
      frame: false,
      transparent: true,
      roundedCorners: true,
      resizable: true,
      maximizable: false,
      minimizable: false,
      fullscreenable: false,
      alwaysOnTop: true,
      skipTaskbar: true,
      focusable: false,
      hasShadow: true,
      show: false
    });
    this.pipWin.setAspectRatio(16 / 9);
    this._floatWindow(this.pipWin);

    if (this.onDetachTab) this.onDetachTab(target);
    this.pipWin.contentView.addChildView(target.view);
    target.view.setVisible(true);
    target.view.setBounds({ x: 0, y: 0, width: w, height: h });
    target.view.setBorderRadius(16);

    this.overlayView = new WebContentsView({
      webPreferences: {
        preload: path.join(__dirname, '..', 'preload', 'pip.js'),
        contextIsolation: true,
        sandbox: true,
        nodeIntegration: false
      }
    });
    this.overlayView.setBackgroundColor('#00000000');
    this.pipWin.contentView.addChildView(this.overlayView);
    this.overlayView.setBounds({ x: 0, y: 0, width: w, height: h });
    this.overlayView.setBorderRadius(16);
    this.overlayView.webContents.loadFile(path.join(__dirname, '..', 'pages', 'pip-video.html'));

    this.overlayView.webContents.once('did-finish-load', () => {
      if (!this.pipWin || this.pipWin.isDestroyed()) return;
      this.overlayView.webContents.send('pip-meta', meta);
      this.pipWin.showInactive();
      this._floatWindow(this.pipWin);
    });

    this.pipWin.on('resize', () => {
      if (!this.pipWin || this.pipWin.isDestroyed()) return;
      const [W, H] = this.pipWin.getContentSize();
      if (this.tab && this.tab.view) {
        this.tab.view.setBounds({ x: 0, y: 0, width: W, height: H });
        this.tab.view.setBorderRadius(16);
      }
      if (this.overlayView) {
        this.overlayView.setBounds({ x: 0, y: 0, width: W, height: H });
        this.overlayView.setBorderRadius(16);
      }
    });

    this.pipWin.on('closed', () => {
      clearInterval(this.progressTimer);
      this.progressTimer = null;
      const t = this.tab;
      this.tab = null;
      this.kind = null;
      this.overlayView = null;
      this.pipWin = null;
      if (t && !t.view.webContents.isDestroyed()) {
        t.view.webContents.executeJavaScript(VIDEO_PIP_EXIT_CSS_JS, true).catch(() => {});
        try { t.view.setBorderRadius(0); } catch (_) {}
        if (this.onRestoreTab) this.onRestoreTab(t);
      }
    });

    clearInterval(this.progressTimer);
    this.progressTimer = setInterval(async () => {
      if (!this.tab || this.tab.view.webContents.isDestroyed() || !this.overlayView || this.overlayView.webContents.isDestroyed()) return;
      const st = await this.tab.view.webContents.executeJavaScript(VIDEO_PIP_PROGRESS_JS, true).catch(() => null);
      if (st && this.overlayView && !this.overlayView.webContents.isDestroyed()) {
        this.overlayView.webContents.send('pip-meta', st);
      }
    }, 500);
  }

  async closeVideoWindow() {
    clearInterval(this.progressTimer);
    this.progressTimer = null;
    const t = this.tab;
    const win = this.pipWin;
    const ov = this.overlayView;
    this.tab = null;
    this.kind = null;
    this.pipWin = null;
    this.overlayView = null;
    if (t && !t.view.webContents.isDestroyed()) {
      await t.view.webContents.executeJavaScript(VIDEO_PIP_EXIT_CSS_JS, true).catch(() => {});
      if (win && !win.isDestroyed()) {
        try { win.contentView.removeChildView(t.view); } catch (_) {}
      }
      try { t.view.setBorderRadius(0); } catch (_) {}
      if (this.onRestoreTab) this.onRestoreTab(t);
    }
    if (ov && win && !win.isDestroyed()) {
      try { win.contentView.removeChildView(ov); } catch (_) {}
      try { ov.webContents.close(); } catch (_) {}
    }
    if (win && !win.isDestroyed()) win.close();
  }

  async exitOnFocus() {
    if (this._mutedWc && !this._mutedWc.isDestroyed()) {
      try { this._mutedWc.setAudioMuted(false); } catch (_) {}
      this._mutedWc = null;
    }
    if (this.kind === 'video') {
      await this.closeVideoWindow();
    } else {
      this.closeAudioWindow();
    }
    this.tab = null;
    this.kind = null;
  }

  openAudioWindow(meta) {
    if (this.pipWin && !this.pipWin.isDestroyed()) {
      this.pipWin.webContents.send('pip-meta', meta);
      if (!this.pipWin.isVisible()) this.pipWin.showInactive();
      this._floatWindow(this.pipWin);
      return;
    }
    const wa = this._activeWorkArea();
    const w = 408, h = 116;
    this.pipWin = new BrowserWindow({
      width: w,
      height: h,
      x: Math.round(wa.x + wa.width - w - 8),
      y: Math.round(wa.y + wa.height - h - 8),
      frame: false,
      transparent: true,
      roundedCorners: true,
      resizable: false,
      maximizable: false,
      minimizable: false,
      fullscreenable: false,
      alwaysOnTop: true,
      skipTaskbar: true,
      focusable: false,
      hasShadow: false,
      show: false,
      webPreferences: {
        preload: path.join(__dirname, '..', 'preload', 'pip.js'),
        contextIsolation: true,
        sandbox: true,
        nodeIntegration: false
      }
    });
    this._floatWindow(this.pipWin);
    this.pipWin.loadFile(path.join(__dirname, '..', 'pages', 'pip.html'));
    this.pipWin.webContents.once('did-finish-load', () => {
      if (this.pipWin && !this.pipWin.isDestroyed()) {
        this.pipWin.webContents.send('pip-meta', meta);
        this.pipWin.showInactive();
        this._floatWindow(this.pipWin);
      }
    });
    this.pipWin.on('closed', () => { this.pipWin = null; });
  }

  closeAudioWindow() {
    if (this.kind === 'audio' && this.pipWin && !this.pipWin.isDestroyed()) this.pipWin.close();
    if (this.kind === 'audio') this.pipWin = null;
  }

  async control(action) {
    if (action === 'close') {
      if (this.kind === 'video') await this.closeVideoWindow();
      else this.closeAudioWindow();
      this.tab = null;
      this.kind = null;
      return true;
    }
    if (action === 'focus') {
      const id = this.tab && this.tab.id;
      await this.exitOnFocus();
      if (this.onFocusTab) this.onFocusTab(id);
      return true;
    }
    if (this.tab && !this.tab.view.webContents.isDestroyed()) {
      const wc = this.tab.view.webContents;
      const script = mediaControlJs(action);
      let res = null;
      const frames = wc.mainFrame && Array.isArray(wc.mainFrame.framesInSubtree)
        ? wc.mainFrame.framesInSubtree
        : null;
      if (frames && frames.length) {
        for (const frame of frames) {
          try {
            const out = await frame.executeJavaScript(script, true);
            if (out && out.handled) { res = out; break; }
          } catch (_) {}
        }
      } else {
        res = await wc.executeJavaScript(script, true).catch(() => null);
      }

      if (action === 'playpause' && (!res || !res.handled)) {
        const nextMuted = !wc.isAudioMuted();
        wc.setAudioMuted(nextMuted);
        this._mutedWc = nextMuted ? wc : null;
        res = { handled: true, playing: !nextMuted, mutedFallback: true };
      }

      if (action === 'next' || action === 'prev') {
        setTimeout(async () => {
          if (!this.tab || this.tab.view.webContents.isDestroyed() || !this.pipWin || this.pipWin.isDestroyed()) return;
          const m = await this.tab.view.webContents.executeJavaScript(MEDIA_ENTER_JS, true).catch(() => null);
          if (m && m.kind === 'audio') {
            this.pipWin.webContents.send('pip-meta', { title: m.title, artist: m.artist, artwork: m.artwork, playing: true });
          }
        }, 350);
      }
      return res || {};
    }
    return {};
  }
}

module.exports = { PipManager, MEDIA_ENTER_JS, EXIT_VIDEO_PIP_JS, mediaControlJs };
