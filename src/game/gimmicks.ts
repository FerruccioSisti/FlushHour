// Moving things, hazards, small enemies and scenery for the expansion levels.
import { BIT } from '../engine/input';
import { DT, P, RULES, TILE } from '../config/tuning';
import { CHARS, drawChar, drawObj, drawTile, frame } from '../engine/sprites';
import { drawText, textWidth, wrapText } from '../engine/font';
import { STORY } from '../config/story';
import { Ent, TI, overlap } from './types';
import type { World } from './world';
import { Bill, Bubble, Fire, HoseItem, Tramp, physics, pxDisc, pxLine, rect } from './ents';

type C = CanvasRenderingContext2D;
const DARK = '#17121f';
const box = (c: C, col: string, x: number, y: number, w: number, h: number) => { rect(c, DARK, x - 1, y - 1, w + 2, h + 2); rect(c, col, x, y, w, h); };
const ledge = (w: World, e: Ent, dir: number) => { const tx = Math.floor((e.cx + dir * (e.w / 2 + 2)) / TILE), ty = Math.floor((e.feet + 4) / TILE); return !w.solid(tx, ty) && !w.oneWay(tx, ty); };
/** Sends the hero flying, with every midair trick refilled. */
function fling(w: World, vy: number, vx?: number) { const p = w.player; p.vy = -vy; if (vx !== undefined) p.vx = vx; p.onGround = false; p.ride = null; p.rope = null; p.jumping = false; p.jetReady = true; p.hoverLeft = P.hoverTime; p.coyote = 0; p.buffer = 0; p.launch = 0.12; p.squash = -0.25; }
/** Opens every switch gate in a stretch of the level. */
export function openGates(w: World, x0: number, x1: number) { for (let y = 0; y < w.H; y++) for (let x = Math.max(0, x0); x < Math.min(w.W, x1); x++) if (w.tile(x, y) === TI.GATE) { w.tiles[y * w.W + x] = 0; w.burst(x * 16 + 8, y * 16 + 8, ['#ffd84a', '#8a90a6'], 4, 80); } w.sfx('switch'); w.sfx('gate'); w.shake(2, 0.3); }

// ---------------------------------------------------------------- scenery
/** Zein's billboards. A text of 'SOLD' hangs a sign instead. */
export class Billboard extends Ent {
  z = -4; lines: string[]; sold: boolean;
  constructor(x: number, y: number, text: string) { super(); this.sold = text === 'SOLD'; this.lines = wrapText(text, 84); this.w = this.sold ? 40 : 98; this.h = this.sold ? 40 : 62 + this.lines.length * 9; this.place(x, y); }
  draw(_w: World, c: C, x: number, y: number) {
    if (this.sold) { rect(c, DARK, x + 18, y + 20, 4, 20); rect(c, '#8a6a4a', x + 19, y + 20, 2, 20); return drawObj(c, 'sold_sign', 0, x + 20, y + 28); }
    const h = this.lines.length * 9 + 9; for (const k of [16, 78]) { rect(c, DARK, x + k - 1, y + h, 6, this.h - h); rect(c, '#6a6480', x + k, y + h, 4, this.h - h); }
    box(c, '#c8942a', x + 1, y + 1, 96, h); rect(c, '#2a1c0a', x + 3, y + 3, 92, h - 4); this.lines.forEach((l, i) => drawText(c, l, x + 49, y + 6 + i * 9, { align: 'center', color: '#ffd84a', shadow: null }));
  }
}
/** Set pieces drawn in code: shop counters, shelves, hospital signs and so on. */
export class Prop extends Ent {
  constructor(x: number, y: number, public kind: string, public text = '', z = -3) { super(); const [w, h] = ({ shelf: [220, 128], counter: [80, 30], cone: [12, 14], tape: [96, 26], crash: [78, 37], hospital: [116, 128], tables: [60, 24], ticket: [10, 10], locker: [64, 52], banner: [150, 34], bike: [60, 38], sign: [100, 16], vaultdoor: [140, 140], shelfbidet: [90, 60], paywall: [84, 58], arrow: [20, 20] } as Record<string, [number, number]>)[kind] ?? [32, 32]; this.w = w; this.h = h; this.place(x, y); this.z = z; }
  platform = false;
  draw(w: World, c: C, x: number, y: number) {
    const X = Math.round(x), Y = Math.round(y), f = w.frame;
    if (this.kind === 'shelf') {
      box(c, '#1a1230', X, Y, 220, 128); box(c, '#120c22', X + 7, Y + 7, 206, 28); rect(c, '#4fe0d0', X + 7, Y + 7, 206, 1); rect(c, '#4fe0d0', X + 7, Y + 34, 206, 1); rect(c, '#4fe0d0', X + 7, Y + 7, 1, 28); rect(c, '#4fe0d0', X + 212, Y + 7, 1, 28);
      drawText(c, this.text || 'VAPES', X + 110, Y + 14, { align: 'center', bold: true, scale: 2, color: f % 240 < 6 ? '#8a3a62' : '#ff6fb0' });
      for (let r = 0; r < 3; r++) { rect(c, '#5a3f8a', X + 12, Y + 62 + r * 27, 196, 3); for (let i = 0; i < 17; i++) { const col = ['#8f9bff', '#4fe0d0', '#ff6fb0', '#ffd84a', '#7ed957'][(i * 7 + r * 3) % 5]; rect(c, DARK, X + 15 + i * 11, Y + 49 + r * 27, 8, 13); rect(c, col, X + 16 + i * 11, Y + 51 + r * 27, 6, 11); rect(c, '#e8e2f5', X + 17 + i * 11, Y + 47 + r * 27, 3, 4); } }
    } else if (this.kind === 'counter') { box(c, '#6a4aa0', X, Y + 5, 80, 25); box(c, '#a98cf0', X - 3, Y, 86, 5); for (let i = 0; i < 4; i++) rect(c, '#543a82', X + 6 + i * 19, Y + 9, 13, 16); }
    else if (this.kind === 'cone') { rect(c, DARK, X, Y + 11, 12, 3); rect(c, '#e8622a', X + 1, Y + 11, 10, 2); for (let i = 0; i < 10; i++) { const h = Math.floor(i / 2.6) + 1; rect(c, i > 3 && i < 7 ? '#ffffff' : '#ff7a3a', X + 6 - h, Y + i + 1, h * 2, 1); } }
    else if (this.kind === 'tape') { for (const k of [0, 92]) { rect(c, DARK, X + k, Y, 4, 26); rect(c, '#c5cad8', X + k + 1, Y, 2, 26); } for (let i = 0; i < 88; i += 8) { rect(c, i % 16 ? '#17121f' : '#ffd84a', X + 4 + i, Y + 6 + Math.round(Math.sin(i / 28) * 2), 8, 5); } }
    else if (this.kind === 'crash') {
      drawObj(c, 'scratched_car', 0, X + 39, Y + 37); drawText(c, '*tiny scratch*', X + 60, Y - 14, { align: 'center', outline: DARK }); if (f % 60 < 30) { rect(c, '#ffffff', X + 64, Y + 10, 1, 5); rect(c, '#ffffff', X + 62, Y + 12, 5, 1); }
    } else if (this.kind === 'hospital') { box(c, '#e8ebf5', X, Y, 116, 128); rect(c, '#b9c1dc', X, Y, 116, 6); box(c, '#3a72d0', X + 46, Y + 14, 24, 24); drawText(c, 'H', X + 59, Y + 19, { align: 'center', bold: true, scale: 2, shadow: null }); for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) rect(c, '#8ab8dc', X + 9 + i * 21, Y + 48 + r * 18, 13, 9); box(c, '#5a86b0', X + 44, Y + 102, 28, 26); rect(c, '#cfe6f5', X + 46, Y + 104, 11, 24); rect(c, '#cfe6f5', X + 59, Y + 104, 11, 24); }
    else if (this.kind === 'tables') { rect(c, DARK, X, Y + 4, 60, 6); rect(c, '#f7f0e0', X + 1, Y + 5, 58, 4); for (const k of [8, 48]) rect(c, DARK, X + k, Y + 10, 3, 14); drawObj(c, 'sub_top', 0, X + 30, Y + 4); }
    else if (this.kind === 'locker') for (let i = 0; i < 4; i++) { box(c, '#5a3f5e', X + i * 16, Y, 14, 52); rect(c, '#7a5a80', X + i * 16 + 1, Y + 1, 12, 2); for (let k = 0; k < 3; k++) rect(c, '#3a2740', X + i * 16 + 3, Y + 7 + k * 3, 8, 1); rect(c, '#ffd84a', X + i * 16 + 10, Y + 27, 2, 4); }
    else if (this.kind === 'banner') { box(c, '#2a1a33', X, Y, 150, 34); rect(c, '#e23b4e', X, Y, 150, 2); rect(c, '#3f72d8', X, Y + 32, 150, 2); drawText(c, this.text, X + 75, Y + 11, { align: 'center', bold: true, scale: textWidth(this.text, true, 2) < 144 ? 2 : 1, color: '#ffd84a' }); }
    else if (this.kind === 'bike') drawObj(c, 'motorcycle', 0, X + 30, Y + 38, { flip: true });
    else if (this.kind === 'sign') { const tw = textWidth(this.text) + 10; box(c, '#fbf6ea', X + 50 - tw / 2, Y, tw, 13); drawText(c, this.text, X + 50, Y + 3, { align: 'center', color: DARK, shadow: null }); }
    else if (this.kind === 'vaultdoor') vaultDoor(c, X + 70, Y + 70, f);
    else if (this.kind === 'shelfbidet') { for (const k of [28, 58]) { rect(c, DARK, X, Y + k, 90, 5); rect(c, '#c8942a', X, Y + k + 1, 90, 3); for (let i = 0; i < 3; i++) miniBidet(c, X + 16 + i * 29, Y + k, '#d8dcec'); } if (this.text) drawObj(c, 'sold_sign', 0, X + 45, Y + 24); }
    else if (this.kind === 'paywall') { box(c, '#2b2e40', X, Y, 84, 58); rect(c, '#8f9bff', X, Y, 84, 3); wrapText(this.text, 76).forEach((l, i) => drawText(c, l, X + 42, Y + 9 + i * 10, { align: 'center', color: i ? '#c9d0ff' : '#ffd84a' })); }
  }
}
export function vaultDoor(c: C, x: number, y: number, f: number) {
  pxDisc(c, DARK, x, y, 66); pxDisc(c, '#6d7a94', x, y, 64); pxDisc(c, '#8a97b0', x, y, 52); pxDisc(c, '#7c89a4', x, y, 40);
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; pxDisc(c, '#48536b', x + Math.cos(a) * 58, y + Math.sin(a) * 58, 3); }
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + 0.2 + Math.floor(f / 40) * 0.02; pxLine(c, '#c8942a', x + Math.cos(a) * 12, y + Math.sin(a) * 12, x + Math.cos(a) * 32, y + Math.sin(a) * 32, 5); } pxDisc(c, '#ffd84a', x, y, 10); pxDisc(c, '#c8942a', x, y, 5);
}
export function miniBidet(c: C, x: number, y: number, col = '#f4f6fc') {
  const X = Math.round(x), Y = Math.round(y); rect(c, DARK, X - 11, Y - 21, 8, 14); rect(c, col, X - 10, Y - 20, 6, 12); rect(c, DARK, X - 10, Y - 12, 22, 6); rect(c, col, X - 9, Y - 11, 20, 4); rect(c, '#4aa8ff', X - 4, Y - 11, 12, 1); rect(c, DARK, X - 6, Y - 7, 14, 7); rect(c, col, X - 5, Y - 7, 12, 6); rect(c, '#b0b8cc', X + 3, Y - 7, 4, 6); rect(c, '#8a90a6', X + 9, Y - 14, 3, 4);
}

