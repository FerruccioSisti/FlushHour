import type { App } from '../game/app';
import { drawText } from '../engine/font';
import { rect } from '../game/ents';

export interface Item { label: string | (() => string); value?: () => string; ok?: () => void; side?: (d: number) => void; off?: boolean; header?: boolean; hint?: string }
const DARK = '#17121f';
export function panel(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill = '#2b2742') {
  rect(c, DARK, x, y, w, h); rect(c, '#8a7fb8', x + 1, y + 1, w - 2, h - 2); rect(c, fill, x + 3, y + 3, w - 6, h - 6); rect(c, DARK, x + 2, y + 2, w - 4, 1); rect(c, DARK, x + 2, y + h - 3, w - 4, 1); rect(c, DARK, x + 2, y + 2, 1, h - 4); rect(c, DARK, x + w - 3, y + 2, 1, h - 4);
}
/** A list that works by keyboard, mouse and gamepad. */
export class Menu {
  sel = 0; scroll = 0; t = 0;
  constructor(public items: Item[], public x: number, public y: number, public w: number, public rows = 10, public rowH = 13) { this.fix(1); }
  private ok(i: number) { const it = this.items[i]; return it && !it.off && !it.header; }
  private fix(d: number) { for (let n = 0; n < this.items.length && !this.ok(this.sel); n++) this.sel = (this.sel + d + this.items.length) % this.items.length; }
  update(app: App) {
    this.t++; const inp = app.input; const a = app.audio;
    const mv = (d: number) => { this.sel = (this.sel + d + this.items.length) % this.items.length; this.fix(d); a.sfx('move'); };
    if (inp.menu('up')) mv(-1); if (inp.menu('down')) mv(1);
    const vis = Math.min(this.rows, this.items.length);
    if (inp.mouse.wheel) this.scroll = Math.max(0, Math.min(this.items.length - vis, this.scroll + inp.mouse.wheel));
    else if (!inp.mouse.moved) { if (this.sel < this.scroll) this.scroll = this.sel; if (this.sel >= this.scroll + vis) this.scroll = this.sel - vis + 1; if (this.sel === 1 && this.items[0].header) this.scroll = 0; }
    const m = inp.mouse; const over = m.x >= this.x && m.x < this.x + this.w && m.y >= this.y && m.y < this.y + vis * this.rowH ? Math.floor((m.y - this.y) / this.rowH) + this.scroll : -1;
    if (m.moved && over >= 0 && this.ok(over) && over !== this.sel) { this.sel = over; a.sfx('move'); }
    const it = this.items[this.sel]; if (!it) return;
    if (inp.menu('left') && it.side) { it.side(-1); a.sfx('move'); } if (inp.menu('right') && it.side) { it.side(1); a.sfx('move'); }
    const click = m.clicked && over >= 0 && this.ok(over); if (click) this.sel = over;
    if (inp.menu('ok') || click) { const q = this.items[this.sel]; if (q.ok) { a.sfx('ok'); q.ok(); } else if (q.side) { q.side(click && m.x < this.x + this.w - 40 && m.x > this.x + this.w / 2 ? -1 : 1); a.sfx('move'); } }
  }
  draw(c: CanvasRenderingContext2D, center = false) {
    const vis = Math.min(this.rows, this.items.length);
    for (let r = 0; r < vis; r++) {
      const i = r + this.scroll, it = this.items[i]; if (!it) continue; const y = this.y + r * this.rowH; const on = i === this.sel;
      const label = typeof it.label === 'string' ? it.label : it.label();
      if (it.header) { drawText(c, label, this.x + 6, y + 3, { color: '#ffd84a' }); continue; }
      if (on) { rect(c, DARK, this.x, y, this.w, this.rowH); rect(c, '#c8386a', this.x + 1, y + 1, this.w - 2, this.rowH - 2); }
      const col = it.off ? '#7d76a0' : '#ffffff';
      if (center) drawText(c, label, this.x + this.w / 2, y + 3, { align: 'center', color: col }); else drawText(c, label, this.x + 6, y + 3, { color: col });
      if (it.value) drawText(c, (on && it.side ? '< ' : '') + it.value() + (on && it.side ? ' >' : ''), this.x + this.w - 6, y + 3, { align: 'right', color: on ? '#ffffff' : '#ffe08a' });
    }
    if (this.scroll > 0) drawText(c, '\x02', this.x + this.w + 3, this.y); if (this.scroll + vis < this.items.length) drawText(c, '\x03', this.x + this.w + 3, this.y + vis * this.rowH - 9);
  }
  get hint() { return this.items[this.sel]?.hint ?? ''; }
}
