import { DT, P, TILE } from '../config/tuning';
import { CHARS, drawChar, drawObj, drawTile, frame } from '../engine/sprites';
import { drawText, textWidth, wrapText } from '../engine/font';
import { STORY } from '../config/story';
import type { HoseId } from '../engine/save';
import { Ent, TI, overlap, type EntDef } from './types';
import type { World } from './world';

type C = CanvasRenderingContext2D;
const DARK = '#17121f';
export const rect = (c: C, col: string, x: number, y: number, w: number, h: number) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
/** Pixel line built from squares, so nothing is antialiased. */
export function pxLine(c: C, col: string, x0: number, y0: number, x1: number, y1: number, s = 1) {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); c.fillStyle = col;
  for (let i = 0; i <= n; i++) c.fillRect(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), s, s);
}
export function pxDisc(c: C, col: string, x: number, y: number, r: number) { c.fillStyle = col; for (let dy = -r; dy <= r; dy++) { const w = Math.floor(Math.sqrt(r * r - dy * dy + r * 0.8)); c.fillRect(Math.round(x) - w, Math.round(y) + dy, w * 2, 1); } }

/** Gravity and ground collision for anything that walks. */
export function physics(w: World, e: Ent, g = 850) {
  const m = w.gravityAt(e.cx); const wasY = e.vy; e.vy = Math.min(P.maxFall, e.vy + g * m * DT);
  const wall = w.moveX(e, e.vx * DT); const r = w.moveY(e, ((wasY + e.vy) / 2) * DT);
  const ground = r === 'floor'; if (r) e.vy = 0;
  if (e.y > w.H * TILE + 40) e.dead = true;
  return { wall, ground };
}
const ledgeAhead = (w: World, e: Ent, dir: number) => { const tx = Math.floor((e.cx + dir * (e.w / 2 + 2)) / TILE), ty = Math.floor((e.feet + 4) / TILE); return !w.solid(tx, ty) && !w.oneWay(tx, ty); };

// ---------------------------------------------------------------- items
export class Bill extends Ent {
  w = 20; h = 13; base = 0;
  constructor(x: number, y: number, public hidden: boolean, public gift = false) { super(); this.place(x, y); this.vy = hidden ? 0 : -150; this.base = this.y; }
  update(w: World) { if (!this.hidden) { physics(w, this, 500); if (this.t > 9) this.dead = true; } }
  touch(w: World) { if (this.t < 0.25) return; this.dead = true; w.emit({ t: 'bill', hidden: this.hidden, gift: this.gift }); w.emit({ t: 'voice', id: 'short' }); w.popup('1UP', this.cx, this.y - 4, '#8fe08a'); w.burst(this.cx, this.cy, ['#8fe08a', '#ffffff'], 12, 100); }
  draw(_w: World, c: C, x: number, y: number) { if (!this.hidden && this.t > 7 && Math.floor(this.t * 10) % 2) return; drawObj(c, 'extra_life', 0, x + 10, y + 14 + Math.sin(this.t * 4) * 1.5); }
}
export class Capp extends Ent {
  w = 16; h = 20;
  constructor(x: number, y: number, public i: number) { super(); this.place(x, y); }
  touch(w: World) { if (w.capps[this.i]) return; this.dead = true; w.capps[this.i] = true; w.emit({ t: 'capp', i: this.i }); w.emit({ t: 'voice', id: 'short' }); w.popup('ICED CAPP!', this.cx, this.y - 4, '#e0b07a'); w.burst(this.cx, this.cy, ['#e0b07a', '#ffffff', '#ff5d6c'], 14, 110); }
  draw(w: World, c: C, x: number, y: number) {
    const b = Math.round(Math.sin(this.t * 3) * 2); drawObj(c, 'iced_capp', 0, x + 8, y + 20 + b, { variant: w.capps[this.i] ? 'ghost' : 'n', alpha: w.capps[this.i] ? 0.35 : 1 });
    if (!w.capps[this.i] && Math.floor(this.t * 3) % 3 === 0) rect(c, '#ffffff', x + 14, y + b, 1, 3), rect(c, '#ffffff', x + 13, y + 1 + b, 3, 1);
  }
}
/** A power-up that has popped out of a block. It hops out, lands and waits. */
export class HoseItem extends Ent {
  w = 18; h = 20; z = 3; settled = false; always = true;
  constructor(public kind: 'heart' | HoseId | 'gold', x: number, y: number, public block: number, face = 1) { super(); this.place(x, y); this.vy = block >= 0 ? -190 : 0; this.vx = block >= 0 ? 34 * face : 0; }
  update(w: World) {
    if (this.block >= 0 && this.t < 0.2) { this.y += this.vy * DT * 0.6; return; }
    if (!this.settled) { const r = physics(w, this, 520); if (r.wall) this.vx *= -1; if (r.ground) { this.settled = true; this.vx = 0; } }
    if (this.t > 14) this.dead = true;
  }
  touch(w: World) { if (this.t < 0.3) return; this.dead = true; w.takeHose(this.kind); }
  draw(_w: World, c: C, x: number, y: number) { if (this.t > 11 && Math.floor(this.t * 8) % 2) return; drawObj(c, 'hose_' + this.kind, 0, x + 9, y + 21 + (this.settled ? Math.round(Math.sin(this.t * 4)) - 1 : 0)); }
}
/** Golden Hose on a stand (Jackson Park). Comes back a few seconds after the last one runs out. */
export class GoldSpot extends Ent {
  w = 22; h = 30; ready = true; cd = 0; always = true;
  constructor(x: number, y: number, public refill = 2) { super(); this.place(x, y); }
  update(w: World) { if (!this.ready && w.player.gold <= 0) { this.cd -= DT; if (this.cd <= 0) { this.ready = true; w.sfxAt('chime', this.cx); } } }
  touch(w: World) { if (!this.ready) return; this.ready = false; this.cd = this.refill; w.takeHose('gold'); }
  draw(_w: World, c: C, x: number, y: number) {
    rect(c, DARK, x + 4, y + 26, 14, 4); rect(c, '#b8862a', x + 5, y + 27, 12, 2);
    if (this.ready) {
      const b = Math.round(Math.sin(this.t * 4) * 2); drawObj(c, 'hose_gold', 0, x + 11, y + 24 + b, { outline: Math.floor(this.t * 6) % 2 ? 'gold' : undefined });
      for (let i = 0; i < 4; i++) { const a = this.t * 2 + i * 1.57; rect(c, '#ffe98a', x + 11 + Math.cos(a) * 15, y + 12 + Math.sin(a) * 13, 1, 1); }
    } else drawObj(c, 'hose_gold', 0, x + 11, y + 24, { variant: 'ghost', alpha: 0.25 });
  }
}
export class Note extends Ent {
  w = 12; h = 10; z = 4; text: string; color: number;
  constructor(x: number, y: number, r: number) { super(); this.place(x, y); this.vy = -60; this.text = STORY.compliments[Math.floor(r * STORY.compliments.length)]; this.color = Math.floor(r * 97) % 3; }
  update(w: World) { if (this.t < 0.5) physics(w, this, 200); if (this.t > 5) this.dead = true; }
  draw(_w: World, c: C, x: number, y: number) { drawObj(c, 'sticky_note', this.color, x + 6, y + 10); const tw = textWidth(this.text) + 8; const bx = Math.round(x + 6 - tw / 2); rect(c, DARK, bx - 1, y - 17, tw + 2, 13); rect(c, '#ffe45c', bx, y - 16, tw, 11); drawText(c, this.text, bx + 4, y - 14, { color: DARK, shadow: null }); }
}

