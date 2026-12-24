// Ruthless Reversi: the application. Screens (title, campaign map, quick
// match, top 10, settings, help, pause, results), the flow between them, the
// campaign progress and the demo mode.

import { t, pick, setLanguage, getLanguage, fmt, apply as applyI18n, LANGUAGES } from './i18n.js';
import { languagePicker, LANGUAGE_NAMES } from './ui/flags.js';
import { mountFlags, showFlags } from './ui/langflags.js';
import {
  settings, setSetting, saveSettings, profile, saveProfile, resetProfile, resetSettings,
  ACTIONS, DEFAULT_KEYS, THEMES, DISC_SKINS, ANIM_SPEEDS, keyLabel,
} from './settings.js';
import { h, btn, segmented, slider, toggle, focusables, setClickSound } from './ui/dom.js';
import { renderHelp } from './ui/help.js';
import { Stage, art } from './stage.js';
import { Match } from './game.js';
import { makeRules, VARIANT_IDS, OPTION_VALUES, BLACK, WHITE, count } from './engine/rules.js';
import {
  LEVELS, levelInfo, skillFor, quickSkill, scoreForWin, xpForWin, rankForXp, rankTitleKey, DIFFICULTIES, START_CHIPS, VENUE_ORDER,
} from './engine/campaign.js';
import { audio, trackForLevel } from './audio/engine.js';
import { getScores, submitScore } from './api.js';
import { inArcade, exitToArcade } from './arcade.js';
import { captureKey, onAction, onAnyInput } from './input.js';
import { THEME_DEFS, SKIN_DEFS, paintDiscFace } from './render/skins.js';

