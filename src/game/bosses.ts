import { DT, TILE, VIEW_W } from '../config/tuning';
import { CHARS, drawChar, drawObj } from '../engine/sprites';
import { drawText } from '../engine/font';
import { STORY } from '../config/story';
import { Ent, overlap } from './types';
import type { World } from './world';
import type { SfxId } from '../engine/audio';
import { Brute, Crawler, GoldSpot, HoseItem, LagPlat, bolt, drawBubble, physics, pxDisc, pxLine, rect } from './ents';

type C = CanvasRenderingContext2D;
const DARK = '#17121f';
const G = 850;

/** Locks the camera and starts the fight once the player is well inside. */
export class Arena extends Ent {
  constructor(x: number, public id: string, public wide: number) { super(); this.x = x; this.y = 0; this.w = wide * TILE; this.h = 1; this.always = true; }
  update(w: World) {
    const p = w.player; if (p.cx < this.x + 44 || p.state !== 'play') return;
    this.dead = true; w.camLock = this.x; w.bounds = { l: this.x + 2, r: this.x + VIEW_W - 2 };
    const floor = w.floorBelow(this.x + 200, p.y);
    if (this.id === 'julian') { w.add(new Julian(this.x + 300, floor, this.x)); w.say(STORY.julianIntro); w.emit({ t: 'music', id: 'boss' }); }
    if (this.id === 'adam') { w.add(new Adam(this.x, floor)); w.say(STORY.adamIntro); w.emit({ t: 'music', id: 'boss' }); }
    if (this.id === 'zein') {
      const ph = Math.max(0, w.checkpoint - 10); w.add(new Cage(this.x + 344, floor - 84)); w.add(new Zein(this.x + 290, floor, this.x, ph));
      w.say(ph === 0 ? STORY.zeinIntro : ph === 1 ? STORY.zeinPhase2 : STORY.zeinPhase3); w.emit({ t: 'music', id: 'final' });
    }
    if (this.id === 'stand') { w.add(new LastStand(this.x, floor)); w.emit({ t: 'music', id: 'jackson' }); }
  }
}

/** Shared boss behavior: a state clock, a hit flash and the stomp rule. */
abstract class Boss extends Ent {
  enemy = true; hp = 3; max = 3; st = 'idle'; k = 0; flash = 0; always = true; talkT = 0; line = ''; n = 0; chip = 0; z = 1;
  abstract sprite: string; name = ''; color = '#ff6b7a';
  get open() { return this.st === 'open'; }
  go(s: string) { this.st = s; this.k = 0; }
  bubble(s: string, t = 2.2) { this.line = s; this.talkT = t; }
  warn(w: World, id: SfxId) { w.sfx(id); }
  protected base(w: World) { this.k += DT; this.flash = Math.max(0, this.flash - DT); this.talkT = Math.max(0, this.talkT - DT); w.boss = { name: this.name, hp: this.hp, max: this.max, color: this.color }; }
  protected abstract onHit(w: World): void;
  protected damage(w: World) { this.hp--; this.chip = 0; this.flash = 0.6; w.sfx('bosshit'); w.shake(4, 0.3); w.pause(6); w.burst(this.cx, this.y + 8, ['#ffd84a', '#ffffff', '#ff5d6c'], 22, 170); this.onHit(w); }
  stomp(w: World) { if (this.open) this.damage(w); else w.popup('*boing*', this.cx, this.y - 6); return 'hit' as const; }
  shot(w: World) { if (this.open && ++this.chip >= 5) this.damage(w); else { this.flash = 0.06; } return true; }
  golden(w: World) { if (this.open) this.damage(w); }
  toward(w: World) { return w.player.cx < this.cx ? -1 : 1; }
  protected stars(c: C, x: number, y: number) { for (let i = 0; i < 4; i++) { const a = this.t * 5 + i * 1.57; const sx = x + Math.cos(a) * 16, sy = y + Math.sin(a) * 4; rect(c, '#ffd84a', sx - 1, sy, 3, 1); rect(c, '#ffd84a', sx, sy - 1, 1, 3); } }
  protected hint(c: C, x: number, y: number) { if (this.open) drawText(c, '\x03', x, y - 12 + (Math.floor(this.t * 4) % 2) * 2, { align: 'center', color: '#ffe45c' }); }
}