// ---------------------------------------------------------------- player water shot
export class Shot extends Ent {
  w = 12; h = 9; z = 5;
  constructor(x: number, y: number, dir: number) { super(); this.x = x - 6; this.y = y - 5; this.face = dir; this.vx = dir * P.shotSpeed; this.always = true; }
  update(w: World) {
    const hitWall = w.moveX(this, this.vx * DT);
    if (hitWall || this.t > 1.1 || !w.onScreen(this, 6)) { this.dead = true; w.splash(this.cx, this.cy, 6); return; }
    for (const e of w.ents) {
      if (e.dead || e === this || !e.awake || !overlap(this, e.box)) continue;
      const q = e as Ent & { shootable?: boolean };
      if (e.enemy ? e.shot(w, this.face) : q.shootable && e.shot(w, this.face)) { this.dead = true; w.splash(this.cx, this.cy, 10); w.sfx('splash', 0.6); return; }
    }
  }
  draw(_w: World, c: C, x: number, y: number) { drawObj(c, 'water_blast', Math.floor(this.t * 12) % 2, x + 6, y + 10, { flip: this.face < 0 }); }
}

// ---------------------------------------------------------------- scenery with a job
export class Checkpoint extends Ent {
  w = 18; h = 48; lit = false;
  constructor(x: number, y: number, public i: number) { super(); this.place(x, y); }
  touch(w: World) { if (this.lit) return; this.lit = true; if (this.i > w.checkpoint) { w.checkpoint = this.i; w.emit({ t: 'checkpoint', i: this.i }); w.sfx('checkpoint'); w.popup('CHECKPOINT', this.cx, this.y + 4, '#ffd84a'); w.burst(this.cx, this.y + 20, ['#fff', '#ffd84a'], 12, 90); } }
  draw(_w: World, c: C, x: number, y: number) { drawObj(c, 'checkpoint', this.lit ? 1 : 0, x + 9, y + 48); }
}
export class Goal extends Ent {
  w = 10; h = 96; pulled = 0; z = -1;
  constructor(x: number, y: number) { super(); this.place(x + 14, y); }
  touch(w: World) { if (this.pulled) return; const up = this.feet - w.player.y; const b = up > 88 ? 20 : up > 72 ? 15 : up > 54 ? 10 : up > 40 ? 5 : 2; this.pulled = 0.01; w.finish(b); w.popup(`+${b}`, this.cx, w.player.y - 10, '#ffd84a'); }
  update(w: World) { if (this.pulled) { this.pulled += DT; if (this.pulled < 2) for (let i = 0; i < 3; i++) w.splash(this.cx - 14, this.feet - 34, 2, 240); } }
  draw(_w: World, c: C, x: number, y: number) { drawObj(c, 'goal_flush', 0, x + 5 - 14, y + 96 + (this.pulled && this.pulled < 2 ? Math.round(Math.sin(this.pulled * 60)) * 0 : 0)); }
}
export class Bench extends Ent { w = 32; h = 18; z = -3; platform = true; constructor(x: number, y: number) { super(); this.place(x + 8, y); } surface(px: number) { return px > this.x && px < this.x + this.w ? this.y + 7 : null; } draw(_w: World, c: C, x: number, y: number) { drawObj(c, 'park_bench', 0, x + 16, y + 18); } }
export class Lamp extends Ent {
  w = 16; h = 60; z = -2; static R = 46;
  constructor(x: number, y: number) { super(); this.place(x, y); }
  draw(_w: World, c: C, x: number, y: number) { drawObj(c, 'lamp_post', 0, x + 8, y + 60); }
}
export const lampNear = (w: World, x: number, y: number, pad = 0) => { for (const e of w.ents) if (e instanceof Lamp && Math.abs(e.cx - x) < Lamp.R + pad && Math.abs(e.feet - y) < 70) return e; return null; };

/** Speech bubble above a point. Never blocks anything. */
export function drawBubble(c: C, text: string, x: number, y: number, maxW = 150) {
  const lines = wrapText(text, maxW); const tw = Math.max(...lines.map(l => textWidth(l))); const W = tw + 10, H = lines.length * 10 + 6;
  const bx = Math.round(Math.max(3, Math.min(381 - W, x - W / 2))), by = Math.round(Math.max(27, y - H - 6)); const px = Math.round(Math.max(bx + 6, Math.min(bx + W - 8, x)));
  rect(c, DARK, bx - 1, by, W + 2, H); rect(c, DARK, bx, by - 1, W, H + 2); rect(c, '#fbf6ea', bx, by, W, H);
  if (by + H < y) { rect(c, DARK, px - 4, by + H, 8, 2); rect(c, DARK, px - 3, by + H + 2, 6, 1); rect(c, DARK, px - 2, by + H + 3, 4, 1); rect(c, '#fbf6ea', px - 3, by + H - 1, 6, 2); rect(c, '#fbf6ea', px - 2, by + H + 1, 4, 1); rect(c, '#fbf6ea', px - 1, by + H + 2, 2, 1); }
  lines.forEach((l, i) => drawText(c, l, bx + 5, by + 4 + i * 10, { color: DARK, shadow: null }));
}
export class Rooch extends Ent {
  w = 18; h = 34; z = -1; talk = 0; text = '';
  constructor(x: number, y: number, public tip: string) { super(); this.place(x, y); }
  update(w: World) { const p = w.player; const near = Math.abs(p.cx - this.cx) < 58 && Math.abs(p.feet - this.feet) < 90; this.talk = near ? 2.2 : Math.max(0, this.talk - DT); if (this.talk > 0) this.face = p.cx < this.cx ? -1 : 1; }
  draw(_w: World, c: C, x: number, y: number) { drawChar(c, 'rooch', this.talk > 0 ? 'cheer' : 'idle', this.t, x + 9, y + 34, { flip: this.face < 0 }, 3); }
}
export class Bubble extends Ent {
  w = 18; h = 34; z = 6; always = true;
  constructor(x: number, y: number, public tip: string, public life: number, public sprite = 'rooch') { super(); this.place(x, y); }
  update() { if (this.t > this.life) this.dead = true; }
  draw(_w: World, c: C, x: number, y: number) { if (this.sprite) drawChar(c, this.sprite, 'cheer', this.t, x + 9, y + 34, {}, 3); }
}