// ---------------------------------------------------------------- platforms that come and go
/** Vapor puffs and chat messages: they form after a visible hint, hold, warn, then vanish. Some rise while they last. */
export class Cycle extends Ent {
  h = 10; platform = true; always = true; by: number; bx: number; on: boolean = false; k = 0;
  constructor(x: number, y: number, n: number, public skin: string, public live: number, public gap: number, public phase: number, public rise = 0, public text = '') { super(); this.w = n * TILE; this.x = this.bx = x - 8; this.y = this.by = y - TILE; }
  static HINT = 0.9; static WARN = 0.7;
  surface(px: number) { return this.on && px > this.x - 2 && px < this.x + this.w + 2 ? this.y : null; }
  pre(w: World) {
    const T = this.live + this.gap, was = this.on; this.k = (w.frame * DT + this.phase) % T; this.on = this.k < this.live; const q = this.on ? this.k / this.live : 0; const ny = this.by - this.rise * TILE * q;
    this.dy = this.on && was ? ny - this.y : 0; this.y = ny; if (this.on && !was) w.sfxAt(this.skin === 'msg' ? 'ping' : 'puff', this.cx, 0.35); if (!this.on && w.player.ride === this) w.player.ride = null;
  }
  draw(w: World, c: C, x: number, y: number) {
    const left = this.live - this.k, soon = this.live + this.gap - this.k; const X = Math.round(x), Y = Math.round(y);
    if (this.skin === 'msg') {
      if (this.on) {
        const bad = left < Cycle.WARN, sh = bad ? (w.frame % 4 < 2 ? 1 : -1) : 0; box(c, bad ? '#7a3348' : '#3f4562', X + sh, Y, this.w, 14); rect(c, bad ? '#ff6b7a' : '#8f9bff', X + sh, Y, this.w, 2); pxDisc(c, DARK, X - 8 + sh, Y + 7, 6); pxDisc(c, ['#ff6fb0', '#4fe0d0', '#ffd84a', '#7ed957'][Math.floor(this.bx / 48) % 4], X - 8 + sh, Y + 7, 5);
        drawText(c, bad ? 'deleted' : this.text, X + 5 + sh, Y + 4, { color: bad ? '#ffd0d6' : '#e8ecff', shadow: null });
      } else if (soon < Cycle.HINT) { box(c, '#2b2e40', X, Y + 2, 24, 9); for (let i = 0; i < 3; i++) rect(c, '#c9d0ff', X + 5 + i * 6, Y + 6 - (Math.floor(w.frame / 6) % 3 === i ? 2 : 0), 3, 3); for (let i = 0; i < this.w; i += 6) rect(c, '#59607f', X + i, Y + 14, 3, 1); }
      return;
    }
    if (this.on) { const a = left < Cycle.WARN ? (w.frame % 8 < 4 ? 0.45 : 0.8) : 1; c.globalAlpha = a; cloudBar(c, X, Y, this.w, w.frame); c.globalAlpha = 1; if (this.rise) drawText(c, '\x02', X + this.w / 2, Y - 11, { align: 'center', color: '#e4d8ff' }); }
    else if (soon < Cycle.HINT) { const q = 1 - soon / Cycle.HINT; c.globalAlpha = 0.25 + q * 0.3; cloudBar(c, X + this.w / 2 * (1 - q), Y + 4, Math.max(8, this.w * q), w.frame); c.globalAlpha = 1; }
    else for (let i = 0; i < 3; i++) rect(c, '#8a74c8', X + this.w / 2 - 6 + i * 6, Y + 8 - ((w.frame + i * 9) % 24) / 3, 2, 2);
  }
}
function cloudBar(c: C, x: number, y: number, w: number, f: number) { for (const [col, o] of [[DARK, 1], ['#c9b6fa', 0]] as [string, number][]) { for (let i = 6; i < w - 2; i += 9) pxDisc(c, col, x + i, y + 6 + Math.round(Math.sin(i + f * 0.06)), 6 + o); rect(c, col, x + 2 - o, y + 3 - o, w - 4 + o * 2, 7 + o * 2); } rect(c, '#efe6ff', x + 5, y + 1, w - 14, 2); rect(c, '#a28be0', x + 5, y + 10, w - 10, 2); }
/** Thick vapor that hides the path. A water blast clears it for a while. */
export class Fog extends Ent {
  z = 6; shootable = true; clear = 0; a = 1; always = true;
  constructor(x: number, y: number, nw: number, nh: number) { super(); this.x = x - 8; this.y = y - nh * TILE; this.w = nw * TILE; this.h = nh * TILE; }
  shot(w: World) { if (this.clear > 0) return false; this.clear = 9; w.sfx('puff'); w.burst(this.cx, this.cy, ['#c9b6fa', '#ffffff'], 24, 150); return true; }
  update() { this.clear = Math.max(0, this.clear - DT); this.a += ((this.clear > 0 ? 0 : 1) - this.a) * (this.clear > 0 ? 0.12 : 0.02); }
  draw(w: World, c: C, x: number, y: number) { if (this.a < 0.04) return; for (const [col, o, al] of [['#7a68ac', 0, 0.9], ['#9c89cf', 5, 0.65]] as [string, number, number][]) { c.globalAlpha = this.a * al; for (let j = 8; j < this.h; j += 15) for (let i = 8; i < this.w; i += 17) pxDisc(c, col, x + i + Math.sin(w.frame * 0.02 + j + o) * 4, y + j + Math.cos(w.frame * 0.025 + i) * 3, 12 - o); } c.globalAlpha = 1; }
}
/** Zein Tower: step on it and the price drops: 3, 2, 1, SOLD. It is restocked a moment later. */
export class Sale extends Ent {
  h = 8; platform = true; st = 0; static COUNT = 1.8; static GONE = 2.4;
  constructor(x: number, y: number, n: number) { super(); this.w = n * TILE; this.x = x - 8; this.y = y - TILE; }
  get gone() { return this.st > Sale.COUNT + 0.35; }
  surface(px: number) { return !this.gone && px > this.x - 1 && px < this.x + this.w + 1 ? this.y : null; }
  onLand(w: World) { if (!this.st) { this.st = 0.001; w.sfx('tick'); } }
  pre(w: World) { if (!this.st) return; const o = this.st; this.st += DT; for (const q of [0.6, 1.2]) if (o < q && this.st >= q) w.sfxAt('tick', this.cx); if (o < Sale.COUNT && this.st >= Sale.COUNT) w.sfxAt('sold', this.cx); if (this.gone && w.player.ride === this) w.player.ride = null; if (this.st > Sale.COUNT + 0.35 + Sale.GONE) { this.st = 0; w.sfxAt('chime', this.cx, 0.3); } }
  draw(w: World, c: C, x: number, y: number) {
    if (this.gone) { const q = this.st - Sale.COUNT - 0.35; if (q < 0.5) drawObj(c, 'sold_sign', 0, x + this.w / 2, y + 14 + q * q * 500); for (let i = 0; i < this.w; i += 6) rect(c, '#8a6a2a', x + i, y, 3, 1); return; }
    const hot = this.st > 1.2, sh = hot && w.frame % 4 < 2 ? 1 : 0; for (let i = 0; i < this.w; i += 16) drawTile(c, 'platform', 0, x + i + sh, y);
    const n = !this.st ? '$' : this.st < 0.6 ? '$3' : this.st < 1.2 ? '$2' : '$1'; const X = Math.round(x + this.w / 2 + sh);
    if (this.st > Sale.COUNT) return drawObj(c, 'sold_sign', 0, X, y + 22); rect(c, DARK, X, y + 7, 1, 5); box(c, hot ? '#ff5d6c' : '#ffe08a', X - 9, y + 12, 18, 10); drawText(c, n, X + 1, y + 14, { align: 'center', color: hot ? '#ffffff' : DARK, shadow: null });
  }
}
/** Stacks of cash that get spent while you stand on them. */
export class Cash extends Ent {
  platform = true; k = 1; wait = 0; base: number; full: number;
  constructor(x: number, y: number, public n: number) { super(); this.w = 49; this.full = n * 14 + 4; this.h = this.full; this.x = x - 8; this.base = y; this.y = y - this.full; }
  get gone() { return this.k < 0.1; }
  surface(px: number) { return !this.gone && px > this.x + 1 && px < this.x + this.w - 1 ? this.y : null; }
  pre(w: World) {
    const on = w.player.ride === this, o = this.y;
    if (on && !this.gone) { this.k -= DT / (1.1 + this.n * 0.45); this.wait = 1.5; if (w.frame % 12 === 0) { w.sfxAt('tick', this.cx, 0.5); w.burst(this.cx, this.y, ['#7fc98a', '#d8f0d0'], 3, 60); } if (this.gone) { w.player.ride = null; w.sfx('kaching', 0.6); } }
    else if (this.k < 1) { this.wait -= DT; if (this.wait <= 0 && !overlap(w.player, { x: this.x, y: this.base - this.full, w: this.w, h: this.full })) this.k = Math.min(1, this.k + DT * 1.6); }
    this.h = this.full * Math.max(0, this.k); this.y = this.base - this.h; this.dy = this.y - o;
  }
  draw(_w: World, c: C, x: number, y: number) { if (this.gone) { rect(c, '#5a8a62', x + 4, y + this.h - 2, 41, 2); return; } c.save(); c.beginPath(); c.rect(Math.round(x), Math.round(y) - 1, 50, Math.ceil(this.h) + 1); c.clip(); for (let i = 0; i < this.n; i++) drawObj(c, 'cash_platform', 0, x + 24, y + 18 + i * 14); c.restore(); }
}
/** Money bags riding a conveyor. Handy to stand on. */
export class BagDrop extends Ent {
  always = true; constructor(x: number, y: number, public every: number, public phase: number) { super(); this.w = 26; this.h = 20; this.place(x, y); }
  update(w: World) { if (Math.abs(w.player.cx - this.cx) < 520 && (w.frame + Math.round(this.phase * 60)) % Math.round(this.every * 60) === 0) { const b = new Bag(this.cx, this.feet); b.awake = true; w.add(b); } }
  draw(_w: World, c: C, x: number, y: number) { box(c, '#8a90a6', x - 3, y - 14, 32, 18); box(c, '#3a4466', x + 2, y - 8, 22, 12); drawText(c, '$', x + 14, y - 22, { align: 'center', color: '#ffd84a' }); }
}
export class Bag extends Ent {
  platform = true; always = true; idle = 0; constructor(x: number, y: number) { super(); this.w = 24; this.h = 26; this.place(x, y); }
  surface(px: number) { return px > this.x && px < this.x + this.w ? this.y + 2 : null; }
  pre(w: World) { const ox = this.x, oy = this.y; const t = w.tileUnder(this); this.vx = t === TI.CONV_R ? 62 : t === TI.CONV_L ? -62 : this.vx * 0.94; const r = physics(w, this); this.dx = this.x - ox; this.dy = this.y - oy; if (r.wall || Math.abs(this.vx) < 6 && r.ground) this.idle += DT; if (this.idle > 0.8 || this.t > 16) { this.dead = true; w.burst(this.cx, this.cy, ['#7fc98a', '#c9a06a'], 8, 90); } }
  draw(_w: World, c: C, x: number, y: number) { drawObj(c, 'money_bag', 0, x + 12, y + 27); }
}
/** A bought-up bidet. Jump on it to break the chain: it sprays you up a floor and is on its way home. */
export class FreeBidet extends Ent {
  w = 34; h = 14; platform = true; freed = false; sq = 0;
  constructor(x: number, y: number, public i: number) { super(); this.place(x, y); }
  surface(px: number) { return px > this.x - 2 && px < this.x + this.w + 2 ? this.y : null; }
  onLand(w: World) {
    fling(w, P.bidetSpray); this.sq = 0.6; w.sfx('spring'); w.sfx('splash'); w.splash(this.cx, this.y, 16, 260);
    if (!this.freed) { this.freed = true; if (!w.freed.includes(this.i)) w.freed.push(this.i); w.emit({ t: 'freed', i: this.i }); w.sfx('chime'); w.popup('BIDET FREED!', this.cx, this.y - 20, '#8fe0ff'); w.burst(this.cx, this.cy, ['#ffd84a', '#8a90a6', '#ffffff'], 16, 150); }
  }
  update(w: World) { if (this.sq > 0) { this.sq -= DT; w.splash(this.cx, this.y, 2, 260); } }
  draw(w: World, c: C, x: number, y: number) {
    if (this.sq > 0) { const n = Math.round(this.sq * 160); for (let i = 0; i < n; i += 4) { rect(c, '#4aa8ff', x + 12 + Math.sin(i + w.frame) * 2, y - i, 10, 4); rect(c, '#d8f6ff', x + 15, y - i, 3, 4); } }
    miniBidet(c, x + 16, y + 14); if (!this.freed) { for (let i = 0; i < 8; i++) { rect(c, DARK, x + 1 + i * 4, y + 1 + (i % 2) * 2 + i, 4, 4); rect(c, '#ffd84a', x + 2 + i * 4, y + 2 + (i % 2) * 2 + i, 2, 2); } const b = Math.floor(w.frame / 18) % 2; drawText(c, '\x03', x + 17, y - 22 + b, { align: 'center', color: '#8fe0ff' }); }
  }
}
/** Gold bar press or kitchen slicer. Same clock for both: wait, shake, slam, rest, lift. */
export class Press extends Ent {
  z = 1; always = true; top: number; drop = 60; d = 0;
  constructor(x: number, y: number, public skin: string, public phase: number, public period = 3.2) { super(); this.w = 32; this.h = 26; this.x = x - 16; this.top = this.y = y - TILE; }
  init(w: World) { this.drop = w.floorBelow(this.cx, this.top + 20) - this.top - this.h; }
  k(w: World) { return (w.frame * DT + this.phase) % this.period; }
  static at(k: number, T: number) { const a = T - 1.75; return k < a ? 0 : k < a + 0.6 ? 0 : k < a + 0.72 ? (k - a - 0.6) / 0.12 : k < a + 1.15 ? 1 : 1 - (k - a - 1.15) / 0.6; }
  update(w: World) { const k = this.k(w), a = this.period - 1.75, o = this.d; this.d = Press.at(k, this.period); this.y = this.top + this.d * this.drop; if (k >= a && k - DT < a) w.sfxAt('creak', this.cx, 0.4); if (this.d >= 1 && o < 1) { w.sfxAt('bosshit', this.cx, 0.4); w.dust(this.cx, this.feet, 6); if (w.onScreen(this)) w.shake(1.5, 0.12); } }
  touch(w: World) { if (this.d > 0.03) w.player.hurt(w, this.cx); }
  draw(w: World, c: C, x: number, y: number) {
    const k = this.k(w), a = this.period - 1.75, sh = k >= a && k < a + 0.6 ? (w.frame % 4 < 2 ? 1 : -1) : 0; const X = Math.round(x + sh), T = Math.round(this.top - w.cam.y); const F = Math.round(this.top + this.drop + this.h - w.cam.y);
    if (k >= a && k < a + 0.6) rect(c, w.frame % 8 < 4 ? '#ff5d6c' : '#ffd84a', x + 2, F - 2, 28, 2);
    rect(c, DARK, X + 13, T - 20, 6, y - T + 22); rect(c, '#8a90a6', X + 14, T - 20, 4, y - T + 22);
    if (this.skin === 'blade') { box(c, '#c5cad8', X + 1, y, 30, 18); rect(c, '#ffffff', X + 2, y + 1, 28, 3); for (let i = 0; i < 30; i += 6) { rect(c, DARK, X + 1 + i, y + 18, 6, 4); rect(c, '#eef2ff', X + 2 + i, y + 18, 4, 3); rect(c, '#eef2ff', X + 3 + i, y + 21, 2, 3); } }
    else { drawObj(c, 'gold_bar', 0, X + 16, y + 13); drawObj(c, 'gold_bar', 0, X + 5, y + 26); drawObj(c, 'gold_bar', 0, X + 27, y + 26); }
  }
}

