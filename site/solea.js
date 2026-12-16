(() => {
  // 1. Hero Dot-Matrix Orbital & Waveform Canvas
  const canvas = document.getElementById('dotOrbCanvas');
  if (canvas) {
    const ctx = canvas.getContext('2d');
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    let t = 0;
    const draw = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      ctx.clearRect(0, 0, w, h);

      const step = 10;
      const cx = w * 0.5;
      const cy = h * 0.5;

      for (let x = 12; x < w; x += step) {
        const nx = (x - cx) / (w * 0.5);
        const wave = Math.sin(x * 0.018 + t * 0.03) * 42 + Math.cos(x * 0.042 - t * 0.02) * 20;
        for (let y = 12; y < h; y += step) {
          const dy = Math.abs(y - (cy + wave));
          const distCenter = Math.hypot(x - cx, y - cy);
          const onRing = Math.abs(distCenter - 110) < 12;

          if (onRing) {
            ctx.fillStyle = Math.sin(x * 0.05 + t * 0.04) > 0.35 ? '#9EB8D9' : 'rgba(234,232,225,0.28)';
            ctx.fillRect(x, y, 4, 4);
          } else if (dy < 62) {
            const alpha = Math.max(0.06, 1 - dy / 62) * 0.72;
            ctx.fillStyle = Math.abs(nx) < 0.28
              ? `rgba(158, 184, 217, ${alpha})`
              : `rgba(234, 232, 225, ${alpha * 0.55})`;
            ctx.fillRect(x, y, 3, 3);
          } else if ((x % 30 === 12) && (y % 30 === 12)) {
            ctx.fillStyle = 'rgba(255,255,255,0.05)';
            ctx.fillRect(x, y, 2, 2);
          }
        }
      }
      t += 1;
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        requestAnimationFrame(draw);
      }
    };
    draw();
  }

  // 2. Workspace Stage Mode Tabs
  const stageFrame = document.getElementById('stageFrame');
  const stageTabs = document.querySelectorAll('.stage-tab');
  const modeTitle = document.getElementById('stageModeTitle');
  const modeSub = document.getElementById('stageModeSub');

  const modeCopy = {
    sticky: {
      title: 'Thursday 26 November',
      sub: 'Sticky 252px sidebar · Pinned tiles, Today tabs & Spaces dock'
    },
    overlay: {
      title: 'Full-Width Unoccluded Canvas',
      sub: 'Hidden toolbar (⌥⌘B) + 372px edge-reveal overlay with zero layout reflow'
    },
    inspect: {
      title: 'This Page Inspector (⌘I)',
      sub: 'Extracts archetype, live font families, colour swatches & CSS custom properties'
    },
    pip: {
      title: 'Universal Auto Picture-in-Picture',
      sub: '90ms blur debounce floats playing video or audio when you switch to your IDE'
    }
  };

  stageTabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.mode;
      stageTabs.forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      if (stageFrame) stageFrame.dataset.mode = mode;
      if (modeTitle && modeCopy[mode]) modeTitle.textContent = modeCopy[mode].title;
      if (modeSub && modeCopy[mode]) modeSub.textContent = modeCopy[mode].sub;
    });
  });

  // 3. 6-Mode Capture Switcher
  const capBtns = document.querySelectorAll('.capture-btn');
  const capTitle = document.getElementById('capPreviewTitle');
  const capDesc = document.getElementById('capPreviewDesc');
  const capMeta = document.getElementById('capPreviewMeta');

  const capData = {
    look: {
      title: 'Visual look · ⌘⇧S',
      desc: 'Captures the page’s design archetype (e.g. Dark Obsidian Modern), dominant palette tokens, active typefaces, and border radii into aura://library.',
      meta: 'Saved locally · ~/Library/Application Support/Aura Version 2/library.json'
    },
    illustration: {
      title: 'Illustration & 3D · ⌥⌘G',
      desc: 'Click any SVG, artwork, or WebGL canvas to classify its style (Monoline Vector, Flat Geometric, 3D / WebGL) and generate a reusable prompt.',
      meta: 'Includes SVG source + style tag + copyable prompt'
    },
    typeface: {
      title: 'Typeface Specimen · ⌥⌘T',
      desc: 'Click any headline or paragraph on the live web to save its normalized font family, weight, tracking, and Google Fonts / Fonts In Use link.',
      meta: 'Normalized via src/main/typefaces.js'
    },
    colour: {
      title: 'Eyedropper Swatch · ⌥⌘C',
      desc: 'Sample any pixel or computed surface color and archive its hex, RGB, and contrast pairing inside your Space.',
      meta: 'One-click hex & CSS custom property copy'
    },
    area: {
      title: 'Selected Area · ⌘⇧A',
      desc: 'Drag-select any UI section—hero, pricing table, or nav—and save a crisp PNG snapshot paired with its source URL and extracted tokens.',
      meta: 'High-DPI Retina capture + natural-language search'
    },
    whole: {
      title: 'Whole View · ⌘S',
      desc: 'Save the full viewport screenshot and URL when you want to remember the entire composition at a glance.',
      meta: '100% local · Zero cloud upload required'
    }
  };

  capBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      capBtns.forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      const d = capData[btn.dataset.cap];
      if (d) {
        if (capTitle) capTitle.textContent = d.title;
        if (capDesc) capDesc.textContent = d.desc;
        if (capMeta) capMeta.textContent = d.meta;
      }
    });
  });

  // 4. Orbital Ring Randomizer
  const ringPickBtn = document.getElementById('ringPickBtn');
  const ringResult = document.getElementById('ringResult');
  const ringSites = [
    'Godly.website — Kinetic & Motion',
    'Awwwards — Site of the Day',
    'Typewolf — Editorial Font Pairings',
    'The FWA — WebGL Storytelling',
    'One Page Love — Single-Page Craft',
    'Fonts In Use — Type Specimens',
    'Minimal Gallery — Quiet Interfaces'
  ];
  if (ringPickBtn && ringResult) {
    ringPickBtn.addEventListener('click', () => {
      const pick = ringSites[Math.floor(Math.random() * ringSites.length)];
      ringResult.textContent = pick;
    });
  }

  // 5. Copy CSS Tokens Button
  const copyCssBtn = document.getElementById('copyCssBtn');
  if (copyCssBtn) {
    copyCssBtn.addEventListener('click', () => {
      const css = ':root {\n  --aura-body: #0B0B0B;\n  --aura-plate: #161616;\n  --aura-accent: #9EB8D9;\n}';
      navigator.clipboard?.writeText(css).catch(() => {});
      copyCssBtn.textContent = 'Copied CSS Tokens';
      setTimeout(() => { copyCssBtn.textContent = 'Export CSS Tokens'; }, 1600);
    });
  }

  // 6. FAQ Accordion
  document.querySelectorAll('.faq-q').forEach((q) => {
    q.addEventListener('click', () => {
      const item = q.closest('.faq-item');
      const open = item.classList.toggle('open');
      const icon = q.querySelector('.faq-toggle');
      if (icon) icon.textContent = open ? '−' : '+';
    });
  });
})();