// ---------------------------------------------------------------- moving and springy things
export class Tramp extends Ent {
  w = 32; h = 12; platform = true; sq = 0; constructor(x: number, y: number) { super(); this.place(x + 8, y); }
  surface(px: number) { return px > this.x - 2 && px < this.x + this.w + 2 ? this.y : null; }
  onLand(w: World) { const p = w.player; const hi = !!(w.prevBits & 8); p.vy = -(hi ? P.trampoline : P.trampoline * 0.84); p.onGround = false; p.ride = null; p.jumping = false; p.jetReady = true; p.hoverLeft = P.hoverTime; p.coyote = 0; p.buffer = 0; p.launch = 0.12; p.squash = -0.25; this.sq = 1; w.sfx('spring'); }
  update() { this.sq *= 0.85; }
  draw(_w: World, c: C, x: number, y: number) { const s = Math.round(this.sq * 5); rect(c, DARK, x, y + s, 32, 5); rect(c, '#3f72d8', x + 1, y + 1 + s, 30, 3); rect(c, '#8fb6ff', x + 4, y + 1 + s, 24, 1); for (const lx of [3, 26]) { rect(c, DARK, x + lx - 1, y + 5 + s, 5, 7 - s); rect(c, '#c5cad8', x + lx, y + 5 + s, 3, 6 - s); } }
}
export class Barbell extends Ent {
  w = 80; h = 12; platform = true; a = 0; load = 0;
  constructor(x: number, y: number) { super(); this.place(x, y - 2); }
  private top(px: number) { return this.y + 4 + this.a * (px - this.cx) / (this.w / 2); }
  surface(px: number) { return px > this.x - 1 && px < this.x + this.w + 1 ? this.top(px) : null; }
  pre(w: World) { const p = w.player; const on = p.ride === this; const want = on ? Math.max(-20, Math.min(20, (p.cx - this.cx) * 0.62)) : 0; const old = this.a; this.a += Math.max(-0.75, Math.min(0.75, (want - this.a) * 0.06)); if (on) { this.dy = this.a - old; if (Math.abs(this.a) > 15) this.dx = Math.sign(this.a) * 0.35; } }
  draw(_w: World, c: C, x: number, y: number) {
    const at = (i: number) => Math.round(y + 4 + this.a * (i - 40) / 40);
    for (let i = 0; i < 80; i++) { const yy = at(i); rect(c, DARK, x + i, yy - 0, 1, 6); rect(c, '#c5cad8', x + i, yy + 1, 1, 2); rect(c, '#8a90a6', x + i, yy + 3, 1, 2); }
    for (const [i, col] of [[2, '#e23b4e'], [9, '#3f72d8'], [66, '#3f72d8'], [73, '#e23b4e']] as [number, string][]) { const yy = at(i + 2); rect(c, DARK, x + i - 1, yy, 7, 17); rect(c, col, x + i, yy + 1, 5, 15); rect(c, '#ffffff', x + i + 1, yy + 2, 1, 12); }
    rect(c, DARK, x + 37, y + 9, 6, 6); rect(c, '#ffd84a', x + 38, y + 10, 4, 4);
  }
}
/** Rubber band: sags under you, then flings you up. */
export class Band extends Ent {
  h = 6; platform = true; sag = 0; st = 0; at = 0;
  constructor(x: number, y: number, n: number) { super(); this.w = n * TILE; this.x = x - 8; this.y = y - TILE + 2; }
  private dip(px: number) { const c = this.st ? this.at : this.w / 2; const d = px < c ? px / Math.max(1, c) : (this.w - px) / Math.max(1, this.w - c); return this.sag * Math.max(0, Math.min(1, d)); }
  surface(px: number) { const r = px - this.x; return r > -2 && r < this.w + 2 ? this.y + this.dip(r) : null; }
  onLand(w: World) { if (!this.st) { this.st = 0.001; w.sfx('creak', 0.6); } }
  pre(w: World) {
    const p = w.player; const on = p.ride === this;
    if (on) { this.at = Math.max(8, Math.min(this.w - 8, p.cx - this.x)); this.st += DT; const o = this.sag; this.sag = Math.min(16, this.sag + 60 * DT); this.dy = this.sag - o;
      if (this.st > 0.32) { const hi = !!(w.prevBits & 8); p.vy = -(hi ? 480 : 350); p.ride = null; p.onGround = false; p.jumping = false; p.coyote = 0; p.buffer = 0; p.launch = 0.12; p.jetReady = true; p.hoverLeft = P.hoverTime; p.squash = -0.25; this.st = 0; w.sfx('snap'); w.sfx('spring'); }
    } else { this.st = 0; this.sag = this.sag > 0.4 ? -this.sag * 0.72 : this.sag < -0.4 ? -this.sag * 0.72 : 0; }
  }
  draw(_w: World, c: C, x: number, y: number) {
    for (let i = 0; i < this.w; i++) { const yy = y + this.dip(i); rect(c, DARK, x + i, yy - 1, 1, 6); rect(c, '#ff6fa8', x + i, yy, 1, 2); rect(c, '#c83f7c', x + i, yy + 2, 1, 2); }
    for (const px of [-3, this.w - 3]) { rect(c, DARK, x + px, y - 5, 7, 14); rect(c, '#ffd84a', x + px + 1, y - 4, 5, 12); }
  }
}
export class Rope extends Ent {
  len: number; ax: number; ay: number; th = 0.45; om = 0; held = false; ext = 0; z = 1; always = true;
  constructor(x: number, y: number, len: number, public skin = '') { super(); this.len = len * TILE; this.ax = x; this.ay = y - TILE; this.w = this.h = 16; this.pos(); }
  private pos() { const L = this.len + this.ext; this.x = this.ax + Math.sin(this.th) * L - 8; this.y = this.ay + Math.cos(this.th) * L - 8; }
  pump(d: number) { this.om += d * 2.6 * DT; }
  release(w: World) { const L = this.len + this.ext, p = w.player; p.vx = Math.max(-230, Math.min(230, Math.cos(this.th) * this.om * L * 1.05)); p.vy = Math.min(-150, -Math.sin(this.th) * this.om * L * 0.8 - 215); this.held = false; p.launch = 0.05; w.sfx('snap', 0.5); }
  update(w: World) {
    const p = w.player; this.held = p.rope === this; const L = this.len + this.ext;
    if (!this.held) { const want = 0.45 * Math.sin(w.frame * DT * 2.2); this.th += (want - this.th) * 0.06; this.om = 0; this.ext *= 0.9; }
    else { this.om += -(620 / L) * Math.sin(this.th) * DT; this.om *= 0.998; this.th += this.om * DT; if (Math.abs(this.th) > 1.15) { this.th = Math.sign(this.th) * 1.15; this.om *= -0.3; } this.ext += (Math.abs(this.om) * 7 + 3 - this.ext) * 0.1; }
    this.pos();
    if (this.held) { p.x = this.cx - p.w / 2; p.y = this.cy + 2; p.vx = p.vy = 0; if (w.boxSolid(p.x, p.y, p.w, p.h)) { this.om *= -0.5; this.th += this.om * DT * 2; } }
  }
  touch(w: World) { const p = w.player; if (p.rope || p.ropeCd > 0 || p.onGround) return; p.rope = this; this.om = Math.max(-2.4, Math.min(2.4, p.vx / (this.len + this.ext))); p.vx = p.vy = 0; p.hoverLeft = P.hoverTime; p.ride = null; w.sfx('creak', 0.5); }
  draw(_w: World, c: C, x: number, y: number) {
    const ax = x + 8 - (this.cx - this.ax), ay = y + 8 - (this.cy - this.ay);
    pxLine(c, DARK, ax - 1, ay, x + 7, y + 8, 4); pxLine(c, '#ff9a3a', ax, ay, x + 8, y + 8, 2);
    rect(c, DARK, ax - 5, ay - 4, 11, 6); rect(c, '#ffd84a', ax - 4, ay - 3, 9, 4);
    if (this.skin === 'rig') { rect(c, DARK, x - 2, y + 2, 20, 12); rect(c, '#8a90a6', x - 1, y + 3, 18, 10); rect(c, '#ffe98a', x + 2, y + 10, 12, 4); rect(c, '#ffffff', x + 5, y + 11, 6, 2); return; }
    pxDisc(c, DARK, x + 8, y + 8, 6); pxDisc(c, '#ff6fa8', x + 8, y + 8, 5); rect(c, '#ffd0e2', x + 5, y + 5, 3, 2);
  }
}
function drawPlank(c: C, x: number, y: number, w: number) { for (let i = 0; i < w; i += 16) drawTile(c, 'platform', 0, x + i, y); }
export class MovPlat extends Ent {
  h = 6; platform = true; bx: number; by: number; always = true;
  constructor(x: number, y: number, n: number, public mx: number, public my: number, public period: number, public phase = 0) { super(); this.w = n * TILE; this.x = this.bx = x - 8; this.y = this.by = y - TILE; }
  surface(px: number) { return px > this.x - 1 && px < this.x + this.w + 1 ? this.y : null; }
  pre(w: World) { const k = 0.5 - 0.5 * Math.cos(((w.frame * DT) / this.period + this.phase) * Math.PI * 2); const nx = this.bx + this.mx * TILE * k, ny = this.by + this.my * TILE * k; this.dx = nx - this.x; this.dy = ny - this.y; this.x = nx; this.y = ny; }
  draw(w: World, c: C, x: number, y: number) {
    for (let i = 0; i <= 8; i++) rect(c, '#8a90a6', this.bx + this.w / 2 + this.mx * 2 * i - w.cam.x, this.by + 3 + this.my * 2 * i - w.cam.y, 1, 1);
    drawPlank(c, x, y, this.w);
  }
}
/** A platform with bad ping. It freezes, shows a ghost of where it goes next, then snaps there. */
export class LagPlat extends Ent {
  h = 8; platform = true; pts: [number, number][]; i = 0; k = 0; always = true; static HOLD = 84; static SNAP = 9;
  constructor(x: number, y: number, n: number, path: [number, number][], public phase = 0) { super(); this.w = n * TILE; this.pts = path.map(([a, b]) => [x - 8 + a * TILE, y - TILE + b * TILE]); this.x = this.pts[0][0]; this.y = this.pts[0][1]; this.k = Math.round(phase * (LagPlat.HOLD + LagPlat.SNAP)); }
  surface(px: number) { return px > this.x - 1 && px < this.x + this.w + 1 ? this.y : null; }
  get next() { return this.pts[(this.i + 1) % this.pts.length]; }
  pre(w: World) {
    this.k++; const H = LagPlat.HOLD, S = LagPlat.SNAP;
    if (this.k === H - 24) w.sfxAt('tick', this.cx);
    if (this.k > H) { const a = this.pts[this.i], b = this.next, q = Math.min(1, (this.k - H) / S); const nx = a[0] + (b[0] - a[0]) * q, ny = a[1] + (b[1] - a[1]) * q; this.dx = nx - this.x; this.dy = ny - this.y; this.x = nx; this.y = ny; if (this.k === H + 1) w.sfxAt('zap', this.cx); if (q >= 1) { this.i = (this.i + 1) % this.pts.length; this.k = 0; } }
  }
  draw(w: World, c: C, x: number, y: number) {
    const H = LagPlat.HOLD; const warn = this.k > H - 24; const [gx, gy] = this.next; const X = Math.round(gx - w.cam.x), Y = Math.round(gy - w.cam.y);
    const col = warn && this.k % 8 < 4 ? '#ffffff' : '#3fd6a8'; const off = Math.floor(this.k / 4) % 4;
    for (let i = 0; i < this.w; i++) if ((i + off) % 4 < 2) { rect(c, col, X + i, Y, 1, 1); rect(c, col, X + i, Y + 7, 1, 1); }
    rect(c, col, X, Y, 1, 8); rect(c, col, X + this.w - 1, Y, 1, 8);
    const j = warn ? (this.k % 4 < 2 ? 1 : -1) : 0;
    rect(c, DARK, x + j, y, this.w, 8); rect(c, '#2a8f78', x + 1 + j, y + 1, this.w - 2, 6); rect(c, '#5df0c4', x + 1 + j, y + 1, this.w - 2, 2);
    const n = 3 - Math.floor(this.k / (H / 3)); for (let i = 0; i < 3; i++) rect(c, i < n ? '#eafff8' : '#17614f', x + 5 + i * 4 + j, y + 4, 2, 2);
  }
}
export class Flamingo extends Ent {
  w = 26; h = 14; platform = true; base = 0; bx = 0; st = 0; ph = 0; always = true;
  constructor(x: number, y: number, phase: number, public drift = 10) { super(); this.place(x, y); this.base = this.y; this.bx = this.x; this.ph = phase; }
  surface(px: number) { return this.st < 1.05 && px > this.x - 3 && px < this.x + this.w + 3 ? this.y : null; }
  pre(w: World) {
    const t = w.frame * DT + this.ph; const ox = this.x, oy = this.y;
    let by = this.base; if (w.def.tide) by = Math.min(this.base + 40, Math.max(this.base - 12, w.tideY - 6 < this.base ? w.tideY - 6 : this.base));
    if (this.st > 0) this.st += DT;
    const sink = this.st > 1 ? Math.min(1, (this.st - 1) / 0.6) * 60 : 0; if (this.st > 3) { this.st = 0; }
    this.x = this.bx + Math.sin(t * 1.1) * this.drift; this.y = by + Math.sin(t * 2.2) * 4 + sink; this.dx = this.x - ox; this.dy = this.y - oy;
  }
  onLand(w: World) { w.bounce(this); if (!this.st) this.st = 0.01; w.splash(this.cx, this.feet, 8); }
  draw(_w: World, c: C, x: number, y: number) { const s = this.st; drawObj(c, 'floatmingo', Math.floor(this.t * 3) % 2, x + 13, y + 20, { alpha: s > 1 ? 0.55 : 1, sy: s > 0 && s < 0.15 ? 0.85 : 1 }); }
}