// ---------------------------------------------------------------- traffic, hospital
const GREEN = 4, RED = 2.2;
/** Seconds of driving done by a given time. Cars wait at red. */
const driven = (t: number, signal: boolean) => signal ? Math.floor(t / (GREEN + RED)) * GREEN + Math.min(GREEN, t % (GREEN + RED)) : t;
export class Car extends Ent {
  w = 78; h = 37; z = -1; platform = true; always = true; loop: number; col: string;
  constructor(public x0: number, feet: number, public len: number, public n: number, public i: number, public speed: number, public dir: number, public signal: boolean) { super(); this.loop = Math.max(len + 90, n * 130); this.y = feet - 37; this.x = -1000; this.col = ['#e2574c', '#ffd84a', '#5fbf7a', '#b48cf5', '#f07a2c'][(i * 3 + Math.floor(x0 / 160)) % 5]; }
  surface(px: number) { const r = this.dir > 0 ? px - this.x : this.x + 78 - px; if (this.x < this.x0 - 60 || this.x > this.x0 + this.len - 18 || r < 2 || r > 76) return null; return r > 17 && r < 58 ? this.y + 2 : this.y + 12; }
  pre(w: World) { const s = (driven(w.frame * DT + 20, this.signal) * this.speed + this.i * this.loop / this.n) % this.loop; const nx = this.dir > 0 ? this.x0 - 80 + s : this.x0 + this.len + 2 - s; const d = nx - this.x; if (Math.abs(d) > 20) { this.dx = 0; if (w.player.ride === this) w.player.ride = null; } else this.dx = d; this.x = nx; }
  touch(w: World) { const p = w.player; if (p.ride !== this && p.feet > this.y + 20 && this.x > this.x0 - 70 && this.dx !== 0) p.hurt(w, this.cx); }
  draw(_w: World, c: C, x: number, y: number) { const X = Math.round(x), Y = Math.round(y), f = this.dir < 0; const r = (col: string, a: number, b: number, ww: number, hh: number) => rect(c, col, f ? X + 78 - a - ww : X + a, Y + b, ww, hh);
    r(DARK, 20, 0, 36, 13); r('#d6eefa', 23, 3, 13, 9); r('#d6eefa', 39, 3, 14, 9); r(this.col, 21, 1, 34, 2); r(DARK, 1, 11, 76, 18); r(this.col, 2, 12, 74, 16); r('#ffffff', 4, 13, 60, 1); r(DARK, 2, 22, 74, 1); r('#ffe98a', 72, 15, 4, 5); r('#e23b4e', 2, 15, 3, 5);
    for (const k of [17, 58]) { pxDisc(c, DARK, f ? X + 78 - k : X + k, Y + 28, 8); pxDisc(c, '#c5cad8', f ? X + 78 - k : X + k, Y + 28, 3); } }
}
export class TrafficLight extends Ent {
  z = -2; constructor(x: number, y: number) { super(); this.w = 14; this.h = 64; this.place(x, y); }
  draw(w: World, c: C, x: number, y: number) { const t = (w.frame * DT + 20) % (GREEN + RED); const g = t < GREEN - 0.9, a = t >= GREEN - 0.9 && t < GREEN; rect(c, DARK, x + 5, y + 30, 4, 34); rect(c, '#6a6480', x + 6, y + 30, 2, 34); box(c, '#2a2635', x + 1, y, 12, 32); pxDisc(c, !g && !a ? '#ff4a5a' : '#5a2430', x + 7, y + 6, 4); pxDisc(c, a ? '#ffd84a' : '#5a4a20', x + 7, y + 16, 4); pxDisc(c, g ? '#6fe07a' : '#234a2c', x + 7, y + 26, 4); }
}
export class Airbag extends Tramp {
  draw(_w: World, c: C, x: number, y: number) { const s = Math.round(this.sq * 5); rect(c, DARK, x + 3, y + 8, 26, 5); rect(c, '#5a5470', x + 4, y + 9, 24, 3); pxDisc(c, DARK, x + 9, y + 5 + s, 8 - s); pxDisc(c, DARK, x + 23, y + 5 + s, 8 - s); rect(c, DARK, x + 8, y - 4 + s * 2, 16, 14 - s * 2); pxDisc(c, '#f7f7ff', x + 9, y + 5 + s, 7 - s); pxDisc(c, '#f7f7ff', x + 23, y + 5 + s, 7 - s); rect(c, '#f7f7ff', x + 8, y - 3 + s * 2, 16, 12 - s * 2); rect(c, '#c9d4f2', x + 6, y + 8, 20, 2); }
}
export class Toaster extends Tramp {
  draw(_w: World, c: C, x: number, y: number) { const s = Math.round(this.sq * 9); for (const k of [6, 18]) { box(c, '#c98a4a', x + k, y - 3 - s, 8, 9 + s); rect(c, '#f0c88a', x + k + 1, y - 2 - s, 6, 7); } box(c, '#c5cad8', x + 1, y + 2, 30, 10); rect(c, '#ffffff', x + 2, y + 3, 26, 1); rect(c, '#e23b4e', x + 26, y + 7, 3, 2); }
}
export class Ping extends Tramp {
  draw(w: World, c: C, x: number, y: number) { const s = Math.round(this.sq * 4); pxDisc(c, DARK, x + 16, y + 6 + s, 12); pxDisc(c, '#ff4a5a', x + 16, y + 6 + s, 11); drawText(c, '@', x + 17, y + 3 + s, { align: 'center', bold: true, shadow: null }); if (w.frame % 60 < 30) for (const k of [-3, 33]) rect(c, '#ff8f9a', x + k, y, 2, 8); }
}
/** Rolling hospital bed: shove it from the side, or hop on and it rolls the way you lean. */
export class Bed extends Ent {
  w = 48; h = 22; platform = true; hx: number; hy: number; push = 0; away = 0; always = true;
  constructor(x: number, y: number) { super(); this.place(x, y); this.hx = this.x; this.hy = this.y; }
  surface(px: number) { return px > this.x - 1 && px < this.x + this.w + 1 ? this.y + 3 : null; }
  onLand(w: World) { this.vx += w.player.vx * 0.4; }
  pre(w: World) {
    const p = w.player, ox = this.x, oy = this.y; const on = p.ride === this;
    if (on) { const d = (w.prevBits & BIT.right ? 1 : 0) - (w.prevBits & BIT.left ? 1 : 0); this.vx += Math.max(-4, Math.min(4, d * 115 - this.vx)); } else if (this.push) { this.vx = this.push * 74; this.push = 0; } else this.vx *= 0.95;
    if (Math.abs(this.vx) < 3) this.vx = 0; const r = physics(w, this); if (r.wall) this.vx = 0; this.dx = this.x - ox; this.dy = this.y - oy; if (Math.abs(this.vx) > 50 && w.frame % 16 === 0) w.sfxAt('tick', this.cx, 0.4);
    this.away = on || Math.abs(p.cx - this.cx) < 210 && Math.abs(this.x - this.hx) < 40 * TILE ? 0 : this.away + DT; if (this.away > 2.5 && Math.abs(this.x - this.hx) > 4 || this.y > w.H * TILE) { this.dead = false; this.x = this.hx; this.y = this.hy; this.vx = this.vy = 0; this.away = 0; }
  }
  touch(w: World) { const p = w.player; if (p.ride === this || !p.onGround || p.feet < this.y + 14 || !(w.prevBits & (BIT.left | BIT.right))) return; const s = p.cx < this.cx ? 1 : -1; if (s === p.face) this.push = s; }
  draw(_w: World, c: C, x: number, y: number) { box(c, '#f4f6fc', x + 1, y + 3, 46, 7); rect(c, '#8ab8dc', x + 14, y + 4, 33, 6); rect(c, '#ffffff', x + 2, y + 1, 11, 6); rect(c, DARK, x, y - 6, 2, 18); rect(c, '#8a90a6', x + 3, y + 11, 42, 2); for (const k of [7, 39]) { rect(c, '#8a90a6', x + k, y + 12, 2, 5); pxDisc(c, DARK, x + k + 1, y + 18, 3); rect(c, '#c5cad8', x + k, y + 17, 2, 2); } }
}

