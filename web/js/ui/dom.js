// Tiny DOM helpers: h('div.class#id', {attrs, on: {click}}, ...children)

export function h(sel, attrs, ...kids) {
  if (attrs == null || typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs)) {
    if (attrs != null) kids.unshift(attrs);
    attrs = {};
  }
  const m = sel.match(/^([a-z0-9-]+)?((?:[.#][\w-]+)*)$/i);
  const el = document.createElement((m && m[1]) || 'div');
  if (m && m[2]) {
    for (const part of m[2].match(/[.#][\w-]+/g)) {
      if (part[0] === '.') el.classList.add(part.slice(1)); else el.id = part.slice(1);
    }
  }
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'on') for (const [ev, fn] of Object.entries(v)) el.addEventListener(ev, fn);
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k === 'class') el.className += ' ' + v;
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  append(el, kids);
  return el;
}

function append(el, kids) {
  for (const k of kids) {
    if (k == null || k === false) continue;
    if (Array.isArray(k)) append(el, k);
    else el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  }
}

/** A button that plays the click sound (set by the app). */
export let clickSound = () => {};
export function setClickSound(fn) { clickSound = fn; }

export function btn(label, onClick, cls = '') {
  return h('button.btn' + (cls ? '.' + cls.split(' ').join('.') : ''), { type: 'button', on: { click: (e) => { clickSound(); onClick(e); } } }, label);
}

/** Segmented control: options [{value, label}], returns element. */
export function segmented(options, value, onChange, cls = '') {
  const wrap = h('div.seg' + (cls ? '.' + cls : ''), { role: 'radiogroup' });
  const render = () => {
    wrap.replaceChildren(...options.map((o) => h('button.seg-btn', {
      type: 'button', role: 'radio', 'aria-checked': String(o.value === value), class: o.value === value ? 'on' : '',
      title: o.title || '', on: { click: () => { clickSound(); value = o.value; render(); onChange(o.value); } },
    }, o.label)));
  };
  render();
  return wrap;
}

export function slider(value, onInput, { min = 0, max = 1, step = 0.05 } = {}) {
  return h('input.slider', { type: 'range', min, max, step, value, on: { input: (e) => onInput(Number(e.target.value)) } });
}

export function toggle(value, onChange) {
  const b = h('button.toggle', { type: 'button', role: 'switch', 'aria-checked': String(!!value) });
  b.classList.toggle('on', !!value);
  b.addEventListener('click', () => {
    clickSound();
    value = !value;
    b.classList.toggle('on', value);
    b.setAttribute('aria-checked', String(value));
    onChange(value);
  });
  return b;
}

/** Moves keyboard focus between focusable elements of a screen with arrow keys. */
export function focusables(root) {
  return [...root.querySelectorAll('button:not([disabled]), input, select, [tabindex="0"]')].filter((e) => e.offsetParent !== null);
}
