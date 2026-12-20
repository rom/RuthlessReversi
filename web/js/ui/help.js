// Online help: tabs with the rules, variants, campaign, controls and
// strategy, all from the translation files (help.* keys).

import { h } from './dom.js';
import { VARIANT_IDS } from '../engine/rules.js';
import { settings, ACTIONS, keyLabel } from '../settings.js';

const TOPICS = ['play', 'variants', 'campaign', 'controls', 'strategy', 'about'];

export function renderHelp(topic, { t, inArcade }) {
  const tabs = h('div.set-tabs');
  const body = h('div.help-body', { tabindex: '0' });
  let cur = TOPICS.includes(topic) ? topic : 'play';
  const paras = (key) => {
    const v = t(key);
    return (Array.isArray(v) ? v : [v]).map((p) => (p.startsWith('• ') ? h('li', p.slice(2)) : h('p', p)));
  };
  const group = (items) => {
    // wrap consecutive <li> in a <ul>
    const out = [];
    let ul = null;
    for (const el of items) {
      if (el.tagName === 'LI') { if (!ul) { ul = h('ul'); out.push(ul); } ul.append(el); } else { ul = null; out.push(el); }
    }
    return out;
  };
  const render = () => {
    tabs.replaceChildren(...TOPICS.map((tp) => h('button.tab', { type: 'button', class: tp === cur ? 'on' : '', on: { click: () => { cur = tp; render(); } } }, t('help.tab.' + tp))));
    let content;
    switch (cur) {
      case 'variants':
        content = [
          ...group(paras('help.variantsIntro')),
          ...VARIANT_IDS.map((v) => h('div.help-variant', h('h4', t('variant.' + v)), h('p', t('variantDesc.' + v)), h('p.small', t('variantLong.' + v)))),
          h('h4', t('rules.custom')), ...group(paras('help.customRules')),
        ];
        break;
      case 'controls':
        content = [
          ...group(paras('help.controlsIntro')),
          h('table.keys-table', h('tbody', ACTIONS.map((a) => h('tr', h('td', t('action.' + a)), h('td', (settings.keys[a] || []).map(keyLabel).join(' / ') || '—'))))),
          ...group(paras('help.gamepad')),
          ...group(paras('help.touch')),
          inArcade ? h('div.arcade-note', ...group(paras('help.arcade'))) : null,
        ];
        break;
      default:
        content = group(paras('help.' + cur));
    }
    body.replaceChildren(...content.filter(Boolean));
    body.scrollTop = 0;
  };
  render();
  return [tabs, body];
}