// ---------------------------------------------------------------- arena
/** A stretch of ring ropes. Run or jump into it and it throws you back and up. */
export class RopeWall extends Ent {
  z = -1; bend = 0; cd = 0; always = true;
  constructor(x: number, y: number, public dir: number, public n: number) { super(); this.w = 10; this.h = 54 * n; this.x = x - 5; this.y = y - this.h; }
  update() { this.bend *= 0.82; this.cd = Math.max(0, this.cd - DT); }
  touch(w: World) { const p = w.player; if (this.cd > 0 || p.vx * this.dir > 20) return; this.cd = 0.2; this.bend = 1; const hi = !!(w.prevBits & BIT.jump); fling(w, hi ? P.ropeBounceHigh : P.ropeBounce, this.dir * 215); p.face = this.dir; w.sfx('snap', 0.7); w.sfx('spring'); }
  draw(_w: World, c: C, x: number, y: number) {
    for (let k = 0; k < this.n; k++) { const Y = y + k * 54 + 54; for (const [o, col, hi] of [[-47, '#c8323e', '#e8606a'], [-35, '#d9dcea', '#ffffff'], [-23, '#3464c8', '#6f9af0']] as [number, string, string][]) { const b = Math.round(this.bend * 7) * -this.dir; for (let i = 0; i < 26; i++) { const q = Math.round(Math.sin(i / 26 * Math.PI) * b * 0.4); rect(c, col, x + 5 - this.dir * i + (this.dir > 0 ? 0 : -1), Y + o + q, 1, 3); rect(c, hi, x + 5 - this.dir * i, Y + o + q, 1, 1); } rect(c, '#ffffff', x + 3 + b, Y + o - 1, 4, 5); } drawObj(c, 'ring_post', 0, x + 5, Y + 1); drawObj(c, 'ring_post', 0, x + 5 - this.dir * 26, Y + 1); }
  }
}
/** Columns of stage fireworks or kitchen steam, on a steady rhythm with sparks as the warning. */
export class Pyro extends Ent {
  z = 1; always = true; constructor(x: number, y: number, hh: number, public phase: number, public on: number, public off: number, public skin: string) { super(); this.w = 14; this.h = hh * TILE; this.place(x, y); }
  k(w: World) { return (w.frame * DT + this.phase) % (this.on + this.off); }
  update(w: World) { const k = this.k(w); if (k >= this.off && k - DT < this.off) w.sfxAt(this.skin === 'steam' ? 'splash' : 'thunder', this.cx, 0.35); if (k > this.off - 0.6 && k < this.off && w.frame % 9 === 0) w.sfxAt('tick', this.cx, 0.4); }
  touch(w: World) { if (this.k(w) >= this.off) w.player.hurt(w, this.cx); }
  draw(w: World, c: C, x: number, y: number) {
    const k = this.k(w), f = y + this.h; rect(c, DARK, x - 2, f - 5, 18, 5); rect(c, '#8a90a6', x - 1, f - 4, 16, 3);
    if (k >= this.off) { for (let i = 0; i < this.h - 5; i += 4) { const s = Math.round(Math.sin(i * 0.4 + w.frame * 0.5) * 2); const [a, b] = this.skin === 'steam' ? ['#cfd8e8', '#ffffff'] : [['#ffd84a', '#ff7a3a', '#ff5d9a'][(i / 4 + Math.floor(w.frame / 3)) % 3], '#fff6d8']; rect(c, a, x + 1 + s, f - 9 - i, 12, 4); rect(c, b, x + 5 + s, f - 9 - i, 4, 4); } if (this.skin !== 'steam') for (let i = 0; i < 6; i++) { const a = i * 1.05 + w.frame * 0.2; rect(c, '#ffe98a', x + 7 + Math.cos(a) * 12, y + Math.sin(a) * 8, 2, 2); } }
    else if (k > this.off - 0.6) for (let i = 0; i < 5; i++) rect(c, i % 2 ? '#ffffff' : this.skin === 'steam' ? '#cfd8e8' : '#ffd84a', x + 1 + i * 3, f - 8 - ((w.frame * 2 + i * 7) % 14), 2, 2);
  }
}

