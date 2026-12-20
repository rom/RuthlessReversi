// Responsive layout: where the board, the table edge, the opponent and the
// HUD go, for phones (portrait and landscape), tablets, desktops and 4K TVs.
// All values are CSS pixels of the viewport.

export function computeLayout(w, h, view) {
  const portrait = h > w * 1.08;
  const hudTop = Math.max(44, Math.min(72, h * 0.06));
  if (portrait) {
    // opponent on top, board below, controls at the bottom
    const boardS = Math.min(w * 0.96, h * 0.56);
    const tableTop = Math.round(Math.max(hudTop + h * 0.2, h * 0.33));
    const bx = (w - boardS) / 2;
    const by = tableTop + h * 0.015;
    const actorH = tableTop - hudTop * 0.6;
    const actorW = Math.min(w * 0.8, actorH * 1.05);
    const board = view === '3d'
      ? { x: w * 0.02, y: tableTop - h * 0.01, w: w * 0.96, h: Math.min(h * 0.6, h - tableTop - h * 0.09) }
      : { x: bx, y: by, w: boardS, h: boardS };
    return {
      portrait, w, h, hudTop, tableTop, board,
      actor: { x: (w - actorW) / 2, y: tableTop - actorH, w: actorW, h: actorH },
      bubble: { x: w / 2 + actorW * 0.18, y: tableTop - actorH * 0.95, side: 'right' },
    };
  }
  if (view === '3d') {
    const bw = Math.min(w * 0.6, h * 1.02);
    const tableTop = Math.round(h * 0.47);
    const board = { x: (w - bw) / 2, y: h * 0.42, w: bw, h: h * 0.56 };
    const actorH = tableTop - hudTop * 0.4;
    const actorW = Math.min(actorH * 1.0, w * 0.34);
    return {
      portrait, w, h, hudTop, tableTop, board,
      actor: { x: (w - actorW) / 2, y: tableTop - actorH, w: actorW, h: actorH },
      bubble: { x: w / 2 + actorW * 0.3, y: hudTop + h * 0.04, side: 'right' },
    };
  }
  // 2D landscape: board on the left half, opponent seated on the right
  const boardS = Math.min(h * 0.86, w * 0.54);
  const bx = Math.max(w * 0.03, w * 0.42 - boardS / 2);
  const by = hudTop + (h - hudTop - boardS) / 2;
  const tableTop = Math.round(h * 0.7);
  const free = w - (bx + boardS);
  const actorW = Math.min(free * 0.9, h * 0.6);
  const actorH = Math.min(tableTop - hudTop, actorW * 1.15);
  const ax = bx + boardS + (free - actorW) / 2;
  return {
    portrait, w, h, hudTop, tableTop,
    board: { x: bx, y: by, w: boardS, h: boardS },
    actor: { x: ax, y: tableTop - actorH, w: actorW, h: actorH },
    bubble: { x: ax + actorW * 0.5, y: Math.max(hudTop + 8, tableTop - actorH * 1.02), side: 'left' },
  };
}
