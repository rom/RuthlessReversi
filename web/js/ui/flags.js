// Language picker with national flags, drawn as SVG (flag emoji do not
// render on every platform, e.g. Windows).

import { h, clickSound } from './dom.js';

const NS = 'http://www.w3.org/2000/svg';
let uid = 0;

/** Native names, so a player can find their language whatever is selected. */
export const LANGUAGE_NAMES = { en: 'English', sv: 'Svenska' };

function svg(tag, attrs, ...kids) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  for (const k of kids) el.append(k);
  return el;
}

/** The flag for a language as an <svg> element (3:2 box). */
export function flag(lang) {
  if (lang === 'sv') {
    // Sweden: blue field, yellow Nordic cross (proportions 5:2:9 by 4:2:4)
    return svg('svg', { viewBox: '0 0 16 10', class: 'flag', 'aria-hidden': 'true', preserveAspectRatio: 'xMidYMid slice' },
      svg('rect', { width: 16, height: 10, fill: '#006aa7' }),
      svg('rect', { x: 5, width: 2, height: 10, fill: '#fecc02' }),
      svg('rect', { y: 4, width: 16, height: 2, fill: '#fecc02' }));
  }
  // United Kingdom: Union Flag
  const id = 'uf' + ++uid;
  const diag = 'M0,0 L60,30 M60,0 L0,30';
  return svg('svg', { viewBox: '0 0 60 30', class: 'flag', 'aria-hidden': 'true', preserveAspectRatio: 'xMidYMid slice' },
    svg('clipPath', { id: id + 's' }, svg('path', { d: 'M0,0 v30 h60 v-30 z' })),
    svg('clipPath', { id: id + 't' }, svg('path', { d: 'M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z' })),
    svg('g', { 'clip-path': `url(#${id}s)` },
      svg('path', { d: 'M0,0 v30 h60 v-30 z', fill: '#012169' }),
      svg('path', { d: diag, stroke: '#fff', 'stroke-width': 6 }),
      svg('path', { d: diag, 'clip-path': `url(#${id}t)`, stroke: '#c8102e', 'stroke-width': 4 }),
      svg('path', { d: 'M30,0 v30 M0,15 h60', stroke: '#fff', 'stroke-width': 10 }),
      svg('path', { d: 'M30,0 v30 M0,15 h60', stroke: '#c8102e', 'stroke-width': 6 })));
}

/**
 * A row of flag buttons. Pressing one calls onChange(lang).
 * opts.names: show the language name next to each flag.
 */
export function languagePicker(langs, value, onChange, { names = false, label = 'Language', cls = '' } = {}) {
  const wrap = h('div.lang-flags', { role: 'radiogroup', 'aria-label': label, class: cls });
  const sync = (v) => wrap.querySelectorAll('.flag-btn').forEach((b) => {
    const on = b.dataset.lang === v;
    b.classList.toggle('on', on);
    b.setAttribute('aria-checked', String(on));
  });
  for (const l of langs) {
    wrap.append(h('button.flag-btn', {
      type: 'button', role: 'radio', lang: l, title: LANGUAGE_NAMES[l] || l, 'aria-label': LANGUAGE_NAMES[l] || l,
      dataset: { lang: l },
      on: { click: () => { if (l === value) return; clickSound(); value = l; sync(l); onChange(l); } },
    }, flag(l), names ? h('span.flag-name', LANGUAGE_NAMES[l] || l) : null));
  }
  sync(value);
  return wrap;
}