export class Lob extends Ent {
  z = 5; always = true; spin = 0;
  constructor(public kind: 'sock' | 'controller' | 'cash' | 'debris', x: number, y: number, vx: number, vy: number, public g = 420) { super(); this.w = kind === 'debris' ? 14 : 10; this.h = kind === 'cash' ? 6 : 10; this.x = x - this.w / 2; this.y = y - this.h / 2; this.vx = vx; this.vy = vy; }
  update(w: World) {
    this.vy += this.g * DT; if (this.kind === 'cash') { this.vy = Math.min(this.vy, 62); this.vx = Math.abs(this.vx) > 40 ? this.vx * 0.985 : this.vx; this.x += Math.sin(this.t * 6) * 0.7; }
    this.x += this.vx * DT; this.y += this.vy * DT;
    if (w.boxSolid(this.x + 2, this.y + 2, this.w - 4, this.h - 2) || this.y > w.H * TILE) { this.dead = true; w.dust(this.cx, this.feet, 4); if (this.kind === 'debris') w.sfx('block', 0.5); }
  }
  touch(w: World) { if (w.player.gold > 0) { this.dead = true; return; } if (w.player.hurt(w, this.cx)) this.dead = true; }
  draw(_w: World, c: C, x: number, y: number) {
    const f = Math.floor(this.t * 8) % 2 === 1;
    if (this.kind === 'sock') drawObj(c, 'sock', 0, x + 5, y + 12, { flip: f }); else if (this.kind === 'controller') drawObj(c, 'controller', 0, x + 5, y + 11, { flip: f });
    else if (this.kind === 'cash') { rect(c, DARK, x - 1, y - (f ? 0 : 1), 12, f ? 6 : 8); rect(c, '#7fc98a', x, y + (f ? 1 : 0), 10, f ? 4 : 6); rect(c, '#2f7a46', x + 4, y + (f ? 2 : 1), 2, f ? 2 : 4); }
    else { rect(c, DARK, x, y, 14, 12); rect(c, '#6a4a78', x + 1, y + 1, 12, 10); rect(c, '#9a78a8', x + 2, y + 2, 6, 3); rect(c, '#ff5d6c', x + 9, y + 7, 2, 2); }
  }
}
export class Wave extends Ent {
  z = 5; always = true; constructor(x: number, feet: number, dir: number, public kind: 'mic' | 'dust', speed: number) { super(); this.w = 12; this.h = kind === 'mic' ? 20 : 15; this.place(x, feet); this.face = dir; this.vx = dir * speed; }
  update(w: World) { this.x += this.vx * DT; if (this.t > 3.2 || w.bounds && (this.cx < w.bounds.l || this.cx > w.bounds.r)) this.dead = true; }
  touch(w: World) { w.player.hurt(w, this.cx); }
  draw(_w: World, c: C, x: number, y: number) {
    if (this.kind === 'mic') return drawObj(c, 'mic_wave', Math.floor(this.t * 10) % 2, x + 6, y + 22, { flip: this.face < 0 });
    const s = Math.floor(this.t * 12) % 2; for (const [i, h] of [[0, 6], [3, 11], [6, 15], [9, 10]]) { const hh = h - s; const px = this.face > 0 ? x + i : x + 9 - i; rect(c, DARK, px - 1, y + 15 - hh - 1, 5, hh + 1); rect(c, i === 6 ? '#e6c79a' : '#b98c5a', px, y + 15 - hh, 3, hh); }
  }
}
class Strike extends Ent {
  z = 5; always = true; constructor(x: number, feet: number) { super(); this.w = 18; this.h = 220; this.place(x, feet); }
  update(w: World) { if (this.t >= 1 && this.t - DT < 1) { w.sfx('thunder'); w.flash = 0.1; w.shake(2, 0.2); } if (this.t > 1.22) this.dead = true; }
  touch(w: World) { if (this.t >= 1) w.player.hurt(w, this.cx); }
  draw(w: World, c: C, x: number, y: number) { const g = y + this.h; if (this.t < 1) { const s = Math.round(this.t * 7); rect(c, w.frame % 8 < 4 ? '#ffe45c' : '#fff', x + 7 - s, g - 3, 4 + s * 2, 3); drawText(c, '!', x + 8, g - 16, { color: '#ffe45c' }); } else bolt(c, x + 9, 0, g, w.frame); }
}