const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class App {
  constructor(cfg) {
    this.cfg = cfg;
    this.stage = new Stage();
    this.match = null;
    this.screen = null; // name of the open screen
    this.screenStack = [];
    this.redrawing = false; // building the open screen again in another language
    this.demo = false;
    this.idleTimer = 0;
    this.version = cfg.version || 'dev';
    this.maxName = cfg.maxNameLength || 16;
  }

  async start() {
    setClickSound(() => audio.sfx('click'));
    this.bindHud();
    mountFlags(Object.fromEntries(LANGUAGES.map((l) => [l, LANGUAGE_NAMES[l]])), (l) => { audio.sfx('click'); this.changeLanguage(l); });
    showFlags(true);
    onAction((a, info) => this.onAction(a, info));
    onAnyInput((e) => this.onAnyInput(e));
    this.bindBoardPointer();
    await this.stage.setView(settings.view);
    this.applyAudioSettings();
    this.showTitle();
  }

  applyAudioSettings() {
    audio.setMusicVolume(settings.musicVol);
    audio.setSfxVolume(settings.sfxVol);
    audio.setMuted(settings.muted);
    $('btn-mute').textContent = settings.muted ? '🔇' : '🔊';
  }

  /** Switches the language of the HUD and the open screen; screens below it follow when they show again. */
  async changeLanguage(l) {
    setSetting('lang', l);
    await setLanguage(l);
    if (this.match) this.buildHud();
    this.redraw();
  }

  // ---- generic screen handling ------------------------------------------------------

  /** Builds the open screen again: its redraw calls openScreen, which then only swaps the element. */
  redraw() {
    if (!this.screen) return;
    this.redrawing = true;
    try { this.redrawFn(); } finally { this.redrawing = false; }
    this.screenLang = getLanguage();
  }

  openScreen(name, el, { overlay = false, back = null, redraw } = {}) {
    const root = $('screen');
    if (this.redrawing) {
      root.replaceChildren(el);
      applyI18n(root);
      this.redrawFn = redraw;
      (el.querySelector('[autofocus]') || focusables(el)[0])?.focus({ preventScroll: true });
      return;
    }
    if (!overlay) this.screenStack = [];
    else if (this.screen) this.screenStack.push({ name: this.screen, el: root.firstElementChild, back: this.backFn, redraw: this.redrawFn, lang: this.screenLang });
    this.screen = name;
    this.backFn = back;
    this.redrawFn = redraw;
    this.screenLang = getLanguage();
    root.replaceChildren(el);
    root.hidden = false;
    root.dataset.screen = name;
    applyI18n(root);
    el.classList.add('enter');
    const first = el.querySelector('[autofocus]') || focusables(el)[0];
    first?.focus({ preventScroll: true });
    audio.sfx('open');
  }

  closeScreen() {
    const root = $('screen');
    const prev = this.screenStack.pop();
    if (prev) {
      this.screen = prev.name;
      this.backFn = prev.back;
      this.redrawFn = prev.redraw;
      root.replaceChildren(prev.el);
      if (prev.lang !== getLanguage()) this.redraw();
      focusables(prev.el)[0]?.focus({ preventScroll: true });
    } else {
      this.screen = null;
      this.backFn = null;
      root.replaceChildren();
      root.hidden = true;
    }
    audio.sfx('close');
  }

  back() {
    if (this.backFn) return this.backFn();
    this.closeScreen();
  }

  panel(title, body, { cls = '', footer = null, wide = false } = {}) {
    return h('section.panel' + (wide ? '.wide' : '') + (cls ? '.' + cls.trim().split(/\s+/).join('.') : ''), { role: 'dialog', 'aria-label': title },
      h('header.panel-head', h('h2', title), h('button.icon-btn.close', { type: 'button', 'aria-label': t('ui.back'), title: t('ui.back'), on: { click: () => { audio.sfx('click'); this.back(); } } }, '✕')),
      h('div.panel-body', body),
      footer ? h('footer.panel-foot', footer) : null);
  }

  toast(text, kind = '') {
    const el = $('toast');
    const item = h('div.toast-item' + (kind ? '.' + kind : ''), text);
    el.append(item);
    setTimeout(() => item.classList.add('out'), 2400);
    setTimeout(() => item.remove(), 2900);
  }

  // ---- input ---------------------------------------------------------------------

  onAnyInput(e) {
    audio.unlock();
    this.resetIdle();
    if (this.demo && (e.type === 'keydown' || e.type === 'pointerdown' || e.type === 'gamepad')) {
      if (e.type === 'keydown' && ['ShiftLeft', 'ShiftRight', 'ControlLeft', 'AltLeft', 'MetaLeft'].includes(e.code)) return;
      e.preventDefault?.();
      e.stopPropagation?.();
      this.stopDemo();
    }
  }

  onAction(a, info) {
    if (this.demo) return true;
    if (this.cine) return false; // cinematics handle their own keys
    if (a === 'mute') { this.toggleMute(); return true; }
    if (a === 'help' && this.screen !== 'help') { this.showHelp(); return true; }
    if (this.screen) {
      const root = $('screen');
      if (a === 'pause') { this.back(); return true; }
      const list = focusables(root);
      const i = list.indexOf(document.activeElement);
      const tag = document.activeElement?.tagName;
      if (a === 'place') {
        if (info.source === 'key' && (info.event.code === 'Space' || info.event.code === 'Enter') && (tag === 'BUTTON' || tag === 'INPUT')) return false;
        document.activeElement?.click?.();
        return true;
      }
      if (['up', 'down', 'left', 'right'].includes(a)) {
        if (tag === 'INPUT' && document.activeElement.type === 'range' && (a === 'left' || a === 'right')) return false;
        if (tag === 'INPUT' && document.activeElement.type === 'text' && (a === 'left' || a === 'right')) return false;
        const step = a === 'up' || a === 'left' ? -1 : 1;
        const n = list[(i + step + list.length) % list.length];
        n?.focus();
        n?.scrollIntoView?.({ block: 'nearest' });
        audio.sfx('hover', { volume: 0.4 });
        return true;
      }
      return false;
    }
    const m = this.match;
    if (!m) return false;
    switch (a) {
      case 'up': m.moveCursor(0, -1); break;
      case 'down': m.moveCursor(0, 1); break;
      case 'left': m.moveCursor(-1, 0); break;
      case 'right': m.moveCursor(1, 0); break;
      case 'place': m.placeAtCursor(); break;
      case 'hint': m.showHint(); break;
      case 'undo': m.takeBack(); break;
      case 'view': this.toggleView(); break;
      case 'camera': this.stage.board3d?.cycleCamera(); break;
      case 'pause': this.showPause(); break;
      default: return false;
    }
    return true;
  }

  bindBoardPointer() {
    for (const c of [this.stage.el.b2, this.stage.el.b3]) {
      c.addEventListener('pointermove', (e) => {
        if (!this.match || e.pointerType === 'touch') return;
        this.match.hoverCell(this.stage.board.pick(e.clientX, e.clientY));
      });
      c.addEventListener('pointerleave', () => this.match?.hoverCell(-1));
      c.addEventListener('pointerdown', (e) => {
        if (!this.match || this.screen) return;
        const idx = this.stage.board.pick(e.clientX, e.clientY);
        if (idx >= 0) this.match.tapCell(idx, e.pointerType === 'touch');
      });
    }
  }

  bindHud() {
    $('btn-menu').addEventListener('click', () => { audio.sfx('click'); this.showPause(); });
    $('btn-hint').addEventListener('click', () => this.match?.showHint());
    $('btn-undo').addEventListener('click', () => this.match?.takeBack());
    $('btn-view').addEventListener('click', () => { audio.sfx('click'); this.toggleView(); });
    $('btn-cam').addEventListener('click', () => { audio.sfx('click'); this.stage.board3d?.cycleCamera(); });
    $('btn-help').addEventListener('click', () => { audio.sfx('click'); this.showHelp(); });
    $('btn-mute').addEventListener('click', () => this.toggleMute());
  }

  toggleMute() {
    audio.unlock();
    setSetting('muted', !settings.muted);
    this.applyAudioSettings();
    this.toast(settings.muted ? t('ui.muted') : t('ui.unmuted'));
  }

  async toggleView() {
    const want = this.stage.view === '3d' ? '2d' : '3d';
    const got = await this.stage.setView(want);
    if (got !== want) this.toast(t('ui.no3d'), 'warn');
    setSetting('view', got);
    this.match?.refresh();
    this.updateHud();
  }

  // ---- idle → demo ---------------------------------------------------------------------

  resetIdle() {
    clearTimeout(this.idleTimer);
    if (this.screen === 'title' && settings.demoIdle > 0 && !this.demo) {
      this.idleTimer = setTimeout(() => { if (this.screen === 'title') this.startDemo(); }, settings.demoIdle * 1000);
    }
  }

  // ---- title -------------------------------------------------------------------------------

  async showTitle() {
    this.endMatch();
    this.demo = false;
    document.body.classList.remove('demo');
    $('hud').hidden = true;
    const venue = VENUE_ORDER[Math.floor(Math.random() * VENUE_ORDER.length)];
    this.stage.setVenue(venue, Math.floor(Math.random() * 5));
    this.stage.showActorAlways = true;
    const chars = art().chars;
    const cast = chars?.ROSTER?.map((c) => c.id) || [];
    this.stage.setOpponent(cast.length ? cast[Math.floor(Math.random() * cast.length)] : null);
    this.stage.showBoard(false);
    this.stage.el.actor.hidden = false;
    this.stage.mood('smug');
    audio.playMusic('title');

    const c = profile.campaign;
    const items = [];
    if (c) items.push(btn(t('menu.continue') + ` · ${t('ui.level')} ${c.level}`, () => this.showMap(), 'primary'));
    items.push(btn(t('menu.newCampaign'), () => this.showNewCampaign(), c ? '' : 'primary'));
    items.push(btn(t('menu.quick'), () => this.showQuick(false)));
    items.push(btn(t('menu.hotseat'), () => this.showQuick(true)));
    items.push(btn(t('menu.demo'), () => this.startDemo()));
    items.push(btn(t('menu.top10'), () => this.showTop10()));
    items.push(btn(t('menu.settings'), () => this.showSettings()));
    items.push(btn(t('menu.help'), () => this.showHelp()));
    if (inArcade()) items.push(btn(t('menu.exitArcade'), () => this.leaveToArcade(), 'arcade'));

    const rank = rankForXp(profile.xp);
    const el = h('div.title-screen',
      h('div.logo', { 'aria-label': 'Ruthless Reversi' },
        h('div.logo-discs', h('i.d1'), h('i.d2'), h('i.d3'), h('i.d4')),
        h('h1', h('span.l1', 'Ruthless'), h('span.l2', 'Reversi')),
        h('p.tagline', t('title.tagline'))),
      h('nav.title-menu', items),
      h('div.title-foot',
        h('span.rankline', `${t(rankTitleKey(rank.rank))} · ${t('ui.experience')} ${rank.rank} · ${fmt.num(profile.xp)} XP`),
        h('span.version', 'v' + this.version)));
    this.openScreen('title', el, { back: () => {}, redraw: () => this.showTitle() });
    this.resetIdle();
  }

  leaveToArcade() {
    audio.stopMusic({ fade: 0.4 });
    if (!exitToArcade()) this.toast(t('ui.notInArcade'));
  }

  // ---- campaign -----------------------------------------------------------------------------

  showNewCampaign() {
    let diff = settings.difficulty;
    const name = h('input.text#cname', { type: 'text', maxlength: this.maxName, value: settings.playerName || '', placeholder: t('ui.namePh'), autocomplete: 'nickname', autofocus: true });
    const diffs = h('div.diff-grid', DIFFICULTIES.map((d) => {
      const b = h('button.diff-card', { type: 'button', class: d === diff ? 'on' : '', dataset: { d }, on: { click: () => {
        audio.sfx('click'); diff = d; diffs.querySelectorAll('.diff-card').forEach((x) => x.classList.toggle('on', x.dataset.d === d));
      } } }, h('b', t('difficulty.' + d)), h('small', t('difficultyDesc.' + d)));
      return b;
    }));
    const warn = profile.campaign ? h('p.warn', t('campaign.overwrite')) : null;
    const go = () => {
      const n = name.value.trim().slice(0, this.maxName) || t('ui.defaultName');
      setSetting('playerName', n);
      setSetting('difficulty', diff);
      profile.campaign = { name: n, difficulty: diff, level: 1, score: 0, chips: START_CHIPS, xpRun: 0, startedAt: Date.now(), playSec: 0, seenVenues: [] };
      saveProfile();
      this.closeScreen();
      this.playCinematic('intro', { opponent: 'noir', venue: 'penthouse' }).then(() => this.showMap());
    };
    name.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
    this.openScreen('newCampaign', this.panel(t('menu.newCampaign'), [
      h('label.field', h('span', t('ui.yourName')), name),
      h('h3', t('ui.difficulty')), diffs, warn,
    ], { footer: [btn(t('ui.back'), () => this.showTitle()), btn(t('campaign.start'), go, 'primary')] }), {
      back: () => this.showTitle(),
      redraw: () => { setSetting('playerName', name.value.trim().slice(0, this.maxName)); setSetting('difficulty', diff); this.showNewCampaign(); },
    });
  }

  showMap() {
    const c = profile.campaign;
    if (!c) return this.showTitle();
    this.endMatch();
    $('hud').hidden = true;
    const cur = levelInfo(c.level);
    this.stage.setVenue(cur.venue, cur.venueVariant);
    this.stage.setOpponent(cur.opponent);
    this.stage.showBoard(false);
    this.stage.el.actor.hidden = false;
    this.stage.mood('neutral');
    audio.playMusic('map');
    const { chars, scenes } = art();
    const rank = rankForXp(profile.xp);
    const venues = VENUE_ORDER.map((v, vi) => {
      const lv = LEVELS.slice(vi * 5, vi * 5 + 5);
      const thumb = h('canvas.venue-thumb', { width: 320, height: 160 });
      try { scenes?.drawVenueThumbnail?.(thumb, v, 0); } catch { /* ignore */ }
      const locked = lv[0].level > c.level;
      return h('article.venue-card' + (locked ? '.locked' : ''),
        thumb,
        h('h3', pick(scenes?.VENUE_INFO?.[v]?.name) || v),
        h('div.level-row', lv.map((L) => {
          const state = L.level < c.level ? 'done' : L.level === c.level ? 'current' : 'locked';
          const por = h('span.por');
          if (state !== 'locked' || L.champion) {
            try { const p = chars?.renderPortrait?.(L.opponent, { size: 64, mood: state === 'done' ? 'sad' : 'neutral' }); if (p) por.append(p); } catch { /* ignore */ }
          }
          return h('button.level-node.' + state + (L.champion ? '.champ' : ''), {
            type: 'button', disabled: state !== 'current',
            title: `${t('ui.level')} ${L.level}: ${chars?.getCharacter?.(L.opponent)?.name || L.opponent} · ${t('variant.' + L.variant)}`,
            on: { click: () => { audio.sfx('click'); this.playLevel(L.level); } },
          }, por, h('b', L.level), L.champion ? h('i.crown', '♛') : null);
        })));
    });
    const opp = chars?.getCharacter?.(cur.opponent);
    const body = [
      h('div.map-head',
        h('div.stat', h('small', t('ui.player')), h('b', c.name)),
        h('div.stat', h('small', t('ui.difficulty')), h('b', t('difficulty.' + c.difficulty))),
        h('div.stat', h('small', t('ui.score')), h('b', fmt.num(c.score))),
        h('div.stat', h('small', t('ui.chips')), h('b.chips', '●'.repeat(c.chips) + '○'.repeat(Math.max(0, START_CHIPS - c.chips)))),
        h('div.stat.xp', h('small', `${t('ui.experience')} ${rank.rank} · ${t(rankTitleKey(rank.rank))}`),
          h('div.xpbar', h('i', { style: { width: Math.round(rank.progress * 100) + '%' } })), h('small', `${fmt.num(profile.xp)} XP`))),
      h('div.next-match',
        h('div.next-info',
          h('small', `${t('ui.level')} ${cur.level} / 40` + (cur.champion === 2 ? ' · ' + t('campaign.megaboss') : cur.champion ? ' · ' + t('campaign.champion') : '')),
          h('h3', opp ? `${opp.name}` : cur.opponent),
          h('p', opp ? pick(opp.title) : ''),
          h('p.variant-line', `${t('variant.' + cur.variant)} — ${t('variantDesc.' + cur.variant)}`)),
        btn(t('campaign.play'), () => this.playLevel(c.level), 'primary big')),
      h('div.venues', venues),
    ];
    this.openScreen('map', this.panel(t('campaign.title'), body, {
      wide: true, cls: 'map',
      footer: [btn(t('ui.title'), () => this.showTitle()), btn(t('campaign.retire'), () => this.confirmRetire())],
    }), { back: () => this.showTitle(), redraw: () => this.showMap() });
  }

  confirmRetire() {
    this.openScreen('confirm', this.panel(t('campaign.retire'), [h('p', t('campaign.retireConfirm'))], {
      footer: [btn(t('ui.no'), () => this.closeScreen()), btn(t('ui.yes'), () => this.campaignOver(false), 'danger')],
    }), { overlay: true, redraw: () => this.confirmRetire() });
  }

  async playLevel(level) {
    const c = profile.campaign;
    if (!c) return;
    const L = levelInfo(level);
    this.closeAll();
    this.stage.setVenue(L.venue, L.venueVariant);
    const chars = art().chars;
    const opp = chars?.getCharacter?.(L.opponent);
    if (!c.seenVenues.includes(L.venue)) {
      c.seenVenues.push(L.venue);
      saveProfile();
      await this.playCinematic('venue', { opponent: L.opponent, venue: L.venue, level });
    }
    await this.playCinematic('versus', { opponent: L.opponent, venue: L.venue, level, variantName: t('variant.' + L.variant), playerName: c.name });
    const oppColor = 3 - L.playerColor;
    const players = {
      [L.playerColor]: { kind: 'human', name: c.name },
      [oppColor]: { kind: 'ai', name: opp?.name || L.opponent, character: L.opponent, skill: skillFor(c.difficulty, level, L.champion) },
    };
    const easy = ['super_easy', 'easy', 'normal'].includes(c.difficulty);
    this.startMatch({
      mode: 'campaign', level, rules: makeRules(L.variant), players, opponentColor: oppColor,
      venue: L.venue, venueVariant: L.venueVariant, music: trackForLevel(level),
      hints: easy ? 5 : c.difficulty === 'hard' ? 2 : c.difficulty === 'super_hard' ? 1 : 0, undo: easy,
    });
  }

  // ---- quick match / hotseat -------------------------------------------------------------------

  showQuick(hotseat) {
    const { chars, scenes } = art();
    const roster = chars?.ROSTER || [];
    const cfg = {
      variant: settings.variant, opponent: roster[0]?.id || 'greta', venue: 'garden', difficulty: settings.difficulty,
      color: 'black', custom: false, ...this.lastQuick,
    };
    const opts = { ...makeRules(cfg.variant), ...(cfg.overrides || {}) };
    const sec = (title, ...kids) => h('section.opt', h('h3', title), ...kids);

    const oppGrid = h('div.opp-grid', roster.map((r) => {
      const b = h('button.opp', { type: 'button', class: r.id === cfg.opponent ? 'on' : '', title: r.name, dataset: { id: r.id },
        on: { click: () => { audio.sfx('click'); cfg.opponent = r.id; oppGrid.querySelectorAll('.opp').forEach((x) => x.classList.toggle('on', x.dataset.id === r.id)); oppInfo.textContent = `${r.name} — ${pick(r.title)}`; } } });
      try { const p = chars.renderPortrait(r.id, { size: 72 }); if (p) b.append(p); } catch { /* ignore */ }
      b.append(h('small', r.name.split(' ')[0]));
      return b;
    }));
    const sel = roster.find((r) => r.id === cfg.opponent);
    const oppInfo = h('p.opp-info', sel ? `${sel.name} — ${pick(sel.title)}` : '');

    const venueRow = h('div.venue-row', VENUE_ORDER.map((v) => {
      const c = h('canvas', { width: 200, height: 110 });
      try { scenes?.drawVenueThumbnail?.(c, v, 0); } catch { /* ignore */ }
      return h('button.venue-pick', { type: 'button', class: v === cfg.venue ? 'on' : '', dataset: { v }, on: { click: () => {
        audio.sfx('click'); cfg.venue = v; venueRow.querySelectorAll('.venue-pick').forEach((x) => x.classList.toggle('on', x.dataset.v === v));
      } } }, c, h('small', pick(scenes?.VENUE_INFO?.[v]?.name) || v));
    }));

    const ruleBox = h('div.rule-box');
    const variantDesc = h('p.variant-desc', t('variantDesc.' + cfg.variant));
    const renderRules = () => {
      const row = (key, values, label) => h('div.rule-row', h('span', t('rules.' + key)),
        segmented(values.map((v) => ({ value: v, label: label(v) })), opts[key], (v) => { opts[key] = v; cfg.custom = true; }));
      ruleBox.replaceChildren(
        row('size', OPTION_VALUES.size, (v) => `${v}×${v}`),
        row('opening', OPTION_VALUES.opening, (v) => t('rules.opening_' + v)),
        row('shape', OPTION_VALUES.shape, (v) => t('rules.shape_' + v)),
        row('holes', OPTION_VALUES.holes, (v) => String(v)),
        row('misere', OPTION_VALUES.misere, (v) => (v ? t('rules.fewest') : t('rules.most'))),
        row('scoring', OPTION_VALUES.scoring, (v) => t('rules.scoring_' + v)),
        row('clock', OPTION_VALUES.clock, (v) => (v ? `${v / 60} min` : t('rules.noClock'))),
        row('first', OPTION_VALUES.first, (v) => (v === BLACK ? t('ui.black') : t('ui.white'))));
    };
    renderRules();
    const variantSeg = segmented(VARIANT_IDS.map((v) => ({ value: v, label: t('variant.' + v), title: t('variantDesc.' + v) })), cfg.variant, (v) => {
      cfg.variant = v; Object.assign(opts, makeRules(v)); cfg.custom = false; variantDesc.textContent = t('variantDesc.' + v); renderRules();
    }, 'wrap');

    let name2 = null;
    const names = [t('ui.player1'), t('ui.player2')]; // the default names, which follow the language
    const body = [
      sec(t('ui.variant'), variantSeg, variantDesc, h('details.custom-rules', h('summary', t('rules.custom')), ruleBox)),
    ];
    if (hotseat) {
      name2 = h('input.text', { type: 'text', maxlength: this.maxName, value: cfg.name2 || t('ui.player2'), placeholder: t('ui.player2') });
      body.push(sec(t('ui.players'), h('div.two-names',
        h('label.field', h('span', '⚫ ' + t('ui.black')), h('input.text#p1', { type: 'text', maxlength: this.maxName, value: settings.playerName || t('ui.player1') })),
        h('label.field', h('span', '⚪ ' + t('ui.white')), name2))));
    } else {
      body.push(sec(t('ui.opponent'), oppGrid, oppInfo));
      body.push(sec(t('ui.difficulty'), segmented(DIFFICULTIES.map((d) => ({ value: d, label: t('difficulty.' + d) })), cfg.difficulty, (v) => { cfg.difficulty = v; }, 'wrap')));
      body.push(sec(t('ui.yourColor'), segmented([{ value: 'black', label: '⚫ ' + t('ui.black') }, { value: 'white', label: '⚪ ' + t('ui.white') }, { value: 'random', label: '🎲 ' + t('ui.random') }], cfg.color, (v) => { cfg.color = v; })));
    }
    body.push(sec(t('ui.venue'), venueRow));

    const go = () => {
      const rules = makeRules(cfg.variant, cfg.custom ? opts : {});
      cfg.overrides = cfg.custom ? { ...opts } : null;
      this.lastQuick = { ...cfg };
      setSetting('variant', cfg.variant);
      const venueIdx = VENUE_ORDER.indexOf(cfg.venue);
      const music = trackForLevel(venueIdx * 5 + 1 + Math.floor(Math.random() * 5));
      let players, oppColor = 0;
      if (hotseat) {
        const p1 = $('p1')?.value.trim() || t('ui.player1');
        cfg.name2 = name2.value.trim() || t('ui.player2');
        players = { 1: { kind: 'human', name: p1 }, 2: { kind: 'human', name: cfg.name2 } };
      } else {
        const me = cfg.color === 'random' ? (Math.random() < 0.5 ? BLACK : WHITE) : cfg.color === 'white' ? WHITE : BLACK;
        oppColor = 3 - me;
        const o = roster.find((r) => r.id === cfg.opponent);
        players = { [me]: { kind: 'human', name: settings.playerName || t('ui.you') }, [oppColor]: { kind: 'ai', name: o?.name || cfg.opponent, character: cfg.opponent, skill: quickSkill(cfg.difficulty) } };
        setSetting('difficulty', cfg.difficulty);
      }
      this.closeAll();
      this.stage.setVenue(cfg.venue, Math.floor(Math.random() * 5));
      this.startMatch({ mode: hotseat ? 'hotseat' : 'quick', rules, players, opponentColor: oppColor, venue: cfg.venue, music, hints: Infinity, undo: true, difficulty: cfg.difficulty });
    };
    this.openScreen('quick', this.panel(hotseat ? t('menu.hotseat') : t('menu.quick'), body, {
      wide: true, footer: [btn(t('ui.back'), () => this.showTitle()), btn(t('ui.start'), go, 'primary')],
    }), {
      back: () => this.showTitle(),
      redraw: () => { // with the choices made so far
        const p1 = $('p1')?.value, first = p1 === names[0];
        this.lastQuick = { ...cfg, overrides: cfg.custom ? { ...opts } : null, ...(name2 && { name2: name2.value === names[1] ? '' : name2.value }) };
        this.showQuick(hotseat);
        if (hotseat && !first) $('p1').value = p1;
      },
    });
  }

  // ---- playing ---------------------------------------------------------------------------------

  closeAll() {
    this.screenStack = [];
    this.screen = null;
    this.backFn = null;
    $('screen').replaceChildren();
    $('screen').hidden = true;
  }

  endMatch() {
    if (this.match) { this.match.destroy(); this.match = null; }
    this.stage.hideBubble();
    $('hud').hidden = true;
    $('demo-banner').hidden = true;
  }

  startMatch(cfg) {
    this.endMatch();
    this.matchCfg = cfg;
    this.stage.showActorAlways = false;
    if (cfg.venue && cfg.venue !== this.stage.venue) this.stage.setVenue(cfg.venue, cfg.venueVariant || 0);
    const oppChar = cfg.opponentColor ? cfg.players[cfg.opponentColor].character : null;
    this.stage.setOpponent(oppChar);
    this.stage.el.actor.hidden = !oppChar;
    this.stage.showBoard(true);
    $('hud').hidden = false;
    $('demo-banner').hidden = cfg.mode !== 'demo';
    audio.playMusic(cfg.music || 'level-1');
    const m = new Match({
      ...cfg, stage: this.stage, seed: (Math.random() * 1e9) | 0, t,
      onUpdate: () => this.updateHud(),
      onEnd: (mm, res) => this.onMatchEnd(mm, res),
      onToast: (text, kind) => this.toast(text, kind),
    });
    this.match = m;
    this.buildHud();
    m.start();
    if (oppChar && cfg.mode !== 'demo') {
      setTimeout(() => m.speak('intro', true), 600);
    }
  }

  buildHud() {
    const m = this.match;
    const cfg = this.matchCfg;
    const { chars } = art();
    const pill = (c) => {
      const p = m.players[c];
      const por = h('span.pill-por');
      if (p.character) { try { const el = chars?.renderPortrait?.(p.character, { size: 48 }); if (el) por.append(el); } catch { /* ignore */ } }
      return h('div.pill', { dataset: { c } },
        h('i.disc.c' + c), por,
        h('span.pill-name', p.name),
        h('b.pill-count', '2'),
        h('span.pill-clock'));
    };
    $('hud-pills').replaceChildren(pill(BLACK), h('div.turn', h('i.turn-dot')), pill(WHITE));
    let title = '';
    if (cfg.mode === 'campaign') title = `${t('ui.level')} ${cfg.level} · ${t('variant.' + cfg.rules.variant)}`;
    else if (cfg.mode === 'demo') title = `${t('game.demo')} · ${t('variant.' + cfg.rules.variant)}`;
    else title = t('variant.' + cfg.rules.variant);
    $('hud-title').textContent = title;
    this.updateHud();
  }

  updateHud() {
    const m = this.match;
    if (!m) return;
    const c = count(m.g);
    for (const col of [BLACK, WHITE]) {
      const pill = $('hud-pills').querySelector(`.pill[data-c="${col}"]`);
      if (!pill) continue;
      pill.querySelector('.pill-count').textContent = col === BLACK ? c.black : c.white;
      pill.classList.toggle('active', !m.ended && m.g.toMove === col);
      const clk = pill.querySelector('.pill-clock');
      if (m.rules.clock) {
        const s = Math.ceil(m.clock[col] / 1000);
        clk.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
        clk.classList.toggle('low', s <= 10);
      } else clk.textContent = '';
    }
    const dot = $('hud-pills').querySelector('.turn-dot');
    if (dot) dot.className = 'turn-dot c' + m.g.toMove;
    const hintsLeft = m.hints === Infinity ? '' : String(Math.max(0, m.hints - m.hintsUsed));
    $('btn-hint').dataset.badge = hintsLeft;
    $('btn-hint').disabled = !m.canAct() || m.hints - m.hintsUsed <= 0;
    $('btn-undo').disabled = !m.canUndo();
    $('btn-undo').hidden = !m.undo;
    $('btn-view').textContent = this.stage.view === '3d' ? '2D' : '3D';
    $('btn-cam').hidden = this.stage.view !== '3d';
    let status = '';
    if (!m.ended) {
      const p = m.players[m.g.toMove];
      if (m.g.setup > 0) status = t('game.setup', { name: p.name });
      else status = p.kind === 'human' ? (m.mode === 'hotseat' ? t('game.turnOf', { name: p.name }) : t('game.yourTurn')) : t('game.thinking', { name: p.name });
    }
    $('status').textContent = status;
  }

  // ---- pause -----------------------------------------------------------------------------------

  showPause() {
    if (!this.match || (this.screen && !this.redrawing)) return;
    this.match.setPaused(true);
    this.stage.pause(true);
    if (!this.redrawing) audio.sfx('open');
    const resume = () => { this.closeScreen(); this.match?.setPaused(false); this.stage.pause(false); };
    const m = this.match;
    const items = [
      btn(t('pause.resume'), resume, 'primary'),
      btn(t('pause.rules'), () => this.showHelp('variants')),
      btn(t('menu.settings'), () => this.showSettings()),
      btn(t('menu.help'), () => this.showHelp()),
    ];
    if (m.mode !== 'campaign' && m.mode !== 'demo') items.push(btn(t('pause.restart'), () => { this.closeAll(); this.startMatch(this.matchCfg); }));
    if (m.mode === 'campaign') items.push(btn(t('pause.resign'), () => { this.closeAll(); m.setPaused(false); this.stage.pause(false); m.resign(); }, 'danger'));
    items.push(btn(m.mode === 'campaign' ? t('pause.toMap') : t('pause.quit'), () => {
      this.closeAll(); this.stage.pause(false);
      if (m.mode === 'campaign') this.showMap(); else this.showTitle();
    }));
    if (inArcade()) items.push(btn(t('menu.exitArcade'), () => this.leaveToArcade(), 'arcade'));
    this.openScreen('pause', this.panel(t('pause.title'), h('nav.menu-list', items)), { back: resume, redraw: () => this.showPause() });
  }

  // ---- end of a match ------------------------------------------------------------------------

  async onMatchEnd(m, res) {
    if (m !== this.match) return;
    const cfg = this.matchCfg;
    if (cfg.mode === 'demo') {
      await sleep(2600);
      if (this.demo && m === this.match) this.nextDemo();
      return;
    }
    await sleep(700);
    const human = [BLACK, WHITE].find((c) => m.players[c].kind === 'human');
    const oppColor = cfg.opponentColor;
    let outcome;
    if (cfg.mode === 'hotseat') outcome = res.winner ? 'hotseatWin' : 'draw';
    else outcome = res.winner === human ? 'win' : res.winner === 0 ? 'draw' : 'lose';
    const oppId = oppColor ? m.players[oppColor].character : null;
    const { chars } = art();

    if (outcome === 'win') { audio.sfx('win'); audio.playMusic('victory'); }
    else if (outcome === 'lose') { audio.sfx('lose'); audio.playMusic('defeat'); }
    else { audio.sfx('draw'); }
    if (oppId) {
      if (outcome === 'win') { this.stage.mood('sad'); this.stage.gesture('defeat'); }
      else if (outcome === 'lose') { this.stage.mood('happy'); this.stage.gesture('celebrate'); }
      const line = chars?.quote?.(oppId, outcome === 'win' ? 'lose' : outcome === 'lose' ? 'win' : 'taunt', getLanguage());
      if (line) this.stage.say(line);
    }

    // campaign bookkeeping
    let gainedScore = 0, gainedXp = 0, rankUp = false;
    const before = rankForXp(profile.xp);
    const margin = Math.abs(res.black - res.white);
    if (cfg.mode === 'campaign') {
      const c = profile.campaign;
      c.playSec += res.durationSec;
      const L = levelInfo(cfg.level);
      if (outcome === 'win') {
        const tl = m.rules.clock ? m.clock[human] / 1000 : 0;
        gainedScore = scoreForWin({ level: cfg.level, difficulty: c.difficulty, margin, corners: res.corners[human], champion: L.champion, timeLeft: tl });
        gainedXp = xpForWin({ level: cfg.level, difficulty: c.difficulty, margin, corners: res.corners[human], champion: L.champion });
        c.score += gainedScore;
        c.xpRun += gainedXp;
        if (L.champion === 1 && c.chips < START_CHIPS) c.chips++;
        profile.wins++;
        profile.beaten[oppId] = (profile.beaten[oppId] || 0) + 1;
        profile.bestLevel = Math.max(profile.bestLevel, cfg.level);
      } else if (outcome === 'lose') {
        c.chips--;
        profile.losses++;
        gainedXp = Math.round(15 + cfg.level * 2);
      } else {
        profile.draws++;
        gainedXp = Math.round(30 + cfg.level * 4);
      }
      profile.xp += gainedXp;
      saveProfile();
      await this.playCinematic(outcome === 'win' ? (L.champion ? 'champion' : 'victory') : 'defeat', { opponent: oppId, venue: cfg.venue, level: cfg.level, xp: gainedXp, playerName: c.name });
    } else if (cfg.mode === 'quick' && outcome !== 'lose') {
      gainedXp = Math.round((outcome === 'win' ? 40 + margin : 15) * ({ super_easy: 0.5, easy: 0.75, normal: 1, hard: 1.5, super_hard: 2, insane: 3 }[cfg.difficulty] || 1));
      profile.xp += gainedXp;
      if (outcome === 'win') profile.wins++;
      saveProfile();
    }
    const after = rankForXp(profile.xp);
    rankUp = after.rank > before.rank;
    this.showResult({ m, res, outcome, gainedScore, gainedXp, before, after, rankUp, human });
  }

  showResult(result) {
    const { m, res, outcome, gainedScore, gainedXp, before, after, rankUp } = result;
    const again = this.redrawing; // no count-up or sounds a second time
    const cfg = this.matchCfg;
    const c = profile.campaign;
    let head;
    if (outcome === 'hotseatWin') head = t('result.winsName', { name: m.players[res.winner].name });
    else head = t('result.' + outcome);
    const xpNum = h('b.count-up', '0');
    const scoreNum = h('b.count-up', '0');
    const bar = h('i', { style: { width: Math.round(before.progress * 100) + '%' } });
    const rows = [
      h('div.final-count', h('span', h('i.disc.c1'), res.black), h('em', '—'), h('span', h('i.disc.c2'), res.white)),
      res.timeout ? h('p', t('game.timeout', { name: m.players[res.timeout].name })) : null,
      m.rules.misere ? h('p.small', t('result.misereNote')) : null,
    ];
    if (cfg.mode === 'campaign') {
      rows.push(h('div.result-stats',
        h('div.stat', h('small', t('result.levelScore')), scoreNum),
        h('div.stat', h('small', t('result.totalScore')), h('b', fmt.num(c.score))),
        h('div.stat', h('small', 'XP'), xpNum),
        h('div.stat', h('small', t('ui.chips')), h('b.chips', '●'.repeat(Math.max(0, c.chips)) + '○'.repeat(Math.max(0, START_CHIPS - c.chips))))));
    } else if (gainedXp) {
      rows.push(h('div.result-stats', h('div.stat', h('small', 'XP'), xpNum)));
    }
    rows.push(h('div.xp-line', h('small', `${t('ui.experience')} ${after.rank} · ${t(rankTitleKey(after.rank))}`), h('div.xpbar', bar)));
    if (rankUp) rows.push(h('p.rankup', '★ ' + t('result.rankUp', { rank: after.rank, title: t(rankTitleKey(after.rank)) })));

    const footer = [];
    if (cfg.mode === 'campaign') {
      if (outcome === 'win') {
        if (cfg.level >= 40) {
          footer.push(btn(t('result.finale'), () => this.campaignComplete(), 'primary'));
        } else {
          footer.push(btn(t('result.next'), () => {
            profile.campaign.level = cfg.level + 1; saveProfile(); this.closeAll(); this.playLevel(cfg.level + 1);
          }, 'primary'));
          footer.push(btn(t('result.map'), () => { profile.campaign.level = cfg.level + 1; saveProfile(); this.showMap(); }));
        }
      } else if (c.chips <= 0) {
        footer.push(btn(t('result.gameOver'), () => this.campaignOver(false), 'primary'));
      } else {
        footer.push(btn(t('result.retry'), () => { this.closeAll(); this.playLevel(cfg.level); }, 'primary'));
        footer.push(btn(t('result.map'), () => this.showMap()));
      }
    } else {
      footer.push(btn(t('result.again'), () => { this.closeAll(); this.startMatch(this.matchCfg); }, 'primary'));
      footer.push(btn(t('ui.title'), () => this.showTitle()));
    }
    this.openScreen('result', this.panel(head, rows, { cls: 'result ' + outcome, footer }), { back: () => footer[0].click(), redraw: () => this.showResult(result) });
    // count-up animation and XP bar fill
    const dur = again ? 1 : 1100;
    const t0 = performance.now();
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      const e = 1 - (1 - p) ** 3;
      xpNum.textContent = '+' + fmt.num(Math.round(gainedXp * e));
      scoreNum.textContent = '+' + fmt.num(Math.round(gainedScore * e));
      if (p < 1) { if (Math.random() < 0.3) audio.sfx('xpTick'); requestAnimationFrame(tick); }
      else {
        bar.style.width = Math.round(after.progress * 100) + '%';
        if (rankUp && !again) audio.sfx('levelUp');
      }
    };
    if (gainedXp || gainedScore) requestAnimationFrame(tick);
    if (rankUp) bar.style.width = '100%';
  }

  async campaignComplete() {
    this.closeAll();
    this.endMatch();
    audio.playMusic('finale');
    await this.playCinematic('finale', { opponent: 'noir', venue: 'penthouse', playerName: profile.campaign?.name });
    await this.campaignOver(true);
  }

  async campaignOver(completed) {
    const c = profile.campaign;
    if (!c) return this.showTitle();
    const level = completed ? 40 : Math.max(1, c.level);
    const entry = {
      name: c.name, score: c.score, level, difficulty: c.difficulty, variant: 'campaign',
      xp: c.xpRun, durationSec: Math.max(c.playSec, 20 * level),
    };
    profile.campaign = null;
    saveProfile();
    this.closeAll();
    this.endMatch();
    let res = null;
    if (c.score > 0) res = await submitScore(entry);
    const body = () => [
      h('p.big-score', fmt.num(c.score)),
      h('p', completed ? t('campaign.completed') : t('campaign.over', { level })),
      res?.accepted && res.rank ? h('p.rankup', t('top10.placed', { rank: res.rank, diff: t('difficulty.' + c.difficulty) })) : null,
    ];
    if (!completed) audio.playMusic('defeat');
    const show = () => this.openScreen('over', this.panel(completed ? t('campaign.championTitle') : t('result.gameOver'), body(), {
      footer: [btn(t('menu.top10'), () => this.showTop10(c.difficulty)), btn(t('ui.title'), () => this.showTitle(), 'primary')],
    }), { back: () => this.showTitle(), redraw: show });
    show();
  }

  // ---- cinematics -------------------------------------------------------------------------------

  async playCinematic(kind, opts) {
    if (!settings.cinematics && kind !== 'finale') return;
    const container = $('cine');
    let mod;
    try { mod = await import('./art/cinematics.js'); } catch (e) { console.warn('cinematics unavailable', e); return; }
    container.hidden = false;
    this.cine = true;
    if (kind === 'intro' || kind === 'finale') audio.playMusic(kind === 'intro' ? 'title' : 'finale');
    if (kind === 'champion' || (kind === 'versus' && levelInfo(opts.level || 1).champion)) audio.sfx('champion');
    try {
      await mod.playCinematic(container, kind, { lang: getLanguage(), t, reducedMotion: settings.reducedMotion, ...opts });
    } catch (e) {
      console.warn('cinematic failed', e);
    } finally {
      container.replaceChildren();
      container.hidden = true;
      this.cine = false;
    }
  }

  // ---- demo ------------------------------------------------------------------------------------

  startDemo() {
    this.closeAll();
    this.demo = true;
    document.body.classList.add('demo');
    this.nextDemo();
  }

  nextDemo() {
    const { chars } = art();
    const roster = chars?.ROSTER?.map((r) => r.id) || ['greta', 'pip'];
    const a = roster[Math.floor(Math.random() * roster.length)];
    let b = a;
    while (b === a && roster.length > 1) b = roster[Math.floor(Math.random() * roster.length)];
    const venue = VENUE_ORDER[Math.floor(Math.random() * VENUE_ORDER.length)];
    const variants = ['classic', 'classic', 'octagon', 'mini', 'grand', 'blackhole', 'anti'];
    const variant = variants[Math.floor(Math.random() * variants.length)];
    const nameOf = (id) => chars?.getCharacter?.(id)?.name || id;
    this.stage.setVenue(venue, Math.floor(Math.random() * 5));
    if (Math.random() < 0.5 && this.stage.has3d) this.stage.setView('3d'); else this.stage.setView(settings.view);
    this.startMatch({
      mode: 'demo', rules: makeRules(variant), venue,
      players: {
        1: { kind: 'ai', name: nameOf(b), character: b, skill: 45 + Math.random() * 40, timeMs: 300 },
        2: { kind: 'ai', name: nameOf(a), character: a, skill: 45 + Math.random() * 40, timeMs: 300 },
      },
      opponentColor: 2, music: 'demo', hints: 0, undo: false,
    });
    // in the demo the opponent at the table comments on both sides
    setTimeout(() => this.match?.speak('intro', true), 800);
  }

  stopDemo() {
    if (!this.demo) return;
    this.demo = false;
    document.body.classList.remove('demo');
    this.stage.setView(settings.view);
    this.showTitle();
  }

  // ---- top 10 -----------------------------------------------------------------------------------

  async showTop10(diff = 'all') {
    const list = h('div.top10-list', h('p.loading', t('ui.loading')));
    const tabs = segmented([{ value: 'all', label: t('top10.all') }, ...DIFFICULTIES.map((d) => ({ value: d, label: t('difficulty.' + d) }))], diff, (v) => load(v), 'wrap');
    const load = async (d) => {
      diff = d;
      list.replaceChildren(h('p.loading', t('ui.loading')));
      const { entries, online } = await getScores(d);
      if (!entries.length) { list.replaceChildren(h('p.empty', t('top10.empty'))); return; }
      list.replaceChildren(
        h('table.top10',
          h('thead', h('tr', h('th', '#'), h('th', t('ui.name')), h('th.num', t('ui.score')), h('th.num', t('ui.level')), h('th', t('ui.difficulty')), h('th', t('top10.date')))),
          h('tbody', entries.slice(0, 10).map((e, i) => h('tr' + (i < 3 ? '.medal' + (i + 1) : ''),
            h('td', i < 3 ? ['🥇', '🥈', '🥉'][i] : String(i + 1)), h('td', e.name), h('td.num', fmt.num(e.score)), h('td.num', e.level),
            h('td', t('difficulty.' + e.difficulty)), h('td', e.date ? fmt.date(e.date) : ''))))),
        online ? null : h('p.small', t('top10.offline')));
    };
    const fromTitle = !this.match;
    this.openScreen('top10', this.panel(t('menu.top10'), [tabs, list], { wide: true }), {
      overlay: !fromTitle, back: fromTitle ? () => this.showTitle() : null, redraw: () => this.showTop10(diff),
    });
    load(diff);
  }

  // ---- settings -------------------------------------------------------------------------------------

  showSettings() {
    const overlay = !!this.screen && this.screen !== 'title';
    const fromTitle = this.screen === 'title';
    const row = (label, control, hint) => h('div.set-row', h('div.set-label', h('span', label), hint ? h('small', hint) : null), control);
    const tabsEl = h('div.set-tabs');
    const content = h('div.set-content');
    const tabs = ['general', 'display', 'sound', 'controls', 'data'];
    let current = 'general';
    let panel = null;

    const render = () => {
      if (panel) { // the language may have changed
        panel.setAttribute('aria-label', t('menu.settings'));
        panel.querySelector('.panel-head h2').textContent = t('menu.settings');
        const close = panel.querySelector('.panel-head .close');
        close.title = t('ui.back'); close.setAttribute('aria-label', t('ui.back'));
      }
      tabsEl.replaceChildren(...tabs.map((tb) => h('button.tab', { type: 'button', class: tb === current ? 'on' : '', on: { click: () => { audio.sfx('click'); current = tb; render(); } } }, t('settings.' + tb))));
      content.replaceChildren(...this.settingsTab(current, row, render));
    };
    render();
    const back = fromTitle ? () => this.showTitle() : null;
    panel = this.panel(t('menu.settings'), [tabsEl, content], { wide: true });
    this.openScreen('settings', panel, { overlay: overlay || !fromTitle, back, redraw: render });
  }

  settingsTab(tab, row, rerender) {
    const set = (k) => (v) => { setSetting(k, v); this.afterSetting(k); };
    if (tab === 'general') {
      const name = h('input.text', { type: 'text', maxlength: this.maxName, value: settings.playerName, placeholder: t('ui.namePh'), on: { change: (e) => setSetting('playerName', e.target.value.trim().slice(0, this.maxName)) } });
      return [
        row(t('settings.language'), languagePicker(LANGUAGES, getLanguage(), (l) => this.changeLanguage(l), { names: true, label: t('settings.language') })),
        row(t('ui.yourName'), name),
        row(t('settings.defaultDifficulty'), segmented(DIFFICULTIES.map((d) => ({ value: d, label: t('difficulty.' + d) })), settings.difficulty, set('difficulty'), 'wrap')),
        row(t('settings.banter'), toggle(settings.banter, set('banter')), t('settings.banterHint')),
        row(t('settings.cinematics'), toggle(settings.cinematics, set('cinematics'))),
        row(t('settings.confirmTouch'), toggle(settings.confirmTouch, set('confirmTouch')), t('settings.confirmTouchHint')),
        row(t('settings.demoIdle'), segmented([0, 30, 60, 120, 300].map((v) => ({ value: v, label: v ? `${v}s` : t('ui.off') })), settings.demoIdle, set('demoIdle'))),
      ];
    }
    if (tab === 'display') {
      const themeSeg = h('div.swatches', THEMES.map((th) => {
        const def = THEME_DEFS[th] || THEME_DEFS.emerald;
        return h('button.swatch', { type: 'button', class: settings.theme === th ? 'on' : '', title: t('theme.' + th),
          style: { background: th === 'venue' ? 'conic-gradient(#1f7a4d, #7a1f2e, #1d3a6e, #6b3fa0, #1f7a4d)' : `linear-gradient(135deg, ${def.felt}, ${def.feltDark})`, borderColor: def.frame },
          on: { click: () => { audio.sfx('click'); set('theme')(th); rerender(); } } }, h('small', t('theme.' + th)));
      }));
      const skinRow = h('div.swatches', DISC_SKINS.map((sk) => {
        const c = h('canvas', { width: 88, height: 48 });
        const x = c.getContext('2d');
        x.translate(24, 24); paintDiscFace(x, 20, SKIN_DEFS[sk][1], 3);
        x.translate(40, 0); paintDiscFace(x, 20, SKIN_DEFS[sk][2], 5);
        return h('button.swatch.skin', { type: 'button', class: settings.discSkin === sk ? 'on' : '', title: t('skin.' + sk),
          on: { click: () => { audio.sfx('click'); set('discSkin')(sk); rerender(); } } }, c, h('small', t('skin.' + sk)));
      }));
      return [
        row(t('settings.view'), segmented([{ value: '2d', label: '2D' }, { value: '3d', label: '3D' }], settings.view, async (v) => {
          const got = await this.stage.setView(v); setSetting('view', got); if (got !== v) this.toast(t('ui.no3d'), 'warn'); this.updateHud();
        })),
        row(t('settings.theme'), themeSeg),
        row(t('settings.discSkin'), skinRow),
        row(t('settings.showMoves'), toggle(settings.showMoves, set('showMoves'))),
        row(t('settings.showFlips'), toggle(settings.showFlips, set('showFlips'))),
        row(t('settings.showLastMove'), toggle(settings.showLastMove, set('showLastMove'))),
        row(t('settings.showCoords'), toggle(settings.showCoords, set('showCoords'))),
        row(t('settings.animSpeed'), segmented(ANIM_SPEEDS.map((v) => ({ value: v, label: v + '×' })), settings.animSpeed, set('animSpeed'))),
        row(t('settings.reducedMotion'), toggle(settings.reducedMotion, set('reducedMotion')), t('settings.reducedMotionHint')),
      ];
    }
    if (tab === 'sound') {
      return [
        row(t('settings.music'), slider(settings.musicVol, (v) => { settings.musicVol = v; audio.setMusicVolume(v); saveSettings(); })),
        row(t('settings.sfx'), slider(settings.sfxVol, (v) => { settings.sfxVol = v; audio.setSfxVolume(v); saveSettings(); audio.sfx('flip', { index: Math.floor(Math.random() * 6) }); })),
        row(t('settings.mute'), toggle(settings.muted, (v) => { setSetting('muted', v); this.applyAudioSettings(); })),
      ];
    }
    if (tab === 'controls') {
      const rows = ACTIONS.map((a) => {
        const keys = settings.keys[a] || [];
        const slot = (k) => {
          const b = h('button.keycap', { type: 'button', title: t('settings.pressKey') }, keyLabel(keys[k]));
          b.addEventListener('click', () => {
            audio.sfx('click');
            b.textContent = '…';
            b.classList.add('wait');
            captureKey((code) => {
              if (code !== 'Escape' || a === 'pause') {
                // a key belongs to one action only
                for (const other of ACTIONS) settings.keys[other] = (settings.keys[other] || []).filter((c) => c !== code);
                const list = [...(settings.keys[a] || [])];
                list[k] = code;
                settings.keys[a] = list.filter(Boolean);
                saveSettings();
              }
              rerender();
            });
          });
          return b;
        };
        return row(t('action.' + a), h('div.keys', slot(0), slot(1)));
      });
      return [
        h('p.small', t('settings.controlsHint')),
        ...rows,
        h('div.set-actions', btn(t('settings.resetKeys'), () => { settings.keys = structuredClone(DEFAULT_KEYS); saveSettings(); rerender(); })),
        h('p.small', t('settings.gamepadHint')),
      ];
    }
    // data
    return [
      row(t('settings.resetSettings'), btn(t('ui.reset'), () => { resetSettings(); this.afterSetting('all'); rerender(); }, 'danger')),
      row(t('settings.resetProgress'), btn(t('ui.reset'), () => {
        if (this.confirmReset) { resetProfile(); this.toast(t('settings.progressReset')); this.confirmReset = false; rerender(); }
        else { this.confirmReset = true; this.toast(t('settings.pressAgain'), 'warn'); setTimeout(() => { this.confirmReset = false; }, 3000); }
      }, 'danger')),
      h('p.small', t('settings.storageNote')),
    ];
  }

  afterSetting(k) {
    if (['theme', 'discSkin', 'showCoords', 'animSpeed', 'reducedMotion', 'all'].includes(k)) {
      this.stage.applyStyle();
      if (this.match) { this.stage.board.setGame(this.match.g); this.stage.board.sync(); }
      this.stage.layout();
    }
    if (k === 'all') this.applyAudioSettings();
    this.match?.refresh();
  }

  // ---- help ---------------------------------------------------------------------------------------

  showHelp(topic = 'play') {
    const fromTitle = this.screen === 'title';
    if (this.match && !this.screen) { this.match.setPaused(true); this.stage.pause(true); }
    const el = renderHelp(topic, { t, inArcade: inArcade() });
    const resumeIfNeeded = () => {
      this.closeScreen();
      if (!this.screen && this.match) { this.match.setPaused(false); this.stage.pause(false); }
    };
    this.openScreen('help', this.panel(t('menu.help'), el, { wide: true }), {
      overlay: !fromTitle && !!this.screen, back: fromTitle ? () => this.showTitle() : resumeIfNeeded,
      redraw: () => {
        const tab = [...el[0].children].findIndex((b) => b.classList.contains('on'));
        this.showHelp(topic);
        $('screen').querySelector('.set-tabs').children[tab].click();
      },
    });
  }
}
