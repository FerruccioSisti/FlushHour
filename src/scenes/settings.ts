import type { App, Scene } from '../game/app';
import { ACTIONS, ACTION_NAMES, bindKey, defaultBindings, findConflict, keyName, type Action } from '../engine/input';
import { drawText, wrapText } from '../engine/font';
import { rect } from '../game/ents';
import { Menu, panel, type Item } from './menu';
import { VIEW_H, VIEW_W } from '../config/tuning';

/** The one settings menu, shared by the title screen and the pause menu. */
export class SettingsScene implements Scene {
  overlay = true; tab = 0; menu!: Menu; slot: 0 | 1 = 0;
  waiting: { a: Action; slot: 0 | 1 } | null = null; conflict: { a: Action; slot: 0 | 1; code: string; other: Action } | null = null; ask: Menu | null = null; note = '';
  static TABS = ['CONTROLS', 'SOUND', 'DISPLAY', 'ASSIST'];
  constructor(private app: App, private startTab = 0) { this.tab = startTab; this.build(); }
  private bar(n: number) { return '\x01'.repeat(0) + '|'.repeat(n) + '.'.repeat(10 - n) + ' ' + n; }
  build(keep = 0) {
    const app = this.app, s = app.save.settings; const sv = () => app.saveSettings(); void this.startTab;
    const tog = (label: string, k: 'reducedFlash' | 'showTimer' | 'alwaysRun' | 'infiniteLives' | 'extraHearts' | 'infiniteJumps' | 'holdGrab', hint = ''): Item => ({ label, value: () => s[k] ? 'ON' : 'OFF', side: () => { s[k] = !s[k]; sv(); }, hint });
    const vol = (label: string, k: 'master' | 'music' | 'sfx' | 'voice', hint = ''): Item => ({ label, value: () => this.bar(s[k]), side: d => { s[k] = Math.max(0, Math.min(10, s[k] + d)); sv(); if (k === 'sfx') app.audio.sfx('roll'); if (k === 'voice' && d) app.audio.voice('short'); }, hint });
    let items: Item[] = [];
    if (this.tab === 0) {
      items = ACTIONS.map(a => ({ label: ACTION_NAMES[a], side: (d: number) => { this.slot = d > 0 ? 1 : 0; }, ok: () => this.listen(a), hint: 'Left / Right picks a slot, confirm to rebind' }));
      items.push(tog('Always run', 'alwaysRun'), { label: 'Reset to defaults', ok: () => { s.bindings = defaultBindings(); sv(); this.note = 'Controls reset'; } });
    } else if (this.tab === 1) items = [vol('Master', 'master'), vol('Music', 'music'), vol('Effects', 'sfx'), vol('Voice line', 'voice')];
    else if (this.tab === 2) items = [
      { label: 'Fullscreen', value: () => document.fullscreenElement ? 'ON' : 'OFF', side: () => app.setFullscreen(!document.fullscreenElement) },
      { label: 'Screen shake', value: () => ['OFF', 'LOW', 'FULL'][s.shake], side: d => { s.shake = ((s.shake + d + 3) % 3) as 0 | 1 | 2; sv(); } },
      tog('Reduced flashing', 'reducedFlash', 'Removes lightning flashes'), tog('Show timer', 'showTimer')];
    else items = [
      tog('Infinite lives', 'infiniteLives', 'You never run out'), tog('Extra hearts', 'extraHearts', 'Two more hearts, from the next life or level'),
      { label: 'Game speed', value: () => s.speed + '%', side: d => { s.speed = Math.max(70, Math.min(100, s.speed + d * 5)); sv(); }, hint: 'Slows the whole game down' }, tog('Infinite jumps', 'infiniteJumps', 'Jump again in midair, as often as you like'),
      tog('Hold to break free', 'holdGrab', 'Hold jump in a grapple instead of tapping it')];
    items.push({ label: 'Back', ok: () => this.close() });
    this.menu = new Menu(items, 62, 48, 260, 11, 12); this.menu.sel = Math.min(keep, items.length - 1);
  }
  private close() { this.app.pop(); this.app.audio.sfx('back'); }
  private listen(a: Action) {
    this.waiting = { a, slot: this.slot }; this.note = '';
    this.app.input.capture = code => {
      const w = this.waiting; this.waiting = null; if (!w) return;
      if (code === 'Escape') { this.app.audio.sfx('back'); this.note = 'Cancelled'; return; }
      const c = findConflict(this.app.save.settings.bindings, code, w.a, w.slot);
      if (c) {
        this.conflict = { a: w.a, slot: w.slot, code, other: c.action }; this.app.audio.sfx('deny');
        this.ask = new Menu([{ label: 'Swap them', ok: () => this.apply(true) }, { label: 'Cancel', ok: () => { this.conflict = null; this.ask = null; } }], 132, 118, 120, 2);
      } else { this.set(w.a, w.slot, code, false); }
    };
  }
  private apply(swap: boolean) { const c = this.conflict!; this.set(c.a, c.slot, c.code, swap); this.conflict = null; this.ask = null; }
  private set(a: Action, slot: 0 | 1, code: string, swap: boolean) { const s = this.app.save.settings; s.bindings = bindKey(s.bindings, a, slot, code, swap); this.app.saveSettings(); this.app.audio.sfx('ok'); this.note = `${ACTION_NAMES[a]} is now ${keyName(code)}`; }
  update() {
    const inp = this.app.input; if (this.waiting) { if (inp.mouse.clicked) { this.waiting = null; inp.capture = null; } return; }
    if (this.ask) { if (inp.menu('back')) { this.ask = null; this.conflict = null; return; } this.ask.update(this.app); return; }
    if (inp.menu('back') || inp.menu('pause')) return this.close();
    const m = inp.mouse; let nt = this.tab;
    if (m.clicked && m.y >= 27 && m.y < 42 && m.x >= 40 && m.x < 344) nt = Math.floor((m.x - 40) / 76);
    // On the controls tab a click on a key column selects that slot first.
    if (this.tab === 0 && m.clicked && m.x > 170 && m.x < 322) this.slot = m.x < 246 ? 0 : 1;
    if (this.tabFocus) { if (inp.menu('left')) nt = (this.tab + 3) % 4; if (inp.menu('right')) nt = (this.tab + 1) % 4; if (inp.menu('down') || inp.menu('ok')) { this.tabFocus = false; this.menu.sel = 0; this.app.audio.sfx('move'); return; } if (inp.menu('up')) { this.tabFocus = false; this.menu.sel = this.menu.items.length - 1; return; } if (m.moved && m.y > 48) this.tabFocus = false; }
    else if (inp.menu('up') && this.menu.sel === 0) { this.tabFocus = true; this.app.audio.sfx('move'); return; }
    if (nt !== this.tab) { this.tab = nt; this.note = ''; this.app.audio.sfx('move'); this.build(); return; }
    if (!this.tabFocus) this.menu.update(this.app);
  }
  tabFocus = false;
  draw(c: CanvasRenderingContext2D) {
    c.globalAlpha = 0.72; rect(c, '#0d0a14', 0, 0, VIEW_W, VIEW_H); c.globalAlpha = 1;
    panel(c, 32, 8, 320, 200); drawText(c, 'SETTINGS', 192, 14, { align: 'center', bold: true, color: '#ffd84a' });
    SettingsScene.TABS.forEach((t, i) => { const x = 40 + i * 76; const on = i === this.tab; rect(c, '#17121f', x, 27, 74, 15); rect(c, on ? (this.tabFocus ? '#c8386a' : '#5a4f8a') : '#3a3458', x + 1, 28, 72, 13); drawText(c, t, x + 37, 31, { align: 'center', color: on ? '#fff' : '#a89fc8' }); });
    if (this.tabFocus) { const s = this.menu.sel; this.menu.sel = -1; this.menu.draw(c); this.menu.sel = s; } else this.menu.draw(c);
    if (this.tab === 0) ACTIONS.forEach((a, i) => { const r = i - this.menu.scroll; if (r < 0 || r >= 11) return; const y = 48 + r * 12 + 2; for (const k of [0, 1] as const) { const X = 172 + k * 76; const sel = i === this.menu.sel && this.slot === k && !this.tabFocus; rect(c, sel ? '#ffe45c' : '#17121f', X, y - 1, 72, 10); rect(c, '#3a3458', X + 1, y, 70, 8); drawText(c, keyName(this.app.save.settings.bindings[a][k]), X + 36, y + 1, { align: 'center', shadow: null, color: sel ? '#ffe45c' : '#ffffff' }); } });
    drawText(c, this.note || (this.tabFocus ? 'Left / Right changes page' : this.menu.hint), 192, 195, { align: 'center', color: '#c9c1ea' });
    if (this.waiting) { panel(c, 72, 78, 240, 56, '#3a2d50'); drawText(c, `Press a key for ${ACTION_NAMES[this.waiting.a]}`, 192, 94, { align: 'center' }); drawText(c, 'Esc cancels', 192, 110, { align: 'center', color: '#c9c1ea' }); }
    if (this.conflict && this.ask) { panel(c, 62, 74, 260, 76, '#3a2d50'); wrapText(`${keyName(this.conflict.code)} is already used for ${ACTION_NAMES[this.conflict.other]}. Swap the two keys?`, 236).forEach((l, i) => drawText(c, l, 192, 86 + i * 11, { align: 'center' })); this.ask.draw(c, true); }
  }
}