// ---------------------------------------------------------------- Julian
export class Julian extends Boss {
  sprite = 'julian'; w = CHARS.julian.hitbox.w; h = CHARS.julian.hitbox.h; name = STORY.names.julian; color = '#f08070'; q = 0; left = 0;
  constructor(x: number, y: number, public ax: number) { super(); this.place(x, y); this.face = -1; }
  update(w: World) {
    this.base(w); const L = this.ax + 6, R = this.ax + VIEW_W - 6;
    if (this.st === 'out') { this.vy += G * DT; this.y += this.vy * DT; this.x += this.vx * DT; if (this.k > 1.3) { this.dead = true; w.boss = null; w.bounds = { l: this.ax, r: w.W * TILE }; w.camLock = null; } return; }
    physics(w, this);
    if (this.x < L) this.x = L; if (this.x + this.w > R) this.x = R - this.w;
    if (this.st === 'idle') { this.vx = 0; this.face = this.toward(w); if (this.k > 0.7) { const s = this.n++ % (this.hp < 3 ? 3 : 2); if (s === 0) { this.go('sockwarn'); this.warn(w, 'w_socks'); this.left = 5 - this.hp; } else { this.go('slidewarn'); this.warn(w, 'w_slide'); } } }
    else if (this.st === 'sockwarn') { this.face = this.toward(w); if (this.k > 0.6) { this.go('throw'); } }
    else if (this.st === 'throw') { if (this.k > 0.32) { this.k = 0; this.face = this.toward(w); const d = Math.abs(w.player.cx - this.cx); const T = 0.95; w.add(new Lob('sock', this.cx + this.face * 14, this.y + 10, this.face * Math.min(230, d / T), -165)); w.sfx('shot', 0.6); if (--this.left <= 0) this.go('idle'); } }
    else if (this.st === 'slidewarn') { this.vx = 0; if (this.k < 0.4) this.face = this.toward(w); if (this.k > 0.7) { this.go('slide'); this.vx = this.face * (190 + (3 - this.hp) * 22); w.sfx('snap'); } }
    else if (this.st === 'slide') { if (w.frame % 3 === 0) w.dust(this.cx - this.face * 8, this.feet, 1); if (this.x <= L + 0.5 && this.vx < 0 || this.x + this.w >= R - 0.5 && this.vx > 0) { this.vx = -this.face * 60; this.vy = -170; this.go('open'); w.shake(4, 0.3); w.sfx('bosshit', 0.5); this.bubble('My socks!', 1.6); } }
    else if (this.st === 'open') { this.vx *= 0.94; if (this.k > 2.4) this.go('idle'); }
    else if (this.st === 'hit') { this.vx = this.face * -90; if (this.k > 0.5) { this.vx = 0; this.go('idle'); } }
  }
  protected onHit(w: World) {
    if (this.hp <= 0) { this.go('out'); this.enemy = false; this.vy = -280; this.vx = 70; w.boss = null; w.sfx('bossdown'); w.emit({ t: 'bossdown' }); w.emit({ t: 'voice', id: 'full' }); w.popup(STORY.julianLose, this.ax + 190, this.y - 40); w.ents.forEach(e => { if (e instanceof Lob) e.dead = true; }); return; }
    this.go('hit'); this.face = this.cx < this.ax + 190 ? -1 : 1; this.vy = -190; this.n = 0;
  }
  draw(_w: World, c: C, x: number, y: number) {
    const cx = x + this.w / 2, f = y + this.h; const an = ({ sockwarn: 'cheer', throw: 'attack', slidewarn: 'run', slide: 'fall', open: 'hurt', hit: 'hurt', out: 'hurt' } as Record<string, string>)[this.st] ?? 'idle';
    drawChar(c, 'julian', an, this.t, cx, f, { flip: this.face < 0, variant: this.flash > 0 && Math.floor(this.flash * 20) % 2 ? 'white' : 'n', sy: this.st === 'open' ? 0.82 : 1 }, this.st === 'slidewarn' ? 20 : 6);
    if (this.st === 'slidewarn' || this.st === 'sockwarn') drawText(c, '!', cx, f - 58, { align: 'center', color: '#ffe45c', bold: true });
    if (this.st === 'open') { this.stars(c, cx, f - 40); this.hint(c, cx, f - 46); }
    if (this.talkT > 0) drawBubble(c, this.line, cx, f - 50);
  }
}