// ---------------------------------------------------------------- pipes and hazards
export class Pipe extends Ent {
  isPipe = true; dest: { x: number; y: number } | null = null; pt = 0; out = 0; z = 2;
  constructor(x: number, y: number, public id: string, public to: string, public plunger: boolean, depth: number) { super(); this.w = 32; this.x = x - 8; this.y = y - TILE; this.h = depth * TILE; }
  init(w: World) { if (this.to) for (const e of w.ents) if (e instanceof Pipe && e.id === this.to) this.dest = { x: e.cx, y: e.y }; }
  update(w: World) {
    if (!this.plunger) return;
    const p = w.player; const near = Math.abs(p.cx - this.cx) < 38 && p.feet > this.y - 70 && p.feet < this.feet + 8;
    this.pt += DT; if (this.out <= 0 && near && this.pt > 1.5) this.pt = 1.5;
    const c = this.pt % 4; this.out = c < 1.6 ? 0 : c < 1.9 ? (c - 1.6) / 0.3 : c < 3.6 ? 1 : (4 - c) / 0.4;
    if (this.pt >= 4) this.pt = 0;
    if (this.out > 0.3 && overlap(p, { x: this.cx - 7, y: this.y - 26 * this.out, w: 14, h: 26 * this.out })) { if (p.gold > 0) { this.plunger = false; this.out = 0; w.sfx('stomp'); w.burst(this.cx, this.y - 10, ['#e23b4e', '#fff'], 14, 130); } else p.hurt(w, this.cx); }
  }
  shot(w: World) { if (!this.plunger || this.out < 0.5) return false; this.plunger = false; this.out = 0; w.sfx('stomp'); w.burst(this.cx, this.y - 14, ['#e23b4e', '#ffffff'], 14, 130); return true; }
  get shootable() { return this.plunger && this.out > 0.5; }
  get box() { return { x: this.cx - 8, y: this.y - 28 * this.out, w: 16, h: 28 * this.out }; }
  draw(_w: World, c: C, x: number, y: number) {
    if (this.out > 0) { c.save(); c.beginPath(); c.rect(0, 0, 400, Math.round(y)); c.clip(); drawObj(c, 'plunger_snapper', Math.floor(this.t * 5) % 2, x + 16, y + 32 * (1 - this.out)); c.restore(); }
    drawTile(c, 'pipe_top', 0, x, y); for (let i = 16; i < this.h; i += 16) drawTile(c, 'pipe_body', 0, x, y + i);
    if (this.dest) { const b = Math.floor(this.t * 3) % 2; drawText(c, '\x03', x + 14, y - 12 + b, { color: '#aee9ff' }); }
  }
}
export class Geyser extends Ent {
  z = -1; constructor(x: number, y: number, hh: number, public on: number, public off: number, public phase: number) { super(); this.w = 14; this.h = hh * TILE; this.place(x, y); this.always = true; }
  private k(w: World) { return (w.frame * DT + this.phase) % (this.on + this.off); }
  active(w: World) { return !this.off || this.k(w) < this.on; }
  update(w: World) { if (this.active(w)) { if (w.frame % 40 === 0) w.sfxAt('splash', this.cx, 0.25); if (w.frame % 2 === 0) w.splash(this.cx, this.y, 1, 100); } }
  touch(w: World) { if (!this.active(w)) return; const p = w.player; p.vy = Math.max(-P.geyser, p.vy - 34); p.onGround = false; p.ride = null; p.jumping = false; p.jetReady = true; p.hoverLeft = P.hoverTime; p.launch = 0.05; p.coyote = 0; }
  draw(w: World, c: C, x: number, y: number) {
    const on = this.active(w); const f = y + this.h; rect(c, DARK, x - 3, f - 5, 20, 5); rect(c, '#c5cad8', x - 2, f - 4, 18, 3);
    if (on) { const n = w.frame; for (let i = 0; i < this.h - 5; i += 4) { const s = Math.round(Math.sin(i * 0.3 + n * 0.4) * 2); rect(c, '#4aa8ff', x + 1 + s, f - 9 - i, 12, 4); rect(c, '#aee9ff', x + 4 + s, f - 9 - i, 5, 4); if ((i + n * 3) % 24 < 6) rect(c, '#ffffff', x + 5 + s, f - 9 - i, 3, 3); } rect(c, '#ffffff', x - 2, y, 18, 3); rect(c, '#aee9ff', x, y - 2, 14, 2); }
    else if (this.k(w) > this.on + this.off - 0.6) for (let i = 0; i < 3; i++) rect(c, '#aee9ff', x + 3 + i * 4, f - 9 - ((w.frame + i * 5) % 9), 2, 3);
  }
}
export class Fire extends Ent {
  w = 14; h = 34; shootable = true; out = 0; constructor(x: number, y: number) { super(); this.place(x, y); }
  touch(w: World) { if (!this.out) w.player.hurt(w, this.cx); }
  shot(w: World) { if (this.out) return false; this.out = 0.01; w.sfx('splash'); w.burst(this.cx, this.cy, ['#ffffff', '#c5cad8'], 16, 70); return true; }
  update() { if (this.out && (this.out += DT) > 0.4) this.dead = true; }
  draw(_w: World, c: C, x: number, y: number) {
    if (this.out) return; const f = Math.floor(this.t * 9) % 3; const wob = [0, 2, -1][f];
    rect(c, '#e23b4e', x, y + 14, 14, 20); rect(c, '#e23b4e', x + 2 + wob, y + 4, 9, 12); rect(c, '#ff9a3a', x + 2, y + 18, 10, 16); rect(c, '#ff9a3a', x + 4 + wob, y + 9, 5, 10); rect(c, '#ffe45c', x + 4, y + 24, 6, 10); rect(c, '#fff6d8', x + 6, y + 28, 3, 6); rect(c, '#ff9a3a', x + 6 - wob, y - 1 + f, 2, 3);
  }
}
export class Switch extends Ent {
  w = 14; h = 16; shootable = true; on = false; constructor(x: number, y: number) { super(); this.place(x, y); }
  shot(w: World) { if (this.on) return false; this.on = true; const tx = Math.floor(this.cx / TILE); for (let y = 0; y < w.H; y++) for (let x = Math.max(0, tx - 6); x < Math.min(w.W, tx + 34); x++) if (w.tile(x, y) === TI.GATE) { w.tiles[y * w.W + x] = 0; w.burst(x * 16 + 8, y * 16 + 8, ['#ffd84a', '#8a90a6'], 4, 80); } w.sfx('switch'); w.sfx('gate'); w.shake(2, 0.3); return true; }
  draw(_w: World, c: C, x: number, y: number) { rect(c, DARK, x, y + 1, 14, 14); rect(c, this.on ? '#6fe07a' : '#e23b4e', x + 1, y + 2, 12, 12); rect(c, '#ffffff', x + 4, y + 5, 6, 6); rect(c, this.on ? '#2f9a4c' : '#a31f34', x + 6, y + 7, 2, 2); }
}
export class Laser extends Ent {
  z = 2; constructor(x: number, y: number, public on: number, public off: number, public phase: number) { super(); this.w = 6; this.x = x - 3; this.y = y - TILE; this.h = 16; this.always = true; }
  init(w: World) { this.h = w.floorBelow(this.x, this.y + 1) - this.y; }
  k(w: World) { return (w.frame * DT + this.phase) % (this.on + this.off); }
  update(w: World) { const k = this.k(w); if (k < this.on) { if (w.frame % 14 === 0) w.sfxAt('laser', this.cx, 0.35); } else if (k > this.on + this.off - 0.5 && w.frame % 10 === 0) w.sfxAt('tick', this.cx, 0.5); }
  touch(w: World) { if (this.k(w) < this.on) w.player.hurt(w, this.cx); }
  draw(w: World, c: C, x: number, y: number) {
    const k = this.k(w), on = k < this.on, warn = k > this.on + this.off - 0.5;
    if (on) { rect(c, '#ff2f5a', x, y, 6, this.h); rect(c, '#ffd0dc', x + 2, y, 2, this.h); } else for (let i = 0; i < this.h; i += 6) rect(c, warn ? (w.frame % 6 < 3 ? '#ffffff' : '#ff2f5a') : '#5c2a45', x + 2, y + i, 2, 2);
    for (const yy of [y - 3, y + this.h - 5]) { rect(c, DARK, x - 5, yy, 16, 8); rect(c, on ? '#ff5d6c' : '#8a90a6', x - 4, yy + 1, 14, 6); }
  }
}
/** Marks the ground, waits, then strikes. */
export class Lightning extends Ent {
  z = 4; always = true; top = 0; constructor(x: number, y: number, public period: number, public phase: number) { super(); this.w = 20; this.h = 200; this.place(x, y); }
  init(w: World) { this.y = 0; this.h = w.floorBelow(this.cx, this.feet - 8 < 0 ? 0 : 0) || this.h; }
  k(w: World) { return (w.frame * DT + this.phase) % this.period; }
  update(w: World) { const k = this.k(w), a = this.period - 1.25; if (k >= a && k - DT < a) w.sfxAt('w_lightning', this.cx, 0.6); if (k >= a + 1 && k - DT < a + 1) { w.sfxAt('thunder', this.cx, 0.7); if (w.onScreen(this)) { w.flash = 0.12; w.shake(2, 0.2); } } }
  touch(w: World) { if (this.k(w) >= this.period - 0.25) w.player.hurt(w, this.cx); }
  draw(w: World, c: C, x: number, y: number) {
    const k = this.k(w), a = this.period - 1.25; if (k < a) { rect(c, '#5a5180', x + 4, y + this.h - 1, 12, 2); return; }
    const g = y + this.h;
    if (k < a + 1) { const on = w.frame % 10 < 6; const s = Math.round((k - a) * 8); rect(c, on ? '#ffe45c' : '#fff6d8', x + 10 - 2 - s, g - 3, 4 + s * 2, 3); drawText(c, '!', x + 9, g - 16 - (on ? 1 : 0), { color: '#ffe45c' }); for (let i = 0; i < 4; i++) rect(c, '#ffe45c', x + 2 + i * 5, g - 6 - ((w.frame * 2 + i * 7) % 20), 1, 3); }
    else bolt(c, x + 10, y, g, w.frame);
  }
}
export function bolt(c: C, x: number, y0: number, y1: number, seed: number) {
  let px = x + 8, y = Math.max(-10, y0); let s = seed >> 1; const pts: [number, number][] = [[px, y]];
  while (y < y1) { y = Math.min(y1, y + 18); s = (s * 48271 + 11) % 2147483647; px = y >= y1 ? x : x + (s % 17) - 8; pts.push([px, y]); }
  for (const [col, w] of [['#5ec8ff', 5], ['#ffffff', 2]] as [string, number][]) for (let i = 1; i < pts.length; i++) pxLine(c, col, pts[i - 1][0] - w / 2, pts[i - 1][1], pts[i][0] - w / 2, pts[i][1], w);
}

