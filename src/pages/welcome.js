// Aura Welcome & Onboarding Guide
/* global A, esc, icon, $, isMac */
let step = 0;

const STEPS = [
  {
    kicker: '01 · What Aura Is',
    title: 'A browser built for designers — quiet chrome, loud work.',
    lead: 'Aura keeps the browser interface minimal so the work on screen stays front and center, while automatically reading the design DNA of every site you visit.',
    tiles: [
      { title: 'Reads every page’s DNA', kbd: 'Auto', desc: 'Automatically extracts color palettes, typefaces, visual style, and DOM/CSS structure as you browse.' },
      { title: 'Visual Library, not bookmarks', kbd: '⌘⇧O', desc: 'Instead of a flat list of URLs, save websites, typefaces, colors, illustrations, and snapshots you can search in plain words.' },
      { title: 'Isolated Spaces', kbd: '⌃1–⌃4', desc: 'Keep Personal, Work, and Research separate — each Space has its own tabs, logins/cookies, and color tint.' },
      { title: 'Daily Inspiration Hub', kbd: '⌘T', desc: 'New Tab brings together Aura Picks, Designer Daily Report, Muzli, The FWA, Seesaw, Recent.design, Abduzeedo, and One Page Love.' }
    ]
  },
  {
    kicker: '02 · Inspect & Aura Farming AI',
    title: 'Understand how any site is designed and built.',
    lead: 'Click the live palette & typeface pill in the toolbar (or press ⌘I) on any webpage to inspect its visual system, code, or ask Aura AI.',
    tiles: [
      { title: 'Colors & Typography', kbd: '⌘I', desc: 'Copy any hex swatch in one click. Identify font families with exact foundry links and free open-source alternatives.' },
      { title: 'Point & Inspect Code', kbd: 'Code tab', desc: 'Inspect live DOM trees, matched CSS rules, and computed styles — or pop open full Chrome DevTools in one click.' },
      { title: 'Aura Farming AI', kbd: '⌘J', desc: 'Summarize pages, learn why a layout works, or generate style & illustration prompts with Gemini, OpenAI, or Claude.' },
      { title: 'Highlight to Explain or Translate', kbd: 'Select text', desc: 'Select any text on a webpage to Explain, Summarize, or Translate it right in the floating toolbar.' }
    ]
  },
  {
    kicker: '03 · How to Save to Library',
    title: 'Press ⌘S anywhere to capture what inspires you.',
    lead: 'Use ⌘S (or right-click anywhere on a page) to save six different kinds of design artifacts into your searchable Library:',
    three: true,
    tiles: [
      { title: 'Website', kbd: '⌘⇧S', desc: 'Captures hero preview, category, studio credit, color palette, and typefaces.' },
      { title: 'Illustration', kbd: '⌥⌘G', desc: 'Captures SVG or artwork with AI style tags and downloadable source.' },
      { title: 'Image', kbd: 'Right-click', desc: 'Saves any photo or graphic cleanly as-is with dimensions.' },
      { title: 'Typeface', kbd: '⌥⌘T', desc: 'Saves font specimen, foundry origin, pairings, and free alternatives.' },
      { title: 'Color', kbd: '⌥⌘C', desc: 'Eyedropper swatch saved with its complementary 180° pair.' },
      { title: 'Area Snapshot', kbd: '⌘⇧A', desc: 'Drag-select any section of a page to save as a crisp PNG.' }
    ]
  },
  {
    kicker: '04 · Ready to Browse',
    title: 'Split View, Command Bar & comfortable reading.',
    lead: 'Everything is keyboard-friendly and customizable in Settings (⌘,), including three inclusive UI text sizes (Sleek, Normal, Bumped Up).',
    tiles: [
      { title: 'Command Bar', kbd: '⌘K', desc: 'Jump to any URL, open tab, history item, or describe a saved Library item in plain English.' },
      { title: 'Split View', kbd: '⌘⇧\\', desc: 'View two tabs side-by-side with a draggable divider to compare references and live work.' },
      { title: 'More Menu & Zoom', kbd: '⋯', desc: 'Adjust page zoom (− / 100% / +), toggle fullscreen, open DevTools, or send feature requests.' },
      { title: 'Touch ID Passwords', kbd: 'macOS', desc: 'Saved logins are encrypted in macOS Keychain and require Touch ID or system password to reveal.' }
    ]
  }
];

function draw() {
  const s = STEPS[step];
  const isLast = step === STEPS.length - 1;
  $('#app').innerHTML = `
    <section class="w-card" aria-label="Aura Onboarding">
      <header class="w-top">
        <div class="w-brand">
          <img src="/assets/icon.png" width="48" height="48" alt="Aura">
          <div><b>Aura</b><span>Browser for Designers</span></div>
        </div>
        <div class="w-dots" role="tablist" aria-label="Onboarding steps">
          ${STEPS.map((_, i) => `<button class="w-dot ${i === step ? 'on' : ''}" data-step="${i}" aria-label="Step ${i + 1}"></button>`).join('')}
        </div>
      </header>
      <div class="w-body">
        <span class="w-kicker">${esc(s.kicker)}</span>
        <h1>${esc(s.title)}</h1>
        <p class="w-lead">${esc(s.lead)}</p>
        <div class="w-grid ${s.three ? 'three' : ''}">
          ${s.tiles.map(t => `<div class="w-tile"><div class="w-tile-hd"><b>${esc(t.title)}</b><kbd>${esc(t.kbd)}</kbd></div><p>${esc(t.desc)}</p></div>`).join('')}
        </div>
      </div>
      <footer class="w-foot">
        <button class="btn" id="skipBtn">Skip</button>
        <div class="w-actions">
          ${step > 0 ? `<button class="btn" id="prevBtn">Back</button>` : ''}
          ${isLast
            ? `<button class="btn o" id="startBtn">Start Browsing →</button>`
            : `<button class="btn pri" id="nextBtn">Next →</button>`}
        </div>
      </footer>
    </section>`;
}

async function finish() {
  try { await A.call('settings:set', { ui: { onboarded: true } }); } catch (_) {}
  A.call('open', { url: 'aura://newtab/', newTab: false });
}

document.addEventListener('click', (e) => {
  const d = e.target.closest('[data-step]');
  if (d) { step = Number(d.dataset.step); draw(); return; }
  if (e.target.id === 'prevBtn' && step > 0) { step--; draw(); }
  if (e.target.id === 'nextBtn' && step < STEPS.length - 1) { step++; draw(); }
  if (e.target.id === 'skipBtn' || e.target.id === 'startBtn') finish();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight' && step < STEPS.length - 1) { step++; draw(); }
  if (e.key === 'ArrowLeft' && step > 0) { step--; draw(); }
  if (e.key === 'Enter' && step === STEPS.length - 1) finish();
});

draw();
