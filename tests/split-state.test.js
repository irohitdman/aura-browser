const test = require('node:test');
const assert = require('node:assert/strict');

const { computeSplitFrames } = require('../src/main/split');
const { emptySpace, defaults, repairState } = require('../src/main/state');

test('computeSplitFrames returns single left frame when hasSplit is false', () => {
  const f = computeSplitFrames({ W: 1440, H: 900, sideW: 252, barH: 40, panelW: 0, gap: 10, ratio: 0.5, hasSplit: false });
  assert.deepEqual(f.left, { x: 254, y: 40, width: 1176, height: 850, r: 12 });
  assert.equal(f.right, null);
  assert.equal(f.divider, null);
});

test('computeSplitFrames splits width into left, 6px divider, and right when hasSplit is true', () => {
  const f = computeSplitFrames({ W: 1440, H: 900, sideW: 252, barH: 40, panelW: 0, gap: 10, ratio: 0.5, hasSplit: true });
  assert.equal(f.left.x, 254);
  assert.equal(f.divider.width, 6);
  assert.equal(f.divider.x, f.left.x + f.left.width);
  assert.equal(f.right.x, f.divider.x + f.divider.width);
  assert.equal(f.left.width + f.divider.width + f.right.width, 1176);
});

test('computeSplitFrames clamps split ratio with 200px minimum pane and allows resizing on narrower windows', () => {
  const fMin = computeSplitFrames({ W: 1440, H: 900, sideW: 0, barH: 40, panelW: 0, gap: 10, ratio: 0.05, hasSplit: true });
  const fMax = computeSplitFrames({ W: 1440, H: 900, sideW: 0, barH: 40, panelW: 0, gap: 10, ratio: 0.98, hasSplit: true });
  const avail = 1440 - 10 - 10 - 6;
  assert.equal(fMin.left.width, Math.round(avail * 0.2));
  assert.equal(fMax.left.width, Math.round(avail * 0.8));

  const fNarrowLeft = computeSplitFrames({ W: 960, H: 720, sideW: 252, barH: 40, panelW: 0, gap: 10, ratio: 0.2, hasSplit: true });
  const fNarrowRight = computeSplitFrames({ W: 960, H: 720, sideW: 252, barH: 40, panelW: 0, gap: 10, ratio: 0.8, hasSplit: true });
  assert.ok(fNarrowRight.left.width - fNarrowLeft.left.width >= 200, 'Narrow Split View must still resize smoothly');
});

test('emptySpace, defaults, and repairState provide split and AI defaults', () => {
  const sp = emptySpace();
  assert.equal(sp.split, null);
  assert.equal(sp.splitRatio, 0.5);

  const def = defaults();
  assert.equal(def.settings.ai.provider, 'gemini');
  assert.equal(def.settings.ai.translateTo, 'English');
  assert.equal(def.ui.panelMode, 'look');

  const repaired = repairState({ ui: { toolbar: false }, settings: {}, sp: { work: { pins: [], folders: [], today: [], activeId: null } } });
  assert.equal(repaired.ui.toolbar, false);
  assert.equal(repairState({ ui: {} }).ui.toolbar, true);
  assert.equal(repaired.ui.panelMode, 'look');
  assert.equal(repaired.sp.work.split, null);
  assert.equal(repaired.sp.work.splitRatio, 0.5);
  assert.equal(repaired.settings.ai.provider, 'gemini');
});
