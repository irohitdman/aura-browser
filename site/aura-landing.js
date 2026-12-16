(() => {
  // 1. Soma-style docking waitlist pill on scroll
  const topbar = document.getElementById('topbar');
  const onScroll = () => {
    if (!topbar) return;
    topbar.classList.toggle('is-scrolled', window.scrollY > 320);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // 2. Hero Workspace Stage Mode Tabs (Solea interactive stage)
  const win = document.getElementById('auraWindow');
  const stageTabs = document.querySelectorAll('.stage-tab');
  const stageTitle = document.getElementById('winTitle');
  const stageSub = document.getElementById('winSub');

  const modes = {
    sticky: {
      title: 'Thursday 26 November',
      sub: 'Sticky 252px sidebar · Pinned tiles, Today tabs & Spaces dock'
    },
    overlay: {
      title: 'Unoccluded Full-Width Canvas',
      sub: 'Toolbar hidden (⌥⌘B) + 372px edge-reveal overlay with zero layout reflow'
    },
    inspect: {
      title: 'This Page Inspector (⌘I)',
      sub: 'Live archetype, typography scale, colour swatches & CSS token export'
    },
    pip: {
      title: 'Universal Auto Picture-in-Picture',
      sub: '90ms blur debounce floats playing video or Spotify when you switch apps'
    }
  };

  stageTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const mode = tab.dataset.mode;
      stageTabs.forEach((t) => {
        t.classList.remove('is-active');
        t.setAttribute('aria-selected', 'false');
      });
      tab.classList.add('is-active');
      tab.setAttribute('aria-selected', 'true');
      if (win) win.dataset.mode = mode;
      if (stageTitle && modes[mode]) stageTitle.textContent = modes[mode].title;
      if (stageSub && modes[mode]) stageSub.textContent = modes[mode].sub;
    });
  });

  // 3. Copy CSS Tokens
  const copyBtn = document.getElementById('exportCssBtn');
  if (copyBtn) {
    copyBtn.addEventListener('click', () => {
      const tokens = ':root {\n  --aura-paper: #F5F4EF;\n  --aura-obsidian: #0B0B0B;\n  --aura-mist: #9EB8D9;\n}';
      navigator.clipboard?.writeText(tokens).catch(() => {});
      copyBtn.textContent = 'Copied to clipboard';
      setTimeout(() => { copyBtn.textContent = 'Export CSS Tokens'; }, 1600);
    });
  }

  // 4. Interactive Sticky Feature Switcher (#mirror-1..5)
  const featLinks = document.querySelectorAll('.feature-link');
  const featTitle = document.getElementById('featCardTitle');
  const featDesc = document.getElementById('featCardDesc');
  const featBadge = document.getElementById('featCardBadge');

  const featData = {
    inspect: {
      badge: '⌘I · THIS PAGE INSPECTOR',
      title: 'Read any site’s type and palette in place.',
      desc: 'Extracts normalized font families, optical weights, border radii, and surface swatches—then links directly to Google Fonts or Fonts In Use.'
    },
    capture: {
      badge: '⌘S · 6-MODE VISUAL CAPTURE',
      title: 'Save taste, not just bookmarks.',
      desc: 'Capture a visual look (⌘⇧S), illustration + prompt (⌥⌘G), typeface specimen (⌥⌘T), colour swatch (⌥⌘C), or selected area (⌘⇧A) straight to aura://library.'
    },
    overlay: {
      badge: '⌥⌘B · ZERO-REFLOW OVERLAY',
      title: 'Chrome that disappears until you reach for it.',
      desc: 'Hide the top toolbar and collapse the sidebar. Hovering within 14px of the left edge reveals a 372px floating card without reflowing the page.'
    },
    pip: {
      badge: '90MS · UNIVERSAL AUTO PIP',
      title: 'Switch to your editor. Media stays with you.',
      desc: 'When you switch apps, playing video enters native Picture-in-Picture and Spotify or SoundCloud opens a draggable floating mini-player.'
    },
    ai: {
      badge: '⌘J · AURA FARMING BYOK',
      title: 'Page intelligence with your own keys.',
      desc: 'Connect Google Gemini, OpenAI, or Anthropic Claude via macOS Keychain encryption to summarize pages or translate and explain selections.'
    }
  };

  featLinks.forEach((btn) => {
    btn.addEventListener('click', () => {
      featLinks.forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      const d = featData[btn.dataset.feat];
      if (d) {
        if (featBadge) featBadge.textContent = d.badge;
        if (featTitle) featTitle.textContent = d.title;
        if (featDesc) featDesc.textContent = d.desc;
      }
    });
  });

  // 5. Dot-Matrix Orbital Ring Canvas in Feature Card
  const orbCanvas = document.getElementById('orbMatrixCanvas');
  if (orbCanvas) {
    const ctx = orbCanvas.getContext('2d');
    const resize = () => {
      const r = orbCanvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      orbCanvas.width = Math.max(1, Math.floor(r.width * dpr));
      orbCanvas.height = Math.max(1, Math.floor(r.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    let tick = 0;
    const render = () => {
      const w = orbCanvas.clientWidth;
      const h = orbCanvas.clientHeight;
      ctx.clearRect(0, 0, w, h);
      const cx = w * 0.5;
      const cy = h * 0.5;
      for (let x = 10; x < w; x += 10) {
        for (let y = 10; y < h; y += 10) {
          const d = Math.hypot(x - cx, y - cy);
          if (Math.abs(d - 78) < 10) {
            const pulse = Math.sin(Math.atan2(y - cy, x - cx) * 3 - tick * 0.04);
            ctx.fillStyle = pulse > 0.3 ? '#9EB8D9' : 'rgba(242,242,242,0.28)';
            ctx.fillRect(x, y, 4, 4);
          } else if (d < 34) {
            ctx.fillStyle = 'rgba(158, 184, 217, 0.16)';
            ctx.fillRect(x, y, 3, 3);
          } else if (x % 20 === 10 && y % 20 === 10) {
            ctx.fillStyle = 'rgba(255,255,255,0.04)';
            ctx.fillRect(x, y, 2, 2);
          }
        }
      }
      tick += 1;
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        requestAnimationFrame(render);
      }
    };
    render();
  }

  // 6. Waitlist form feedback
  document.querySelectorAll('.waitlist-form').forEach((form) => {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = form.querySelector('input');
      const btn = form.querySelector('button[type="submit"]');
      if (btn) {
        btn.textContent = 'You’re on the list';
        if (input) input.value = '';
        setTimeout(() => { btn.textContent = btn.dataset.label || 'Join waitlist'; }, 2400);
      }
    });
  });

  // 7. Minimalist Hairline FAQ Accordion
  document.querySelectorAll('.faq-btn').forEach((btn) => {
    const row = btn.closest('.faq-row');
    btn.setAttribute('aria-expanded', row.classList.contains('open') ? 'true' : 'false');
    btn.addEventListener('click', () => {
      const isOpen = row.classList.toggle('open');
      btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      const icon = btn.querySelector('.mono');
      if (icon) icon.textContent = isOpen ? '−' : '+';
    });
  });
})();
