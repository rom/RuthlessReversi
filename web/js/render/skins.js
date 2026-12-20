// Colour themes (UI + board) and disc skins, shared by the 2D and 3D boards.

export const THEME_DEFS = {
  emerald: { felt: '#1f7a4d', feltDark: '#0f4a2d', grid: '#0a2e1c', frame: '#6b3f1f', frameDark: '#2e180a', star: '#0a2e1c',
    accent: '#f0c060', accent2: '#3ddc84', panel: 'rgba(10,22,16,.78)', ink: '#f6f1e4' },
  midnight: { felt: '#1d3a6e', feltDark: '#0c1a38', grid: '#08122a', frame: '#2b2f3a', frameDark: '#0d0f14', star: '#08122a',
    accent: '#7fd3ff', accent2: '#b38cff', panel: 'rgba(8,12,30,.8)', ink: '#eef4ff' },
  rosewood: { felt: '#7a1f2e', feltDark: '#3e0c16', grid: '#2a0710', frame: '#4a2414', frameDark: '#1e0c05', star: '#2a0710',
    accent: '#f3b38f', accent2: '#ff6f91', panel: 'rgba(30,8,12,.8)', ink: '#fff0ea' },
  ocean: { felt: '#147a7a', feltDark: '#07403f', grid: '#032a2a', frame: '#c9b28a', frameDark: '#6e5a3a', star: '#032a2a',
    accent: '#ffd27a', accent2: '#4fe3d6', panel: 'rgba(4,26,28,.8)', ink: '#effcfa' },
  noir: { felt: '#2a2a2e', feltDark: '#111114', grid: '#050506', frame: '#0b0b0d', frameDark: '#000', star: '#555',
    accent: '#ffffff', accent2: '#c9a227', panel: 'rgba(0,0,0,.82)', ink: '#f2f2f2' },
  candy: { felt: '#6b3fa0', feltDark: '#38195e', grid: '#24103e', frame: '#f2a7c3', frameDark: '#a0506e', star: '#24103e',
    accent: '#ffe066', accent2: '#ff7ac6', panel: 'rgba(40,14,60,.8)', ink: '#fff4fb' },
};

/** Theme object; 'venue' derives the felt from the venue's suggestion. */
export function themeFor(id, venueInfo) {
  if (id === 'venue' && venueInfo?.feltColor) {
    const base = { ...THEME_DEFS.emerald };
    base.felt = venueInfo.feltColor;
    base.feltDark = shade(venueInfo.feltColor, -0.45);
    base.grid = shade(venueInfo.feltColor, -0.7);
    base.star = base.grid;
    if (venueInfo.wood) { base.frame = venueInfo.wood; base.frameDark = shade(venueInfo.wood, -0.6); }
    if (venueInfo.accent) base.accent = venueInfo.accent;
    return base;
  }
  return THEME_DEFS[id] || THEME_DEFS.emerald;
}

// Each disc side: base colour, highlight, shadow, rim (edge band), gloss
// (specular strength 0..1), metal (0..1), pattern and an optional glow.
export const SKIN_DEFS = {
  classic: {
    1: { base: '#16161a', hi: '#5a5a66', lo: '#000000', rim: '#2a2a30', gloss: 0.55, metal: 0.05, pattern: 'none' },
    2: { base: '#f2f0ea', hi: '#ffffff', lo: '#b9b5aa', rim: '#d6d2c6', gloss: 0.5, metal: 0.05, pattern: 'none' },
  },
  pearl: {
    1: { base: '#14121a', hi: '#6b5f8a', lo: '#000000', rim: '#24202e', gloss: 0.85, metal: 0.1, pattern: 'onyx' },
    2: { base: '#f4efe6', hi: '#ffffff', lo: '#c7bfd6', rim: '#e3dccf', gloss: 0.9, metal: 0.1, pattern: 'pearl' },
  },
  marble: {
    1: { base: '#1b1c20', hi: '#4c4f58', lo: '#050506', rim: '#2b2c31', gloss: 0.7, metal: 0, pattern: 'marble', vein: '#8a8f99' },
    2: { base: '#ebe8e2', hi: '#ffffff', lo: '#bdb6aa', rim: '#d8d3ca', gloss: 0.7, metal: 0, pattern: 'marble', vein: '#8c8577' },
  },
  wood: {
    1: { base: '#2b1a10', hi: '#6a4428', lo: '#120a05', rim: '#3a2416', gloss: 0.3, metal: 0, pattern: 'wood', vein: '#1a0e07' },
    2: { base: '#e2c08f', hi: '#f6dcb2', lo: '#a9844f', rim: '#c9a46c', gloss: 0.3, metal: 0, pattern: 'wood', vein: '#b48a52' },
  },
  neon: {
    1: { base: '#14051f', hi: '#ff3fd2', lo: '#05010a', rim: '#ff2bd0', gloss: 0.6, metal: 0.2, pattern: 'ring', glow: '#ff2bd0' },
    2: { base: '#04141c', hi: '#3ff6ff', lo: '#01070a', rim: '#20e8ff', gloss: 0.6, metal: 0.2, pattern: 'ring', glow: '#20e8ff' },
  },
  metal: {
    1: { base: '#b8862b', hi: '#ffe7a3', lo: '#5c3d0c', rim: '#9a6c1c', gloss: 1, metal: 1, pattern: 'brushed' },
    2: { base: '#c4c9d1', hi: '#ffffff', lo: '#6b717b', rim: '#9aa0aa', gloss: 1, metal: 1, pattern: 'brushed' },
  },
  gem: {
    1: { base: '#8c0f2a', hi: '#ff6b8a', lo: '#3a0410', rim: '#6a0a1f', gloss: 1, metal: 0.2, pattern: 'facet' },
    2: { base: '#0f3f8c', hi: '#7fb8ff', lo: '#041a3a', rim: '#0a2e6a', gloss: 1, metal: 0.2, pattern: 'facet' },
  },
};

