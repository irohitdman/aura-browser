// Pure layout math for single-pane and dual-pane Split View framing.
const DIVIDER_W = 6;

/**
 * Compute left/right viewport frames and optional 6px divider rect.
 */
function computeSplitFrames({ W, H, sideW = 0, barH = 40, panelW = 0, gap = 10, ratio = 0.5, hasSplit = false }) {
  const calm = sideW === 0 && barH === 0 && !panelW && !hasSplit;
  if (calm) {
    return {
      left: { x: 0, y: 0, width: W, height: H, r: 0 },
      right: null,
      divider: null,
      sideW, barH, panelW, W, H
    };
  }
  const x = sideW ? sideW + 2 : gap;
  const y = barH || gap;
  const effectivePanel = hasSplit && (W - x - gap - panelW) < 240 ? 0 : panelW;
  const totalW = Math.max(120, W - x - gap - effectivePanel);
  const height = Math.max(100, H - y - gap);
  if (!hasSplit) {
    return {
      left: { x, y, width: totalW, height, r: 12 },
      right: null,
      divider: null,
      sideW, barH, panelW: effectivePanel, W, H
    };
  }
  const r = Math.max(0.25, Math.min(0.75, Number(ratio) || 0.5));
  const avail = Math.max(80, totalW - DIVIDER_W);
  const minPane = Math.min(375, Math.floor(avail / 2));
  const leftW = Math.max(minPane, Math.min(avail - minPane, Math.round(avail * r)));
  const rightW = Math.max(40, avail - leftW);
  return {
    left: { x, y, width: leftW, height, r: 12 },
    divider: { x: x + leftW, y, width: DIVIDER_W, height },
    right: { x: x + leftW + DIVIDER_W, y, width: rightW, height, r: 12 },
    sideW, barH, panelW: effectivePanel, W, H
  };
}

module.exports = { computeSplitFrames, DIVIDER_W };