// ---------------------------------------------------------------- enemies
export class Moe extends Ent {
  enemy = true; w = CHARS.moe.hitbox.w; h = CHARS.moe.hitbox.h; st: 'walk' | 'flat' | 'dizzy' = 'walk'; k = 0;
  constructor(x: number, y: number) { super(); this.place(x, y); this.face = -1; }
  update(w: World) {
    if (this.st === 'flat') { physics(w, this); this.k += DT; if (this.k > 0.7) { this.st = 'dizzy'; this.k = 0; this.vy = -140; this.face = w.player.cx < this.cx ? 1 : -1; } return; }
    if (this.st === 'dizzy') { this.k += DT; this.vx = this.face * 46; physics(w, this); if (this.k > 7 || !w.onScreen(this, 20)) this.dead = true; return; }
    this.vx = this.face * 28; const r = physics(w, this); if (r.wall || (r.ground && ledgeAhead(w, this, this.face))) this.face *= -1;
  }
  stomp(w: World) { this.beat(w); return 'hit' as const; }
  private beat(w: World) { w.defeat(this); this.st = 'flat'; this.k = 0; this.vx = 0; this.enemy = false; this.hurts = false; this.z = -1; }
  shot(w: World) { this.beat(w); w.sfx('stomp'); return true; }
  golden(w: World) { this.beat(w); w.sfx('stomp'); w.burst(this.cx, this.cy, ['#ffd84a', '#fff'], 12, 140); }
  draw(_w: World, c: C, x: number, y: number) {
    const cx = x + this.w / 2, f = y + this.h;
    if (this.st === 'flat') return drawChar(c, 'moe', 'squash', 0, cx, f, { flip: this.face < 0 });
    drawChar(c, 'moe', 'run', this.t, cx + (this.st === 'dizzy' ? Math.sin(this.t * 9) * 2 : 0), f, { flip: this.face < 0 }, 8);
    if (this.st === 'dizzy') for (let i = 0; i < 3; i++) { const a = this.t * 6 + i * 2.1; const sx = cx + Math.cos(a) * 11, sy = f - 36 + Math.sin(a) * 3; rect(c, '#ffd84a', sx - 1, sy, 3, 1); rect(c, '#ffd84a', sx, sy - 1, 1, 3); }
  }
}
const AN = CHARS.marko.stretchArmAnchor!, MK = CHARS.marko;
export class Marko extends Ent {
  enemy = true; w = MK.hitbox.w; h = MK.hitbox.h; st: 'walk' | 'windup' | 'stretch' | 'splits' | 'boing' = 'walk'; k = 0; arm = 0; cd = 0.4; hp: number; out = 0; back = false; home: number; platform = false; reach: number; hitT = 0; duel = false; chip = 0;
  constructor(x: number, y: number, public tough = false, reach = 8) { super(); this.place(x, y); this.home = x; this.face = -1; this.hp = tough ? 2 : 1; this.platform = tough; this.reach = reach * TILE; }
  get armY() { return this.feet - (MK.feetY - AN.y); }
  get armX() { return this.cx + this.face * (AN.x - MK.frameWidth / 2); }
  get box() { const b = MK.hitboxByAnim![this.st === 'stretch' ? 'windup' : this.st] ?? MK.hitbox; return { x: this.cx - b.w / 2, y: this.feet - b.h, w: b.w, h: b.h }; }
  armBox() { const a = this.armX; return { x: this.face > 0 ? a : a - this.arm, y: this.armY - 3, w: this.arm, h: 7 }; }
  get open() { return this.st !== 'stretch' && this.st !== 'boing'; }
  get bridge() { return this.tough && this.st === 'stretch' && this.out > 0.5 && this.arm > 20; }
  surface(px: number) { if (!this.bridge) return null; const b = this.armBox(); return px > b.x - 3 && px < b.x + b.w + 3 ? b.y : null; }
  update(w: World) {
    const p = w.player; this.k += DT; this.hitT = Math.max(0, this.hitT - DT);
    if (this.st === 'boing') { this.vy += 500 * DT; this.x += this.vx * DT; this.y += this.vy * DT; if (this.k > 1.6) this.dead = true; return; }
    this.vx = 0;
    if (this.st === 'walk') {
      this.cd -= DT; const d = p.cx - this.cx;
      if (this.cd <= 0 && Math.abs(d) < (this.duel ? 300 : this.tough ? this.reach + 40 : 140) && Math.abs(p.feet - this.feet) < (this.tough ? 90 : 60) && w.onScreen(this, -6)) { this.face = d < 0 ? -1 : 1; this.st = 'windup'; this.k = 0; w.sfx('creak'); }
      else if (!this.tough) { this.vx = this.face * 24; if (Math.abs(this.cx - this.home) > 40 && (this.cx - this.home) * this.face > 0) this.face *= -1; }
      const r = physics(w, this); if (r.wall || (this.vx && r.ground && ledgeAhead(w, this, this.face))) this.face *= -1;
      return;
    }
    physics(w, this);
    if (this.st === 'windup') { if (this.k >= 0.7) { this.st = 'stretch'; this.k = 0; this.arm = 0; this.out = 0; this.back = false; w.sfx('boing', 0.6); } }
    else if (this.st === 'stretch') {
      this.out += DT;
      if (!this.back) {
        const n = this.arm + 430 * DT; const tipX = this.armX + this.face * (n + 12);
        const wall = w.solid(Math.floor(tipX / TILE), Math.floor(this.armY / TILE));
        if (!wall && n < this.reach) this.arm = n; else if (this.k > (this.tough ? 3.6 : 0.55)) { this.back = true; w.sfx('snap'); }
      } else { this.arm -= 640 * DT; if (this.arm <= 0) { this.arm = 0; this.st = 'splits'; this.k = 0; if (p.ride === this) p.ride = null; } }
      if (this.arm > 4 && p.state === 'play' && !this.bridge && !(this.tough && this.back) && overlap(p, this.armBox())) p.hurt(w, this.cx);
    } else if (this.st === 'splits' && this.k > (this.tough ? 1.6 : 1.2)) { this.st = 'walk'; this.cd = 0.9; this.k = 0; }
  }
  private beat(w: World) { w.defeat(this); this.st = 'boing'; this.k = 0; this.arm = 0; this.enemy = false; this.platform = false; this.hurts = false; this.vy = -300; this.vx = (this.cx < w.player.cx ? -1 : 1) * 130; this.z = 5; w.sfx('boing'); w.add(new Note(this.cx, this.feet - 6, w.rand())); if (this.tough) this.reward(w); }
  /** Beating the bridge Marko leaves rubber bands across the gap, so nobody gets stranded. */
  private reward(w: World) { const ty = Math.floor((this.feet + 2) / TILE), tx = Math.floor(this.cx / TILE); let x = tx; while (x > 0 && w.solid(x, ty)) x--; for (let n = 0; n < 14 && x > 0 && !w.solid(x, ty); n++, x--) w.tiles[ty * w.W + x] = TI.ONEWAY; }
  stomp(w: World) { if (--this.hp <= 0) this.beat(w); else { this.st = 'walk'; this.k = 0; this.cd = 0.8; this.arm = 0; this.hitT = 0.5; w.popup('*boing*', this.cx, this.y - 4); } return 'hit' as const; }
  shot(w: World) { if (this.duel) { if (++this.chip % 4 === 0) this.stomp(w); return true; } if (this.tough) { w.popup('tickles!', this.cx, this.y - 4); return true; } this.beat(w); return true; }
  golden(w: World) { this.beat(w); }
  draw(_w: World, c: C, x: number, y: number) {
    const cx = x + this.w / 2, f = y + this.h, fl = this.face < 0;
    if (this.st === 'boing') { const s = Math.sin(this.k * 22) * 0.35; return drawChar(c, 'marko', 'cheer', this.t, cx, f, { flip: fl, sx: 1 + s, sy: 1 - s }); }
    if (this.arm > 0) drawArm(c, cx + this.face * (AN.x - 32), f - (MK.feetY - AN.y), this.arm, this.face, this.bridge);
    const an = this.st === 'walk' ? (this.tough ? 'idle' : 'run') : this.st;
    drawChar(c, 'marko', an, this.t, cx, f, { flip: fl, variant: this.hitT > 0.35 ? 'white' : 'n' }, an === 'windup' ? 14 : an === 'splits' ? 5 : 7);
    if (this.st === 'splits' && this.k < 0.7) drawText(c, '*snap*', cx, f - 48, { align: 'center' });
  }
}
export function drawArm(c: C, ax: number, ay: number, len: number, face: number, safe = false) {
  const n = Math.ceil(len / 8); ax = Math.round(ax); ay = Math.round(ay);
  for (let i = 0; i < n; i++) { const s = Math.min(8, Math.round(len) - i * 8); const f = frame('marko_arm', 0, face < 0); if (s > 0) c.drawImage(f, 0, 0, s, 7, face > 0 ? ax + i * 8 : ax - i * 8 - s, ay - 3, s, 7); }
  const h = frame('marko_hand', 0, face < 0); const hx = face > 0 ? ax + Math.round(len) - 2 : ax - Math.round(len) - 13; c.drawImage(h, hx, ay - 6);
  if (safe) for (let i = 4; i < len; i += 12) rect(c, '#ffffff', face > 0 ? ax + i : ax - i, ay - 3, 3, 1);
}
export class Bat extends Ent {
  enemy = true; w = 20; h = 14; st: 'hang' | 'warn' | 'swoop' | 'rise' = 'hang'; k = 0; hx: number; hy: number; tx = 0; ty = 0; sx = 0;
  constructor(x: number, y: number) { super(); this.x = this.hx = x - 10; this.y = this.hy = y - 15; }
  update(w: World) {
    const p = w.player; this.k += DT;
    if (this.st === 'hang') { if (this.k > 0.6 && Math.abs(p.cx - this.cx) < 100 && p.y > this.y - 8 && p.y - this.y < 170) { this.st = 'warn'; this.k = 0; w.sfx('bat'); this.face = p.cx < this.cx ? -1 : 1; } }
    else if (this.st === 'warn') { if (this.k > 0.45) { this.st = 'swoop'; this.k = 0; this.sx = this.x; this.tx = p.cx + p.vx * 0.25 - this.cx; this.ty = Math.min(p.cy - this.cy, 130); } }
    else if (this.st === 'swoop') { const q = this.k / 1.25; this.x = this.sx + this.tx * 2 * q; this.y = this.hy + this.ty * Math.sin(Math.PI * Math.min(1, q)); if (q >= 1) { this.st = 'rise'; this.k = 0; } }
    else { this.y += (this.hy - this.y) * 0.1; if (this.k > 0.8) { this.st = 'hang'; this.k = 0; } }
  }
  private beat(w: World) { w.defeat(this); this.dead = true; w.burst(this.cx, this.cy, ['#8a5cf0', '#fff', '#c5cad8'], 14, 140); }
  stomp(w: World) { this.beat(w); return 'hit' as const; }
  shot(w: World) { this.beat(w); w.sfx('stomp'); return true; }
  golden(w: World) { this.beat(w); w.sfx('stomp'); }
  draw(_w: World, c: C, x: number, y: number) { const j = this.st === 'warn' ? (Math.floor(this.k * 30) % 2) * 2 - 1 : 0; drawObj(c, 'headset_bat', this.st === 'hang' ? 0 : Math.floor(this.t * 10) % 2, x + 10 + j, y + 18, { flip: this.face < 0 }); if (this.st === 'warn') drawText(c, '!', x + 9, y - 10, { color: '#ffe45c' }); }
}
/** Shades keep coming back while you're away, which is what makes the park impossible to clear without gold. */
abstract class Shade extends Ent {
  enemy = true; hx = 0; hy = 0; gone = 0; wave = false;
  protected beat(w: World) { w.defeat(this); w.burst(this.cx, this.cy, ['#7a4fd0', '#2a2438', '#ffd84a'], 18, 160); w.sfx('stomp'); w.sfx('shade'); if (this.wave) { this.dead = true; return; } this.gone = 5; this.enemy = false; }
  protected away(w: World) {
    if (this.gone <= 0) return false; this.gone -= DT;
    if (this.gone <= 0) { if (w.player.gold > 0 || Math.abs(w.player.cx - this.hx) < 230) this.gone = 0.5; else { this.x = this.hx; this.y = this.hy; this.vy = 0; this.enemy = true; } } return this.gone > 0;
  }
  /** Turns the shade around at the edge of lamp light. */
  protected shy(w: World) { const l = lampNear(w, this.cx + this.face * 10, this.feet); if (!l) return false; this.face = this.cx < l.cx ? -1 : 1; return true; }
  golden(w: World) { this.beat(w); }
}
export class Crawler extends Shade {
  w = 28; h = 20; st: 'prowl' | 'crouch' | 'leap' = 'prowl'; k = 0;
  constructor(x: number, y: number) { super(); this.place(x, y); this.hx = this.x; this.hy = this.y; this.face = -1; }
  update(w: World) {
    if (this.away(w)) return; const p = w.player; this.k += DT; const d = p.cx - this.cx, far = Math.abs(d); const lit = lampNear(w, p.cx, p.feet, -4);
    if (this.st === 'prowl') {
      const chase = far < 170 && !lit && p.gold <= 0; const flee = far < 120 && p.gold > 0;
      if (chase && this.k > 0.3) this.face = Math.sign(d) || 1; if (flee) this.face = -Math.sign(d) || 1;
      const s = this.shy(w); this.vx = this.face * (chase ? 52 : flee ? 60 : 24);
      const r = physics(w, this); if (r.wall || (r.ground && ledgeAhead(w, this, this.face))) { this.face *= -1; this.k = 0; }
      if (chase && !s && far < 74 && Math.abs(p.feet - this.feet) < 50 && this.k > 0.9 && w.onScreen(this)) { this.st = 'crouch'; this.k = 0; w.sfx('shade'); }
    } else if (this.st === 'crouch') { this.vx = 0; physics(w, this); if (this.k > 0.38) { this.st = 'leap'; this.k = 0; this.vy = -230; this.vx = this.face * 125; } }
    else { if (lampNear(w, this.cx + this.face * 8, this.feet, -8)) this.vx = 0; const r = physics(w, this); if (r.ground && this.k > 0.1) { this.st = 'prowl'; this.k = 0; } }
  }
  stomp(w: World) { this.beat(w); return 'hit' as const; }
  shot(w: World) { this.beat(w); return true; }
  draw(_w: World, c: C, x: number, y: number) { if (this.gone > 0) return; const cr = this.st === 'crouch'; drawObj(c, 'shade_crawler', this.st === 'leap' ? 1 : Math.floor(this.t * 6) % 2, x + 14 + (cr ? (Math.floor(this.k * 30) % 2) : 0), y + 20, { flip: this.face < 0, sy: cr ? 0.8 : 1 }); }
}
export class Brute extends Shade {
  w = 26; h = 50; constructor(x: number, y: number) { super(); this.place(x, y); this.hx = this.x; this.hy = this.y; this.face = -1; }
  update(w: World) {
    if (this.away(w)) return; const p = w.player; const d = p.cx - this.cx; const lit = lampNear(w, p.cx, p.feet, -4);
    if (Math.abs(d) < 150 && !lit && p.gold <= 0 && this.t % 1 < 0.05) this.face = Math.sign(d) || 1;
    this.shy(w); this.vx = this.face * (Math.abs(d) < 150 && !lit ? 34 : 16); const r = physics(w, this); if (r.wall || (r.ground && ledgeAhead(w, this, this.face))) this.face *= -1;
  }
  stomp(_w: World) { return 'hurt' as const; }
  shot(w: World) { w.popup('...', this.cx, this.y - 4, '#a98cf0'); this.x += w.player.cx < this.cx ? 3 : -3; return true; }
  draw(_w: World, c: C, x: number, y: number) { if (this.gone > 0) return; drawObj(c, 'shade_brute', Math.floor(this.t * 3) % 2, x + 13, y + 50, { flip: this.face < 0 }); }
}
export type { EntDef };