export function skinFor(id) { return SKIN_DEFS[id] || SKIN_DEFS.pearl; }

/** Lightens (amt > 0) or darkens (amt < 0) a #rrggbb colour. */
export function shade(hex, amt) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.replace(/./g, '$&$&') : h, 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const t = amt < 0 ? 0 : 255, p = Math.abs(amt);
  r = Math.round((t - r) * p + r); g = Math.round((t - g) * p + g); b = Math.round((t - b) * p + b);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}

export function rgba(hex, a) {
  const n = parseInt(hex.replace('#', ''), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/** Paints one disc face (top view) of radius r centred at (0,0). */
export function paintDiscFace(ctx, r, side, seed = 1) {
  const s = side;
  // body
  const body = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.05, 0, 0, r * 1.05);
  body.addColorStop(0, s.hi);
  body.addColorStop(0.35, s.base);
  body.addColorStop(1, s.lo);
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();

  ctx.save();
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.clip();
  let a = seed * 9301 + 49297;
  const rnd = () => ((a = (a * 9301 + 49297) % 233280) / 233280);
  switch (s.pattern) {
    case 'marble': {
      ctx.strokeStyle = rgba(s.vein, 0.55);
      for (let k = 0; k < 5; k++) {
        ctx.lineWidth = r * (0.02 + rnd() * 0.05);
        ctx.beginPath();
        let x = -r, y = (rnd() - 0.5) * 2 * r;
        ctx.moveTo(x, y);
        while (x < r) { x += r * 0.15; y += (rnd() - 0.5) * r * 0.35; ctx.lineTo(x, y); }
        ctx.stroke();
      }
      break;
    }
    case 'wood': {
      ctx.strokeStyle = rgba(s.vein, 0.5);
      const ox = (rnd() - 0.5) * r * 3, oy = r * 2.2;
      for (let k = 1; k < 26; k++) {
        ctx.lineWidth = r * (0.015 + rnd() * 0.03);
        ctx.beginPath(); ctx.arc(ox, oy, k * r * 0.16 + rnd() * r * 0.05, 0, Math.PI * 2); ctx.stroke();
      }
      break;
    }
    case 'pearl': {
      const ir = ctx.createLinearGradient(-r, -r, r, r);
      ir.addColorStop(0, 'rgba(255,190,230,.25)');
      ir.addColorStop(0.5, 'rgba(180,230,255,.25)');
      ir.addColorStop(1, 'rgba(255,240,180,.25)');
      ctx.fillStyle = ir;
      ctx.fillRect(-r, -r, 2 * r, 2 * r);
      break;
    }
    case 'onyx': {
      const ir = ctx.createLinearGradient(-r, r, r, -r);
      ir.addColorStop(0, 'rgba(120,80,200,.18)');
      ir.addColorStop(1, 'rgba(40,120,160,.12)');
      ctx.fillStyle = ir;
      ctx.fillRect(-r, -r, 2 * r, 2 * r);
      break;
    }
    case 'ring': {
      ctx.strokeStyle = s.glow;
      ctx.shadowColor = s.glow;
      ctx.shadowBlur = r * 0.4;
      ctx.lineWidth = r * 0.1;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = r * 0.05;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2); ctx.stroke();
      ctx.shadowBlur = 0;
      break;
    }
    case 'brushed': {
      for (let k = 0; k < 60; k++) {
        ctx.strokeStyle = rnd() < 0.5 ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.08)';
        ctx.lineWidth = r * 0.01;
        ctx.beginPath(); ctx.arc(0, 0, rnd() * r, 0, Math.PI * 2); ctx.stroke();
      }
      break;
    }
    case 'facet': {
      const n = 8;
      for (let k = 0; k < n; k++) {
        const a0 = (k / n) * Math.PI * 2, a1 = ((k + 1) / n) * Math.PI * 2;
        ctx.fillStyle = k % 2 ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.14)';
        ctx.beginPath(); ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a0) * r, Math.sin(a0) * r); ctx.lineTo(Math.cos(a1) * r, Math.sin(a1) * r);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,.18)';
      ctx.beginPath();
      for (let k = 0; k < n; k++) {
        const a0 = (k / n) * Math.PI * 2;
        ctx[k ? 'lineTo' : 'moveTo'](Math.cos(a0) * r * 0.45, Math.sin(a0) * r * 0.45);
      }
      ctx.fill();
      break;
    }
    default:
  }
  ctx.restore();

  // concentric groove near the rim, like a real game disc
  ctx.strokeStyle = 'rgba(0,0,0,.28)';
  ctx.lineWidth = r * 0.035;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = rgba('#ffffff', 0.12 + 0.12 * s.gloss);
  ctx.lineWidth = r * 0.02;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.87, Math.PI * 1.05, Math.PI * 1.75); ctx.stroke();

  // specular highlight
  if (s.gloss > 0) {
    const sp = ctx.createRadialGradient(-r * 0.38, -r * 0.45, 0, -r * 0.38, -r * 0.45, r * 0.7);
    sp.addColorStop(0, `rgba(255,255,255,${0.55 * s.gloss})`);
    sp.addColorStop(0.4, `rgba(255,255,255,${0.12 * s.gloss})`);
    sp.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sp;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  }
  // rim
  ctx.strokeStyle = s.rim;
  ctx.lineWidth = r * 0.06;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.97, 0, Math.PI * 2); ctx.stroke();
}