// ---------------------------------------------------------------- Adam and the paws
export class Paw extends Ent {
  z = 3; always = true; st: 'aim' | 'lock' | 'fall' | 'rest' | 'swipe' | 'rise' = 'aim'; k = 0; w = 34; h = 46; ty: number; tx: number; ex = 0; platform = true;
  constructor(public cat: boolean, x: number, public floor: number, public top: number, private fast: number) { super(); this.tx = x; this.ty = floor; this.place(x, top); }
  surface(px: number) { return this.st === 'rest' && !this.cat && px > this.x - 2 && px < this.x + this.w + 2 ? this.y : null; }
  update(w: World) {
    const p = w.player; this.k += DT;
    if (this.st === 'aim') { if (this.cat) { const L = w.bounds?.l ?? 0; this.tx += Math.max(-3.2, Math.min(3.2, p.cx - this.tx)); this.tx = Math.max(L + 20, Math.min(L + 360, this.tx)); } this.x = this.tx - this.w / 2; if (this.k > (this.cat ? 0.65 : 0.7) * this.fast) { this.st = 'lock'; this.k = 0; } }
    else if (this.st === 'lock') { if (this.k > (this.cat ? 0.42 : 0.5)) { this.st = 'fall'; this.k = 0; } }
    else if (this.st === 'fall') {
      this.y += (this.cat ? 720 : 560) * DT;
      if (this.feet >= this.floor) { this.y = this.floor - this.h; this.k = 0; this.st = 'rest'; w.shake(this.cat ? 3 : 5, 0.3); w.sfx('bosshit', 0.7); w.dust(this.cx, this.floor, 10); if (!this.cat) for (const d of [-1, 1]) w.add(new Wave(this.cx + d * 22, this.floor, d, 'dust', 112)); }
    } else if (this.st === 'rest') { if (this.cat ? this.k > 0.5 : this.k > 3.1) { this.k = 0; if (this.cat) { this.st = 'swipe'; this.face = p.cx < this.cx ? -1 : 1; w.sfx('snap'); } else this.st = 'rise'; } }
    else if (this.st === 'swipe') { this.x += this.face * 250 * DT; if (this.k > 0.36) { this.st = 'rise'; this.k = 0; } }
    else { if (p.ride === this) p.ride = null; this.y -= 260 * DT; if (this.feet < this.top) this.dead = true; }
  }
  touch(w: World) { if (this.st === 'fall' || this.st === 'swipe') w.player.hurt(w, this.cx); }
  draw(w: World, c: C, x: number, y: number) {
    const X = Math.round(this.tx - w.cam.x), F = Math.round(this.floor - w.cam.y);
    if (this.st === 'aim' || this.st === 'lock' || this.st === 'fall') { const g = this.st === 'aim' ? 8 + Math.min(10, this.k * 16) : 19; const on = this.st === 'lock' && w.frame % 8 < 4; c.globalAlpha = 0.65; rect(c, on ? '#e23b4e' : DARK, X - g, F - 3, g * 2, 3); rect(c, on ? '#e23b4e' : DARK, X - g + 4, F - 5, g * 2 - 8, 2); c.globalAlpha = 1; if (this.st === 'lock') drawText(c, '!', X, F - 18, { align: 'center', color: '#ffe45c', bold: true }); }
    if (this.st === 'aim') return;
    const yy = this.st === 'lock' ? y + 20 + (w.frame % 4 < 2 ? 1 : 0) : y;
    const nm = this.cat ? 'cat_paw' : 'dog_paw'; const foot = yy + this.h + (this.cat ? 0 : 3);
    // the leg continues up out of the screen
    const col = this.cat ? ['#efe3c8', '#d9c9a4'] : ['#c98a4a', '#a86c34']; const top = foot - 48; if (top > 0) { rect(c, DARK, x + 4, 0, 26, top + 1); rect(c, col[0], x + 5, 0, 24, top + 1); rect(c, col[1], x + 23, 0, 6, top + 1); }
    drawObj(c, nm, 0, x + 17, foot, { flip: this.st === 'swipe' && this.face < 0 });
    if (this.st === 'rest' && !this.cat && this.k > 0.5) drawText(c, '\x02', x + 17, yy - 14 + (w.frame % 30 < 15 ? 0 : 2), { align: 'center', color: '#ffe45c' });
  }
}
export class Adam extends Boss {
  sprite = 'adam'; w = CHARS.adam.hitbox.w; h = CHARS.adam.hitbox.h; name = STORY.names.adam; hp = 4; max = 4; color = '#5f6fe0'; side = 1; tx = 0;
  constructor(public ax: number, public floor: number) { super(); this.place(ax + 288, floor - 80); this.face = -1; }
  get open() { return this.st !== 'hop' && this.st !== 'out'; }
  update(w: World) {
    this.base(w); if (this.st !== 'hop' && this.st !== 'out') { physics(w, this); this.face = this.toward(w); }
    const fast = this.hp <= 2 ? 0.8 : 1;
    if (this.st === 'idle') { if (this.k > 0.9) { const s = this.n++ % (this.hp <= 2 ? 4 : 3); if (this.hp <= 2 && s === 1) { this.go('storm'); this.warn(w, 'w_lightning'); w.add(new Strike(w.player.cx, this.floor)); w.add(new Strike(this.ax + 192, this.floor)); } else if (s === (this.hp <= 2 ? 3 : 2)) { this.go('dog'); this.warn(w, 'w_dog'); w.add(new Paw(false, this.cx - this.side * 54, this.floor, this.floor - 190, fast)); } else { this.go('cat'); this.warn(w, 'w_cat'); w.add(new Paw(true, w.player.cx, this.floor, this.floor - 190, fast)); } } }
    else if (this.st === 'cat' || this.st === 'storm') { if (this.k > (this.st === 'cat' ? 2.1 : 1.3)) this.go('idle'); }
    else if (this.st === 'dog') { if (this.k > 5) this.go('idle'); }
    else if (this.st === 'hop') { const q = Math.min(1, this.k / 0.9); const from = this.ax + (this.side > 0 ? 96 : 288), to = this.ax + (this.side > 0 ? 288 : 96); this.x = from + (to - from) * q - this.w / 2; this.y = this.floor - 80 - this.h - Math.sin(q * Math.PI) * 40; if (q >= 1) this.go('idle'); }
    else if (this.st === 'out') { this.vy += G * DT; this.y += this.vy * DT; this.x += 60 * DT; if (this.k > 1.4) { this.dead = true; w.boss = null; w.bounds = { l: this.ax, r: w.W * TILE }; w.camLock = null; } }
  }
  shot(w: World) { if (++this.chip >= 8) this.damage(w); else this.flash = 0.06; return true; }
  protected onHit(w: World) {
    for (const e of w.ents) if (e instanceof Paw && e.st !== 'rise') { e.st = 'rise'; e.k = 0; }
    if (this.hp <= 0) { this.go('out'); this.enemy = false; this.vy = -260; w.boss = null; w.sfx('bossdown'); w.emit({ t: 'bossdown' }); w.emit({ t: 'voice', id: 'full' }); w.popup(STORY.adamLose, this.ax + 190, this.y - 20); return; }
    this.side *= -1; this.go('hop'); this.n = 0;
  }
  draw(_w: World, c: C, x: number, y: number) {
    const cx = x + this.w / 2, f = y + this.h; const an = ({ cat: 'cheer', dog: 'cheer', storm: 'attack', hop: 'hurt', out: 'hurt' } as Record<string, string>)[this.st] ?? 'idle';
    const an2 = (this.st === 'cat' && this.k > 1.2) || (this.st === 'dog' && this.k > 1.6) ? 'idle' : an;
    drawChar(c, 'adam', an2, this.t, cx, f, { flip: this.face < 0, variant: this.flash > 0 && Math.floor(this.flash * 20) % 2 ? 'white' : 'n' }, 5);
    if (this.st === 'dog' && this.k > 1.8) this.hint(c, cx, f - 48);
  }
}

