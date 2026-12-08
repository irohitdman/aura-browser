// Universal Picture-in-Picture manager: native Video PiP + floating Audio Mini-Player.
const path = require('path');
const { BrowserWindow, screen } = require('electron');

const MEDIA_ENTER_JS = `(async () => {
  const vids = [...document.querySelectorAll('video')].filter(v => !v.paused && !v.ended && v.readyState >= 2 && v.videoWidth > 0);
  if (vids.length) {
    const v = vids.sort((a, b) => (b.clientWidth * b.clientHeight) - (a.clientWidth * a.clientHeight))[0];
    try {
      v.disablePictureInPicture = false;
      v.removeAttribute('disablepictureinpicture');
      if (document.pictureInPictureElement !== v) await v.requestPictureInPicture();
      return { kind: 'video' };
    } catch (e) {}
  }
  const auds = [...document.querySelectorAll('audio, video')].filter(m => !m.paused && !m.ended);
  const ms = navigator.mediaSession && navigator.mediaSession.metadata;
  const arts = ms && Array.isArray(ms.artwork) ? ms.artwork : [];
  const artwork = arts.length ? arts[arts.length - 1].src : '';
  return {
    kind: 'audio',
    hasMedia: auds.length > 0 || !!(ms && ms.title),
    title: (ms && ms.title) || document.title || '',
    artist: (ms && ms.artist) || location.hostname.replace(/^www\\./, ''),
    artwork
  };
})()`;

const EXIT_VIDEO_PIP_JS = `(() => {
  if (document.pictureInPictureElement) return document.exitPictureInPicture().catch(() => {});
})()`;

function mediaControlJs(action) {
  return `(() => {
    const act = ${JSON.stringify(action)};
    const clickFirst = (sels) => {
      for (const s of sels) {
        const el = document.querySelector(s);
        if (el) { el.click(); return true; }
      }
      return false;
    };
    if (act === 'playpause') {
      const media = [...document.querySelectorAll('audio, video')].filter(m => m.readyState >= 1 || !m.paused);
      const playing = media.some(m => !m.paused && !m.ended);
      if (media.length) {
        media.forEach(m => { try { playing ? m.pause() : m.play(); } catch (e) {} });
        return { playing: !playing };
      }
      const clicked = clickFirst([
        '[data-testid="control-button-playpause"]',
        '.ytp-play-button',
        'button[aria-label*="Pause" i]',
        'button[aria-label*="Play" i]'
      ]);
      return { playing: clicked ? undefined : false };
    }
    if (act === 'prev') {
      clickFirst(['[data-testid="control-button-skip-back"]', '.ytp-prev-button', 'button[aria-label*="Previous" i]']);
    }
    if (act === 'next') {
      clickFirst(['[data-testid="control-button-skip-forward"]', '.ytp-next-button', 'button[aria-label*="Next" i]']);
    }
    return {};
  })()`;
}

class PipManager {
  constructor({ onFocusTab }) {
    this.onFocusTab = onFocusTab;
    this.pipWin = null;
    this.tab = null;
    this.kind = null;
  }

  async enterOnBlur(tabs, activeId) {
    if (!tabs || !tabs.size) return;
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
    if (!res) return;

    if (res.kind === 'video') {
      this.tab = target;
      this.kind = 'video';
      this.closeAudioWindow();
      return;
    }

    if (res.kind === 'audio' && (target.audible || res.hasMedia)) {
      this.tab = target;
      this.kind = 'audio';
      this.openAudioWindow({
        title: res.title || (target.item && target.item.title) || target.view.webContents.getTitle() || 'Playing',
        artist: res.artist || '',
        artwork: res.artwork || (target.item && target.item.fav) || '',
        playing: true
      });
    }
  }

  async exitOnFocus() {
    if (this.kind === 'video' && this.tab && !this.tab.view.webContents.isDestroyed()) {
      await this.tab.view.webContents.executeJavaScript(EXIT_VIDEO_PIP_JS, true).catch(() => {});
    }
    this.closeAudioWindow();
    this.tab = null;
    this.kind = null;
  }

  openAudioWindow(meta) {
    if (this.pipWin && !this.pipWin.isDestroyed()) {
      this.pipWin.webContents.send('pip-meta', meta);
      if (!this.pipWin.isVisible()) this.pipWin.showInactive();
      return;
    }
    const wa = screen.getPrimaryDisplay().workArea;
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
      hasShadow: false,
      show: false,
      webPreferences: {
        preload: path.join(__dirname, '..', 'preload', 'pip.js'),
        contextIsolation: true,
        nodeIntegration: false
      }
    });
    this.pipWin.setAlwaysOnTop(true, 'floating');
    this.pipWin.setVisibleOnAllWorkspaces(true, { skipTransformProcessType: true });
    this.pipWin.loadFile(path.join(__dirname, '..', 'pages', 'pip.html'));
    this.pipWin.webContents.once('did-finish-load', () => {
      if (this.pipWin && !this.pipWin.isDestroyed()) {
        this.pipWin.webContents.send('pip-meta', meta);
        this.pipWin.showInactive();
      }
    });
    this.pipWin.on('closed', () => { this.pipWin = null; });
  }

  closeAudioWindow() {
    if (this.pipWin && !this.pipWin.isDestroyed()) this.pipWin.close();
    this.pipWin = null;
  }

  async control(action) {
    if (action === 'close') {
      this.closeAudioWindow();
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
      const res = await this.tab.view.webContents.executeJavaScript(mediaControlJs(action), true).catch(() => ({}));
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
