const CAPTIONS = {
  overlay: 'Toolbar hidden: hovering the left edge slides a 272px floating sidebar over your live video without resizing or freezing playback.',
  inspect: 'Designer Inspect: extracts the active page palette and typefaces automatically. Click any swatch to copy its hex.',
  aura: 'Aura Farming: multi-turn page copilot powered by Gemini, OpenAI, or Anthropic — ask follow-ups or explain highlighted text.',
  pip: 'Rounded Video PiP: floats a compact 16:9 player when you switch apps, with Play/Pause, scrubbing, Back-to-Tab, and background-safe Close.'
};

const stage = document.getElementById('stageWindow');
const caption = document.getElementById('stageCaption');

document.querySelectorAll('.stage-tab').forEach((btn) => {
  btn.addEventListener('click', () => {
    const mode = btn.dataset.mode;
    stage.dataset.mode = mode;
    document.querySelectorAll('.stage-tab').forEach((t) => {
      const active = t === btn;
      t.classList.toggle('is-active', active);
      t.setAttribute('aria-selected', String(active));
    });
    if (caption && CAPTIONS[mode]) caption.textContent = CAPTIONS[mode];
  });
});

document.querySelectorAll('.mp-swatch').forEach((sw) => {
  sw.addEventListener('click', async () => {
    const hex = sw.dataset.hex;
    const label = sw.querySelector('span');
    if (navigator.clipboard && hex) {
      try { await navigator.clipboard.writeText(hex); } catch (_) {}
    }
    if (label) {
      const orig = label.textContent;
      label.textContent = 'Copied ' + hex;
      setTimeout(() => { label.textContent = orig; }, 1200);
    }
  });
});

const copyBtn = document.getElementById('copyGatekeeper');
const gateCode = document.getElementById('gatekeeperCode');
if (copyBtn && gateCode) {
  copyBtn.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(gateCode.textContent.trim()); } catch (_) {}
    copyBtn.textContent = 'Copied';
    setTimeout(() => { copyBtn.textContent = 'Copy'; }, 1400);
  });
}