// ---------------------------------------------------------------- Zein, Violet's cage, and friends
export class Cage extends Ent {
  z = -1; always = true; line = ''; talk = 0; next = 5; n = 0; dropT = 0; empty = false; ox = 0; oy = 0;
  constructor(x: number, y: number) { super(); this.w = 46; this.h = 56; this.place(x, y); }
  say(s: string, t = 2.6) { this.line = s; this.talk = t; this.next = 7; }
  update(w: World) { this.talk = Math.max(0, this.talk - DT); if (!w.boss) return; this.next -= DT; if (this.next <= 0) this.say(STORY.violetHeckles[this.n++ % STORY.violetHeckles.length]); }
  draw(_w: World, c: C, x: number, y: number) {
    const sw = Math.round(Math.sin(this.t * 1.5) * 1.5); for (let i = 0; i < y; i += 4) rect(c, i % 8 ? '#8a80a0' : '#c5bcd8', x + 22 + sw, i, 2, 3);
    if (!this.empty) { c.save(); c.beginPath(); c.rect(Math.round(x + 2 + sw), Math.round(y), 42, 56); c.clip(); drawChar(c, 'violet', this.talk > 0 ? 'help' : 'idle', this.t, x + 23 + sw, y + 51, { flip: true }, 4); c.restore(); }
    drawObj(c, 'cage', 0, x + 23 + sw, y + 56);
    if (this.talk > 0) drawBubble(c, this.line, x + 16, y + 74, 130);
  }
}
class CappBomb extends Ent {
  z = 6; always = true; constructor(x: number, y: number, public target: Zein) { super(); this.w = 14; this.h = 18; this.x = x; this.y = y; this.ox = x; this.oy = y; } ox: number; oy: number;
  update(w: World) { const q = Math.min(1, this.t / 0.75); const tx = this.target.cx - 7, ty = this.target.y - 10; this.x = this.ox + (tx - this.ox) * q; this.y = this.oy + (ty - this.oy) * q - Math.sin(q * Math.PI) * 26; if (q >= 1) { this.dead = true; w.sfx('splash'); w.sfx('zap'); w.burst(tx, ty, ['#e0b07a', '#ffffff', '#8a5a34'], 26, 150); this.target.stun('AAH! COLD! COLD! WHY IS IT SO SWEET?'); } }
  draw(_w: World, c: C, x: number, y: number) { drawObj(c, 'iced_capp', 0, x + 7, y + 19, { flip: Math.floor(this.t * 12) % 2 === 1 }); }
}
class YoussefCharge extends Ent {
  z = 4; always = true; st = 'run'; k = 0; constructor(x: number, y: number, public target: Zein) { super(); this.w = 14; this.h = 32; this.place(x, y); this.face = target.cx > x ? 1 : -1; }
  update(w: World) {
    this.k += DT;
    if (this.st === 'run') { this.face = this.target.cx > this.cx ? 1 : -1; this.x += this.face * 260 * DT; if (Math.abs(this.target.cx - this.cx) < 28) { this.st = 'punch'; this.k = 0; w.sfx('bosshit'); w.shake(4, 0.3); w.pause(5); w.burst(this.cx + this.face * 18, this.y + 10, ['#ffd84a', '#fff'], 18, 180); this.target.stun('OW! Who let broccoli in here?!'); } }
    else if (this.st === 'punch') { if (this.k > 0.8) { this.st = 'exit'; this.face *= -1; } } else { this.x += this.face * 170 * DT; if (this.k > 4) this.dead = true; }
  }
  draw(_w: World, c: C, x: number, y: number) { drawChar(c, 'youssef', this.st === 'punch' ? 'attack' : 'run', this.t, x + 7, y + 32, { flip: this.face < 0 }, 14); if (this.st === 'run') drawBubble(c, STORY.youssefPunch, x + 7, y - 14, 120); }
}
class RoochSwing extends Ent {
  z = 6; always = true; dropped = false; constructor(public ax: number, public floor: number) { super(); this.w = 18; this.h = 34; this.y = floor - 140; this.x = ax - 60; }
  update(w: World) { const q = this.t / 2.2; this.x = this.ax - 60 + q * 510; this.y = this.floor - 150 + Math.sin(Math.min(1, q) * Math.PI) * 60; if (!this.dropped && q > 0.42) { this.dropped = true; const h = new HoseItem('gold', this.cx, this.feet, -1); w.add(h); w.sfx('item'); } if (q > 1) this.dead = true; }
  draw(_w: World, c: C, x: number, y: number) { pxLine(c, DARK, x + 12, y - 4, x + 60 - this.t * 50, -10, 3); pxLine(c, '#d9b072', x + 13, y - 4, x + 61 - this.t * 50, -10, 1); drawChar(c, 'rooch', 'cheer', 0, x + 9, y + 34, {}, 1); drawBubble(c, 'DELIVERY!', x + 9, y - 14); }
}
export class Zein extends Boss {
  sprite = 'zein'; w = CHARS.zein.hitbox.w; h = CHARS.zein.hitbox.h; name = STORY.names.zein; hp = 9; max = 9; color = '#ff5d6c'; phase: number; left = 0; cable = 0;
  constructor(x: number, y: number, public ax: number, phase: number) { super(); this.phase = phase; this.hp = 9 - phase * 3; this.place(x, y); this.face = -1; this.n = 0; }
  init2 = false;
  private setup(w: World) {
    this.init2 = true;
    if (this.phase === 2) {
      // swap the fixed ledges for laggy ones
      const x0 = Math.floor(this.ax / TILE), fy = Math.floor(this.feet / TILE);
      for (let y = fy - 5; y < fy; y++) for (let x = x0; x < x0 + 24; x++) if (w.tile(x, y) === 3) w.tiles[y * w.W + x] = 0;
      w.add(new LagPlat((x0 + 3) * TILE + 8, (fy - 2) * TILE, 4, [[0, 0], [5, 0]])); w.add(new LagPlat((x0 + 17) * TILE + 8, (fy - 2) * TILE, 4, [[0, 0], [-4, 0]], 0.5));
      w.add(new RoochSwing(this.ax, this.feet));
    }
  }
  stun(s: string) { if (this.hp <= 0) return; this.go('open'); this.vx = 0; this.bubble(s); }
  private cage(w: World) { return w.ents.find(e => e instanceof Cage) as Cage | undefined; }
  update(w: World) {
    this.base(w); if (!this.init2) this.setup(w);
    const L = this.ax + 4, R = this.ax + VIEW_W - 4, p = w.player;
    if (this.st === 'sulk') { physics(w, this); w.boss = null; if (this.k > 1 && this.talkT <= 0 && this.k < 1.1) this.bubble(STORY.zeinSulk, 5); if (this.k > 4.6 && this.k - DT <= 4.6) w.emit({ t: 'final' }); return; }
    if (this.st !== 'leap') physics(w, this);
    if (this.x < L) this.x = L; if (this.x + this.w > R) this.x = R - this.w;
    const S: string[][] = [['throw', 'charge', 'cash', 'charge'], ['mic', 'slam', 'mic', 'violet'], ['throw', 'mic', 'fastcharge', 'youssef']];
    switch (this.st) {
      case 'idle': this.vx = 0; this.face = this.toward(w); if (this.k > (this.phase === 2 ? 0.55 : 0.8)) this.start(w, S[this.phase][this.n++ % 4]); break;
      case 'throwwarn': if (this.k > 0.6) { this.go('throwing'); this.left = this.phase === 2 ? 2 : 3; this.k = 0.3; } break;
      case 'throwing': if (this.k > 0.42) { this.k = 0; this.face = this.toward(w); const d = Math.abs(p.cx - this.cx); w.add(new Lob('controller', this.cx + this.face * 26, this.y + 14, this.face * Math.max(60, Math.min(220, d / 0.95)), -130)); w.sfx('shot', 0.6); if (--this.left <= 0) this.go('idle'); } break;
      case 'cashwarn': if (this.k > 0.6) { for (let i = 0; i < 4; i++) w.add(new Lob('cash', this.cx + this.face * 20, this.y + 6, this.face * (60 + i * 55), -190 - (i % 2) * 40, 300)); w.sfx('swap'); this.go('idle'); } break;
      case 'chargewarn': if (this.k < 0.4) this.face = this.toward(w); if (this.k > 0.75) { this.go('charge'); } break;
      case 'charge': this.vx = this.face * (this.phase === 2 ? 215 : 200); if (w.frame % 4 === 0) w.dust(this.cx, this.feet, 2); if (w.frame % 10 === 0) w.shake(1, 0.1);
        if (this.x <= L + 0.5 && this.face < 0 || this.x + this.w >= R - 0.5 && this.face > 0) { w.shake(5, 0.4); w.sfx('bosshit'); this.vx = 0; if (this.phase === 2) this.go('idle'); else this.stun('The wall lagged into me!'); } break;
      case 'micwarn': this.face = this.toward(w); if (this.k > 0.65) { w.add(new Wave(this.cx + this.face * 24, this.feet, this.face, 'mic', 145)); w.sfx('zap'); if (--this.left > 0) { this.go('micwarn'); this.k = -0.15; this.warn(w, 'w_mic'); } else this.go('idle'); } break;
      case 'slamwarn': if (this.k > 0.65) { this.go('leap'); this.vx = Math.max(-140, Math.min(140, (p.cx - this.cx) / 0.8)); this.vy = -330; w.sfx('jump'); } break;
      case 'leap': { this.vy += G * DT; w.moveX(this, this.vx * DT); const r = w.moveY(this, this.vy * DT, true); if (r === 'floor') { this.vy = 0; w.shake(6, 0.45); w.sfx('bosshit'); w.dust(this.cx, this.feet, 14); for (let i = 0; i < 4; i++) { const dx = i === 0 ? p.cx : this.ax + 30 + w.rand() * 324; w.add(new Mark(dx, this.feet)); } this.go('recover'); this.vx = 0; } break; }
      case 'recover': if (this.k > 1.3) this.go('idle'); break;
      case 'wait': if (this.k > 3) this.go('idle'); break;
      case 'open': this.vx = 0; if (this.k > 2.7) this.go('idle'); break;
      case 'hit': if (this.k > 0.7) this.go('idle'); else this.vx = (this.ax + 192 > this.cx ? 1 : -1) * 60; break;
      case 'next': this.vx = 0; if (this.k > 0.8) { this.phase++; this.n = 0; this.init2 = false; w.checkpoint = 10 + this.phase; w.emit({ t: 'checkpoint', i: 10 + this.phase }); w.sfx('checkpoint'); w.opts.seenSpeech = false; w.say(this.phase === 1 ? STORY.zeinPhase2 : STORY.zeinPhase3); if (w.player.hearts < w.player.maxHearts) w.player.hearts++; this.go('idle'); } break;
    }
  }
  private start(w: World, a: string) {
    if (a === 'throw') { this.go('throwwarn'); this.warn(w, 'w_throw'); }
    else if (a === 'cash') { this.go('cashwarn'); this.warn(w, 'w_throw'); }
    else if (a === 'charge' || a === 'fastcharge') { this.go('chargewarn'); this.warn(w, 'w_charge'); }
    else if (a === 'mic') { this.left = this.phase === 2 ? 1 : 2; this.go('micwarn'); this.warn(w, 'w_mic'); }
    else if (a === 'slam') { this.go('slamwarn'); this.warn(w, 'w_slam'); }
    else if (a === 'violet') { this.go('wait'); const c = this.cage(w); c?.say(STORY.violetDrop, 2.4); if (c) w.add(new CappBomb(c.x + 10, c.y + 20, this)); this.bubble('Everyone go on mute!', 0.7); }
    else if (a === 'youssef') { this.go('wait'); this.talkT = 0; const c = this.cage(w); if (c) { c.talk = 0; c.next = 6; } w.add(new YoussefCharge(this.cx > this.ax + 192 ? this.ax - 20 : this.ax + VIEW_W + 20, this.feet, this)); w.sfx('switch'); }
  }
  protected onHit(w: World) {
    this.bubble(STORY.zeinHits[(9 - this.hp) % STORY.zeinHits.length], 1.4);
    if (this.hp <= 0) { this.go('sulk'); this.talkT = 0; this.enemy = false; this.hurts = false; w.sfx('bossdown'); w.emit({ t: 'music', id: 'none' }); w.emit({ t: 'bossdown' }); w.emit({ t: 'voice', id: 'full' }); w.player.gold = 0; w.ents.forEach(e => { if (e instanceof Lob || e instanceof Wave || e instanceof Mark) e.dead = true; }); return; }
    this.go(this.hp === 6 || this.hp === 3 ? 'next' : 'hit');
    w.ents.forEach(e => { if (e instanceof Lob || e instanceof Wave) e.dead = true; });
  }
  draw(w: World, c: C, x: number, y: number) {
    const cx = x + this.w / 2, f = y + this.h; const s = this.st;
    const an = ({ throwwarn: 'cheer', cashwarn: 'cheer', throwing: 'attack', chargewarn: 'run', charge: 'run', micwarn: 'attack', slamwarn: 'cheer', leap: 'jump', open: 'hurt', hit: 'hurt', next: 'hurt', sulk: 'hurt' } as Record<string, string>)[s] ?? 'idle';
    const shake = s === 'chargewarn' || s === 'micwarn' ? (w.frame % 4 < 2 ? 1 : -1) : 0;
    drawChar(c, 'zein', an, s === 'sulk' ? 0 : this.t, cx + shake, f, { flip: this.face < 0, variant: this.flash > 0 && Math.floor(this.flash * 20) % 2 ? 'white' : 'n', sy: s === 'sulk' ? 0.78 : s === 'open' ? 0.93 : 1 }, s === 'chargewarn' ? 18 : s === 'charge' ? 14 : 5);
    if (s === 'micwarn' && this.k > 0) { const mx = cx + this.face * 26; rect(c, DARK, mx - 3, f - 52, 7, 12); rect(c, '#c5cad8', mx - 2, f - 51, 5, 6); rect(c, '#5a5470', mx - 1, f - 45, 3, 4); const r = Math.round(this.k * 14); for (let i = 0; i < 6; i++) { const a = i * 1.05 + this.t * 4; rect(c, '#5ec8ff', mx + Math.cos(a) * (14 - r), f - 48 + Math.sin(a) * (14 - r), 2, 2); } }
    if (s.endsWith('warn')) drawText(c, '!', cx, f - 84, { align: 'center', color: '#ffe45c', bold: true, scale: 1 });
    if (s === 'open') { this.stars(c, cx, f - 68); this.hint(c, cx, f - 72); }
    if (s === 'sulk') { const X = Math.round(cx + 30), Y = Math.round(f - 9); rect(c, DARK, X - 6, Y, 13, 9); rect(c, '#fff', X - 5, Y + 1, 3, 6); rect(c, '#fff', X + 3, Y + 1, 3, 6); rect(c, '#fff', X - 3, Y + 1, 7, 2); for (let i = 0; i < 18; i++) rect(c, DARK, X + 8 + i, Y + 7 - (Math.floor(i / 3) % 2), 1, 1); }
    if (this.talkT > 0) drawBubble(c, this.line, cx, f - 74, 130);
  }
}
/** Shadow on the floor that turns into falling debris. */
class Mark extends Ent {
  always = true; z = 4; constructor(x: number, public floor: number) { super(); this.w = 14; this.h = 2; this.place(x, floor); }
  update(w: World) { if (this.t > 0.75) { this.dead = true; w.add(new Lob('debris', this.cx, w.cam.y + 20, 0, 60, 600)); } }
  draw(w: World, c: C, x: number, y: number) { const s = Math.round(this.t * 9); rect(c, w.frame % 8 < 4 ? '#e23b4e' : DARK, x + 7 - s, y - 1, s * 2, 3); }
}