// ---------------------------------------------------------------- the sub shop
/** One order ticket. Its ingredients are out there; the door opens when the sub is stacked in order. */
export class Order extends Ent {
  z = -3; always = true; got = 0; done = false; seen = false; flash = 0; doneT = 0;
  constructor(x: number, y: number, public seq: string[], public span: number, public n: number) { super(); this.w = 60; this.h = 40; this.place(x, y); }
  /** Next one goes on top. Anything else knocks the last one off, and it goes back where it was. */
  offer(w: World, kind: string) { if (this.done) return false; if (this.seq[this.got] === kind) { this.got++; w.sfx('item'); if (this.got === this.seq.length) { this.done = true; w.sfx('chime'); w.popup('ORDER UP!', w.player.cx, w.player.y - 14, '#ffd84a'); const tx = Math.floor(this.cx / TILE); openGates(w, tx, tx + this.span); } return true; } if (this.got > 0) this.got--; this.flash = 0.8; w.sfx('deny'); w.popup('WRONG ORDER!', w.player.cx, w.player.y - 10, '#ff8f9a'); return false; }
  has(kind: string) { const i = this.seq.indexOf(kind); return i >= 0 && i < this.got; }
  update(w: World) { this.flash = Math.max(0, this.flash - DT); if (this.done) this.doneT += DT; const d = w.player.cx - this.cx; this.seen = d > -60 && d < this.span * TILE; }
  draw(_w: World, c: C, x: number, y: number) { box(c, '#3a2320', x, y, 60, 26); drawText(c, 'ORDER', x + 30, y + 4, { align: 'center', color: '#ffd84a', shadow: null }); drawText(c, '#' + this.n, x + 30, y + 14, { align: 'center', shadow: null }); rect(c, DARK, x + 28, y + 26, 4, 14); if (this.done) drawText(c, 'DONE', x + 30, y - 10, { align: 'center', color: '#6fe07a' }); }
}
export class Ingredient extends Ent {
  w = 26; h = 14; cd = 0; order: number;
  constructor(x: number, y: number, public kind: string, order: number) { super(); this.order = order; this.place(x, y); }
  find(w: World) { return w.ents.find(e => e instanceof Order && e.n === this.order) as Order; }
  update() { this.cd = Math.max(0, this.cd - DT); }
  touch(w: World) { const o = this.find(w); if (this.cd > 0 || o.done || o.has(this.kind)) return; if (o.offer(w, this.kind)) w.burst(this.cx, this.cy, ['#ffd84a', '#ffffff'], 10, 100); else { this.cd = 1.4; const p = w.player; p.vx = p.cx < this.cx ? -90 : 90; } }
  draw(w: World, c: C, x: number, y: number) { const o = this.find(w); if (o.has(this.kind) || o.done) { rect(c, '#b08a6a', x + 8, y + 12, 10, 1); return; } const next = o.seq[o.got] === this.kind; drawObj(c, 'sub_' + this.kind, 0, x + 13, y + 11 + Math.sin(this.t * 3) * 2, { outline: next && w.frame % 40 < 26 ? 'white' : undefined, alpha: this.cd > 0 ? 0.5 : 1 }); }
}
export function drawTicket(c: C, w: World) {
  const o = w.ents.find(e => e instanceof Order && e.seen && (!e.done || e.doneT < 1.5)) as Order | undefined; if (!o) return;
  const W = o.seq.length * 34 + 56, x = 192 - Math.round(W / 2); box(c, o.flash > 0 && w.frame % 8 < 4 ? '#7a2a34' : '#3a2320', x, 27, W, 16); drawText(c, 'ORDER', x + 6, 32, { color: '#ffd84a', shadow: null });
  o.seq.forEach((k, i) => { const X = x + 62 + i * 34; if (i === o.got && !o.done) rect(c, '#ffd84a', X - 17, 41, 34, 1); drawObj(c, 'sub_' + k, 0, X, 40, { variant: i < o.got ? 'n' : 'grey', alpha: i < o.got ? 1 : i === o.got ? 0.95 : 0.5 }); });
}
/** The supplied fire sprite. Behaves like the pipe-level flames: water puts it out. */
export class Flame extends Fire {
  constructor(x: number, y: number) { super(x, y); this.h = 24; this.w = 16; this.place(x, y); }
  draw(_w: World, c: C, x: number, y: number) { if (this.out) { drawText(c, 'psst', x + 8, y, { align: 'center' }); return; } drawObj(c, 'fire', Math.floor(this.t * 8) % 2, x + 8, y + 25); }
}
/** Fire pole: touch it in the air and slide. */
export class Pole extends Ent {
  z = -2; constructor(x: number, y: number, n: number) { super(); this.w = 10; this.h = n * TILE; this.x = x - 5; this.y = y - TILE; }
  touch(w: World) { const p = w.player; if (p.onGround || p.vy < -40) return; p.vy = Math.min(p.vy, 150); p.jetReady = true; if (!(w.prevBits & (BIT.left | BIT.right))) p.vx += (this.cx - p.cx) * 1.5 - p.vx * 0.3; if (w.frame % 6 === 0) w.dust(p.cx, p.y + 8, 1); }
  draw(_w: World, c: C, x: number, y: number) { rect(c, DARK, x + 1, y, 8, this.h); rect(c, '#c8942a', x + 2, y, 6, this.h); rect(c, '#ffe98a', x + 3, y, 2, this.h); rect(c, DARK, x - 5, y - 2, 20, 5); rect(c, '#8a90a6', x - 4, y - 1, 18, 3); }
}
/** The dinner rush: one very large meatball. Keep running and it never catches you. */
export class Rush extends Ent {
  always = true; z = 5; on = 0; end: number; floor: number; hit = 0; over = 0;
  constructor(x: number, feet: number, n: number) { super(); this.w = 44; this.h = 50; this.place(x, feet); this.end = x + n * TILE; this.floor = feet; }
  update(w: World) {
    const p = w.player; if (this.over) { this.over += DT; if (this.over > 0.5) this.dead = true; return; }
    if (!this.on) { if (p.cx > this.cx + 40 && p.feet > this.floor - 90 && p.state === 'play') { this.on = 1; this.x = p.cx - 250; w.sfx('w_dog'); w.shake(3, 0.8); w.popup('DINNER RUSH! RUN!', p.cx, p.y - 24, '#ffd84a'); } return; }
    this.hit = Math.max(0, this.hit - DT); this.x += (this.hit > 0 ? -40 : 106) * DT; this.x = Math.max(this.x, p.cx - 270); if (w.frame % 9 === 0) { w.dust(this.cx, this.floor, 2); w.shake(1, 0.1); }
    if (this.cx > this.end) { this.over = 0.01; w.sfx('bosshit'); w.shake(5, 0.4); w.burst(this.cx, this.cy, ['#8a4a2a', '#c8323e', '#ffd84a'], 40, 220); }
  }
  touch(w: World) { if (!this.on || this.over || this.hit > 0) return; if (w.player.hurt(w, this.cx) || w.player.inv > 0) this.hit = 1.3; }
  draw(_w: World, c: C, x: number, y: number) { if (!this.on || this.over) return; const f = frame('meatball', Math.floor(this.t * 9) % 4); c.drawImage(f, Math.round(x + 22 - 28), Math.round(y + 50 - 55), 56, 56); }
}

