// Facial expression parameter sets ("moods") blended by the rig.
//
// bIn*/bOut*: inner/outer brow raise (px); lid: upper lid opening offset;
// sq: lower-lid squint; smL/smR: mouth corner smile (-1..1); mo: mouth open;
// mw: mouth width; tilt/nod: head roll/pitch; sweat, blush; gx/gy: gaze bias;
// glow: eye glow (bosses).

const BASE = { bInL: 0, bOutL: 0, bInR: 0, bOutR: 0, lid: 0, sq: 0.05, smL: 0.12, smR: 0.12, mo: 0, mw: 1, tilt: 0, nod: 0, sweat: 0, blush: 0, gx: 0, gy: 0, glow: 0 };
const M = (o) => ({ ...BASE, ...o });

export const MOODS = {
  neutral: M({}),
  happy: M({ bInL: 2, bOutL: 2.5, bInR: 2, bOutR: 2.5, sq: 0.4, lid: 0.04, smL: 0.95, smR: 0.95, mo: 0.22, mw: 1.05, tilt: 3, blush: 0.3 }),
  sad: M({ bInL: 5.5, bOutL: -2.5, bInR: 5.5, bOutR: -2.5, lid: -0.14, sq: 0.12, smL: -0.65, smR: -0.65, mw: 0.88, tilt: -4, nod: 4, gy: 0.35 }),
  angry: M({ bInL: -6, bOutL: 2, bInR: -6, bOutR: 2, lid: -0.05, sq: 0.42, smL: -0.55, smR: -0.55, mo: 0.08, mw: 0.92, nod: 2, blush: 0.25, glow: 1 }),
  thinking: M({ bInL: 4, bOutL: 6, bInR: -2.5, bOutR: -1, lid: -0.12, sq: 0.22, smL: -0.1, smR: 0.22, mw: 0.82, tilt: -5, gx: 0.5, gy: -0.55 }),
  smug: M({ bInL: 1, bOutL: 4.5, bInR: -1.5, bOutR: 0.5, lid: -0.3, sq: 0.3, smL: 0.06, smR: 0.85, tilt: 5, nod: -2, glow: 0.6 }),
  surprised: M({ bInL: 8, bOutL: 7, bInR: 8, bOutR: 7, lid: 0.22, sq: 0, smL: 0, smR: 0, mo: 0.58, mw: 0.7, nod: -3 }),
  nervous: M({ bInL: 5, bOutL: 0, bInR: 5, bOutR: 0, lid: 0.06, sq: 0.1, smL: -0.18, smR: 0.32, mo: 0.08, mw: 1.12, tilt: -2, sweat: 1, gx: -0.3 }),
};
export const MOOD_KEYS = Object.keys(BASE);
export const MOOD_NAMES = Object.keys(MOODS);