// ---------------------------------------------------------------- Jackson Park
export class GateArch extends Ent {
  z = -3; constructor(x: number, y: number) { super(); this.w = 112; this.h = 80; this.place(x, y); }
  draw(_w: World, c: C, x: number, y: number) { drawObj(c, 'jackson_gate', 0, x + 56, y + 80); }
}
export class Fountain extends Ent {
  z = -3; constructor(x: number, y: number) { super(); this.w = 64; this.h = 48; this.place(x, y); }
  draw(_w: World, c: C, x: number, y: number) {
    rect(c, DARK, x, y + 34, 64, 14); rect(c, '#6a6478', x + 1, y + 35, 62, 12); rect(c, '#8f889c', x + 1, y + 35, 62, 3); rect(c, '#2b4a6e', x + 4, y + 35, 56, 2);
    rect(c, DARK, x + 27, y + 14, 10, 22); rect(c, '#8f889c', x + 28, y + 14, 8, 21); rect(c, DARK, x + 16, y + 11, 32, 5); rect(c, '#8f889c', x + 17, y + 12, 30, 3);
    for (let i = 0; i < 26; i++) { const q = ((this.t * 1.3 + i / 26) % 1); const d = i % 2 ? 1 : -1; rect(c, i % 3 ? '#7fb8e8' : '#d8f0ff', x + 32 + d * q * 22, y + 10 - Math.sin(q * 3.1) * 14 + q * 26, 1, 2); }
  }
}
/** Survive the wave. Golden hoses keep refilling on both sides. */
export class LastStand extends Ent {
  always = true; left = 32; next = 1.2; brute = 4; side = 1; ended = 0; static TIME = 32;
  constructor(public ax: number, public floor: number) { super(); this.w = 14; this.h = 32; this.place(ax + 322, floor); this.z = -2; }
  update(w: World) {
    if (this.ended) { this.ended += DT; if (this.ended > 1.4) { this.dead = true; w.boss = null; w.camLock = null; w.bounds = { l: this.ax, r: w.W * TILE }; w.emit({ t: 'reunion' }); } return; }
    this.left -= DT; w.boss = { name: 'LAST STAND: HOLD THE GATE', hp: this.left, max: LastStand.TIME, color: '#a98cf0' };
    const live = w.ents.filter(e => e instanceof Crawler || e instanceof Brute) as (Crawler | Brute)[]; const near = live.filter(e => e.x > this.ax - 60 && e.x < this.ax + VIEW_W + 60);
    this.next -= DT; this.brute -= DT;
    if (this.next <= 0 && near.length < 7) { this.next = this.left < 12 ? 0.9 : 1.4; this.side *= -1; const c = new Crawler(this.side > 0 ? this.ax + VIEW_W + 24 : this.ax - 24, this.floor); c.wave = true; c.always = true; c.awake = true; c.face = -this.side; w.add(c); w.sfx('shade', 0.7); }
    if (this.brute <= 0) { this.brute = 6.5; const s = -this.side; const b = new Brute(s > 0 ? this.ax + VIEW_W + 24 : this.ax - 24, this.floor); b.wave = true; b.always = true; b.awake = true; b.face = -s; w.add(b); }
    if (this.left <= 0) {
      this.ended = 0.01; w.boss = null; w.shake(5, 0.5); w.sfx('bossdown'); w.emit({ t: 'voice', id: 'full' });
      for (const e of w.ents) if (e instanceof Crawler || e instanceof Brute) { e.dead = true; w.burst(e.cx, e.cy, ['#7a4fd0', '#ffd84a', '#2a2438'], 14, 160); } w.player.inv = 1;
    }
  }
  draw(w: World, c: C) {
    const X = Math.round(this.ax + 322 - w.cam.x), F = Math.round(this.floor - w.cam.y);
    drawChar(c, 'youssef', this.ended ? 'cheer' : 'hurt', this.t, X, F, { flip: true }, 4);
    if (!this.ended) for (let i = 0; i < 5; i++) { const a = Math.sin(this.t * 3 + i) * 3; pxLine(c, '#4a3478', X - 22 + i * 11, F, X - 18 + i * 9 + a, F - 34, 3); pxLine(c, '#17121f', X - 21 + i * 11, F, X - 17 + i * 9 + a, F - 34, 1); }
    if (this.t < 4) drawBubble(c, STORY.jackson.standYell, X, F - 50);
  }
}
void pxDisc; void overlap; void GoldSpot;