// ---------------------------------------------------------------- small enemies
abstract class Small extends Ent {
  enemy = true; protected abstract cols: string[];
  protected beat(w: World) { if (this.dead) return; w.defeat(this); this.dead = true; w.burst(this.cx, this.cy, this.cols, 14, 130); }
  stomp(w: World) { this.beat(w); return 'hit' as const; }
  shot(w: World) { this.beat(w); w.sfx('stomp'); return true; }
  golden(w: World) { this.beat(w); w.sfx('stomp'); }
}
/** Floating vapor. A stomp splits it in two, water clears it at once. */
export class Goblin extends Small {
  cols = ['#c9b6fa', '#ffffff', '#8a74c8']; hx: number; hy: number; wave = false; pop = 0;
  constructor(x: number, y: number, public small = false) { super(); this.w = small ? 16 : 26; this.h = small ? 14 : 20; this.place(x, y); this.hx = this.cx; this.hy = this.y; this.face = -1; }
  update(w: World) {
    const p = w.player, d = p.cx - this.cx; this.pop = Math.max(0, this.pop - DT); const chase = Math.abs(d) < 150 && Math.abs(p.cy - this.cy) < 90 || this.wave;
    const want = chase ? Math.sign(d) * (this.small ? 48 : 34) : Math.abs(this.cx - this.hx) > 24 ? Math.sign(this.hx - this.cx) * 20 : this.face * 14; if (this.pop <= 0) this.vx += (want - this.vx) * 0.04; if (Math.abs(this.vx) > 4) this.face = Math.sign(this.vx);
    if (w.moveX(this, this.vx * DT)) this.vx *= -0.5; const ty = (chase ? p.y + 6 : this.hy) + Math.sin(this.t * 2.6) * 10; const g = w.floorBelow(this.cx, this.y) - this.h - 3; this.y += Math.max(-1.1, Math.min(0.75, Math.min(ty, g) - this.y)); if (this.wave && this.t > 24) this.dead = true;
  }
  stomp(w: World) { if (!this.small) for (const s of [-1, 1]) { const g = new Goblin(this.cx + s * 12, this.feet, true); g.vx = s * 120; g.pop = 0.45; g.awake = true; g.wave = this.wave; g.t = this.t; g.hx = this.hx + s * 24; w.add(g); } this.beat(w); return 'hit' as const; }
  draw(_w: World, c: C, x: number, y: number) { const s = this.small ? 0.6 : 1; drawObj(c, 'cloud_goblin', Math.floor(this.t * 4) % 2, x + this.w / 2, y + this.h + 4 * s, { flip: this.face < 0, sx: s, sy: s }); }
}
/** Fast and low. Takes up to five rolls and runs. Stomp it to get them back. */
export class Raccoon extends Small {
  cols = ['#8a8a96', '#ffffff', '#3a3a44']; w = 26; h = 16; loot = 0; flee = 0; wave = false;
  constructor(x: number, y: number) { super(); this.place(x, y); this.face = -1; }
  update(w: World) {
    const p = w.player, d = p.cx - this.cx; if (this.flee) { this.flee += DT; if (this.flee > 4 && !w.onScreen(this, 10)) this.dead = true; } else if (Math.abs(d) < 170 && Math.abs(p.feet - this.feet) < 40 && w.frame % 30 === 0) this.face = Math.sign(d) || 1;
    this.vx = this.face * (this.flee ? 104 : Math.abs(d) < 170 ? 88 : 42); const r = physics(w, this); if (r.wall || r.ground && !this.wave && ledge(w, this, this.face)) this.face *= -1;
  }
  bump(w: World) { if (this.flee || w.player.inv > 0) return true; this.loot = RULES.stealMax; w.emit({ t: 'steal', by: this }); this.flee = 0.01; this.face = this.cx < w.player.cx ? -1 : 1; w.sfx('deny'); w.popup('HEY! MY ROLLS!', w.player.cx, w.player.y - 10, '#ff8f9a'); return true; }
  protected beat(w: World) { if (this.loot && !this.dead) { w.emit({ t: 'rollback', n: this.loot }); w.popup(`+${this.loot} BACK`, this.cx, this.y - 8, '#fff6d8'); } super.beat(w); }
  draw(_w: World, c: C, x: number, y: number) { drawObj(c, 'raccoon', Math.floor(this.t * 10) % 2, x + 13, y + 17, { flip: this.face < 0 }); if (this.loot) drawObj(c, 'tp_roll', 0, x + 13 - this.face * 6, y + 3); }
}
/** Runs off with a box. Harmless, but stomping gets the goods back. */
export class Thief extends Ent {
  enemy = true; w = CHARS.shoplifter.hitbox.w; h = CHARS.shoplifter.hitbox.h; st: 'idle' | 'run' | 'down' = 'idle'; k = 0; exit = 0; speed = 92; caught = false;
  constructor(x: number, y: number) { super(); this.place(x, y); }
  update(w: World) {
    const p = w.player; this.k += DT; if (this.st === 'down') { physics(w, this); this.vx = 0; if (this.k > 0.9) this.dead = true; return; }
    if (this.st === 'idle') { this.vx = 0; physics(w, this); if (Math.abs(p.cx - this.cx) < 110 && Math.abs(p.feet - this.feet) < 70) { this.st = 'run'; this.face = p.cx < this.cx ? 1 : -1; w.sfx('bat'); } return; }
    this.vx = this.face * this.speed; const r = physics(w, this); if (!this.exit && r.ground && (r.wall || ledge(w, this, this.face))) { this.st = 'idle'; this.face *= -1; } if (this.exit && this.cx > this.exit) { this.dead = true; w.sfx('gate', 0.4); }
  }
  bump() { return true; }
  private beat(w: World) { w.defeat(this); this.caught = true; this.st = 'down'; this.k = 0; this.enemy = false; w.emit({ t: 'rollback', n: 5 }); w.popup('+5', this.cx, this.y - 6, '#fff6d8'); w.burst(this.cx, this.cy, ['#ff8fc4', '#8fe0ff', '#ffffff'], 16, 130); }
  stomp(w: World) { this.beat(w); return 'hit' as const; }
  shot(w: World) { this.beat(w); w.sfx('stomp'); return true; }
  golden(w: World) { this.beat(w); }
  draw(_w: World, c: C, x: number, y: number) { drawChar(c, 'shoplifter', this.st === 'run' ? 'run' : this.st === 'down' ? 'hurt' : 'idle', this.t, x + this.w / 2, y + this.h, { flip: this.face < 0, sy: this.st === 'down' ? 0.8 : 1 }, this.st === 'run' ? 13 : 4); }
}
/** Three shoplifters at once. Catch them all before the exit for an extra life. */
export class Heist extends Ent {
  always = true; on = 0; crew: Thief[] = []; result = '';
  constructor(x: number, y: number, public n: number) { super(); this.w = 16; this.h = 16; this.place(x, y); }
  update(w: World) {
    const p = w.player; if (!this.on) { if (p.cx > this.cx && p.onGround) { this.on = 1; w.sfx('w_charge'); w.add(new Bubble(this.cx + 40, this.feet, STORY.heist, 2.6, '')); for (let i = 0; i < 3; i++) { const t = new Thief(this.cx + 84 + i * 44, this.feet); t.st = 'run'; t.face = 1; t.exit = this.cx + this.n * TILE; t.speed = 62 + i * 8; t.always = t.awake = true; w.add(t); this.crew.push(t); } } return; }
    if (this.result) return; const got = this.crew.filter(t => t.caught).length;
    if (got === 3) { this.result = 'won'; w.sfx('chime'); w.popup('ALL THREE!', p.cx, p.y - 18, '#ffd84a'); w.add(new Bill(p.cx + 30, p.y - 6, false)); } else if (this.crew.every(t => t.dead || t.caught)) { this.result = 'lost'; w.popup(`${got} OF 3 CAUGHT`, p.cx, p.y - 18, '#c9c1ea'); }
  }
  draw(w: World, c: C) { const X = Math.round(this.cx + this.n * TILE - w.cam.x), F = Math.round(this.feet - w.cam.y); box(c, '#3a4466', X - 2, F - 46, 26, 46); rect(c, '#1a2036', X + 2, F - 42, 18, 42); drawText(c, 'EXIT', X + 11, F - 57, { align: 'center', color: '#6fe07a' }); }
}
export class Pickle extends Small {
  cols = ['#6faf3a', '#ffffff', '#c5e08a']; w = 14; h = 18; hx: number; hy: number; ph: number;
  constructor(x: number, y: number, public range = 44) { super(); this.place(x, y); this.hx = this.x; this.hy = this.y; this.ph = x * 0.03; }
  update(w: World) { const t = w.frame * DT + this.ph, o = this.x; this.x = this.hx + Math.sin(t * 0.9) * this.range; this.y = this.hy + Math.sin(t * 2.7) * 20; this.face = this.x < o ? -1 : 1; }
  draw(_w: World, c: C, x: number, y: number) { drawObj(c, 'flying_pickle', Math.floor(this.t * 9) % 2, x + 7, y + 22, { flip: this.face < 0 }); }
}
/** Rolls, bounces off walls, and gets heavier every time it drops a level. */
export class Meatball extends Small {
  cols = ['#8a4a2a', '#c8323e', '#c98a4a']; w = 22; h = 24; size = 1; roll = 0; air = 0;
  constructor(x: number, y: number) { super(); this.place(x, y); this.face = -1; }
  update(w: World) {
    this.vx = this.face * (52 + (this.size - 1) * 70); const fall = this.vy; const r = physics(w, this); this.roll += this.vx * DT; if (r.wall) { this.face *= -1; w.sfxAt('block', this.cx, 0.4); }
    if (!r.ground) this.air += DT; else { if (this.air > 0.12 && fall > 90 && this.size < 1.5) { this.size += 0.2; const cx = this.cx, f = this.feet; this.w = Math.round(22 * this.size); this.h = Math.round(24 * this.size); this.place(cx, f); w.sfxAt('bosshit', this.cx, 0.3); w.dust(this.cx, f, 6); } this.air = 0; }
  }
  draw(_w: World, c: C, x: number, y: number) { drawObj(c, 'meatball', ((Math.floor(this.roll / 9) % 4) + 4) % 4, x + this.w / 2, y + this.h + 2, { sx: this.size, sy: this.size }); }
}
export { HoseItem };
