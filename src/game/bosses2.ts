// Eric, Arsh, Dark Lord Zein and the closing shift.
import { BIT } from '../engine/input';
import { DT, RULES, TILE, VIEW_W } from '../config/tuning';
import { CHARS, drawChar, drawObj, frame } from '../engine/sprites';
import { drawText } from '../engine/font';
import { STORY } from '../config/story';
import { Ent, overlap } from './types';
import type { World } from './world';
import { Boss, Cage, CappBomb, Lob, RoochSwing, Wave, YoussefCharge, joinSide } from './bosses';
import { HoseItem, Marko, drawBubble, physics, rect } from './ents';
import { Goblin, Raccoon, RopeWall } from './gimmicks';

type C = CanvasRenderingContext2D;
const DARK = '#17121f';
const blink = (t: number) => t > 0 && Math.floor(t * 20) % 2 === 1 ? 'white' as const : 'n' as const;
const bang = (c: C, x: number, y: number) => drawText(c, '!', x, y, { align: 'center', color: '#ffe45c', bold: true });

// ---------------------------------------------------------------- Stretch Goals: one question first
export class MomScene extends Ent {
  constructor(x: number, y: number) { super(); this.w = 16; this.h = 16; this.place(x, y); this.always = true; }
  update(w: World) {
    const p = w.player; if (w.opts.skipDialog) { this.dead = true; return; } const m = w.ents.find(e => e instanceof Marko && e.tough) as Marko | undefined; if (!m || m.st === 'boing') { this.dead = true; return; }
    if (p.cx > this.x && p.cx < m.x && p.onGround && p.state === 'play') { this.dead = true; m.st = 'walk'; m.k = 0; m.arm = 0; m.cd = 0.5; m.face = -1; m.awake = true; p.face = 1; p.vx = 0; p.anim = 'idle'; const q = w.opts.seenCut ? 0.55 : 1; w.cut = { lines: [{ at: m, text: STORY.momLine, dur: 1.5 * q }, { at: null, text: '...', dur: 0.8 * q }], i: 0, t: 0 }; }
  }
}

// ---------------------------------------------------------------- Eric
class Crutch extends Ent {
  z = 5; always = true; sx: number; constructor(x: number, y: number, public from: Ent, dir: number) { super(); this.w = 28; this.h = 9; this.x = x - 14; this.y = y; this.sx = x; this.face = dir; this.vx = dir * 270; }
  update(w: World) { this.vx -= this.face * 235 * DT; this.x += this.vx * DT; if (this.vx * this.face < 0 && (this.cx - this.from.cx) * this.face < 16 || this.t > 4) { this.dead = true; w.sfx('snap', 0.6); } if (w.frame % 12 === 0) w.sfx('shot', 0.25); }
  touch(w: World) { w.player.hurt(w, this.cx); }
  draw(_w: World, c: C, x: number, y: number) { drawObj(c, 'crutch', 0, x + 14, y + 9 + Math.sin(this.t * 22) * 1.5, { flip: Math.floor(this.t * 10) % 2 === 1 }); }
}
export class Eric extends Boss {
  sprite = 'eric'; w = CHARS.eric.hitbox.w; h = CHARS.eric.hitbox.h; name = STORY.names.eric; hp = 4; max = 4; color = '#f4ecd8'; said = 0;
  constructor(x: number, y: number, ax: number) { super(); this.ax = ax; this.place(x, y); this.face = -1; }
  get box(): { x: number; y: number; w: number; h: number } { return this.st === 'charge' ? { x: this.face > 0 ? this.x : this.x - 14, y: this.y, w: this.w + 14, h: this.h } : this; }
  private shout(t = 1.6) { this.bubble(STORY.ericLines[this.said++ % STORY.ericLines.length], t); }
  update(w: World) {
    if (this.st === 'fine') return this.fine(w);
    this.base(w); physics(w, this); const L = this.ax + 6, R = this.ax + VIEW_W - 6; if (this.x < L) this.x = L; if (this.x + this.w > R) this.x = R - this.w; const rage = this.max - this.hp;
    switch (this.st) {
      case 'idle': this.vx = 0; this.face = this.toward(w); if (this.k > 0.8) { const s = ['charge', 'throw', 'kick', 'charge'][this.n++ % 4]; if (s === 'charge') { this.go('chargewarn'); this.warn(w, 'w_charge'); this.shout(); } else if (s === 'throw') { this.go('throwwarn'); this.warn(w, 'w_crutch'); } else { this.go('kickwarn'); this.warn(w, 'w_kick'); this.shout(1.2); } } break;
      case 'chargewarn': if (this.k < 0.45) this.face = this.toward(w); if (this.k > 0.8) this.go('charge'); break;
      case 'charge': this.vx = this.face * (190 + rage * 14); if (w.frame % 4 === 0) w.dust(this.cx - this.face * 14, this.feet, 1);
        if (this.x <= L + 0.5 && this.face < 0 || this.x + this.w >= R - 0.5 && this.face > 0) { this.vx = -this.face * 45; this.vy = -120; w.shake(5, 0.35); w.sfx('bosshit'); this.go('open'); this.bubble(STORY.ericDizzy, 1.8); } break;
      case 'throwwarn': this.face = this.toward(w); if (this.k > 0.65) { w.add(new Crutch(this.cx + this.face * 30, this.feet - 22, this, this.face)); w.sfx('shot'); this.go('catch'); } break;
      case 'catch': if (this.k > 2.3) this.go('idle'); break;
      case 'kickwarn': this.face = this.toward(w); if (this.k > 0.7) { w.shake(4, 0.3); w.sfx('bosshit', 0.8); for (const d of [-1, 1]) w.add(new Wave(this.cx + d * 24, this.feet, d, 'dust', 150, 0.85)); this.go('recover'); } break;
      case 'recover': if (this.k > 0.8) this.go('idle'); break;
      case 'open': this.vx *= 0.95; if (this.k > 2.5) this.go('idle'); break;
      case 'hit': this.vx = (this.ax + 192 > this.cx ? 1 : -1) * 40; if (this.k > 0.6) this.go('idle'); break;
    }
  }
  /** The casts come off. He is completely fine. */
  private fine(w: World) {
    this.k += DT; this.talkT = Math.max(0, this.talkT - DT); physics(w, this); this.vx = 0;
    if (this.k < 1.6) this.face = Math.floor(this.k / 0.4) % 2 ? 1 : -1; else if (this.k - DT < 1.6) { this.face = 1; this.bubble(STORY.ericFine, 2); }
    if (this.k > 3.4) this.vx = 72; if (this.k > 4.2 && w.camLock !== null) w.openArena(this.ax); if (this.vx) { this.face = 1; w.moveX(this, this.vx * DT); } if (this.k > 9) this.dead = true;
  }
  protected onHit(w: World) {
    if (this.hp <= 0) { w.burst(this.cx, this.cy, ['#ffffff', '#f4ecd8', '#d8ccb0'], 60, 240); w.ents.forEach(e => { if (e instanceof Crutch) e.dead = true; }); if (this.rematch) return this.join(w, 'eric_fine'); this.win(w); this.enemy = false; this.hurts = false; this.talkT = 0; const cx = this.cx, f = this.feet; this.w = 14; this.h = 32; this.place(cx, f); this.go('fine'); return; }
    this.go('hit'); this.vy = -110; this.shout(1.3);
  }
  draw(w: World, c: C, x: number, y: number) {
    const cx = x + this.w / 2, f = y + this.h, fl = this.face < 0;
    if (this.st === 'fine') { drawChar(c, 'eric_fine', this.vx ? 'run' : this.k < 1.6 ? 'idle' : 'cheer', this.t, cx, f, { flip: fl }, this.vx ? 10 : 3); if (this.talkT > 0) drawBubble(c, this.line, cx, f - 42); return; }
    const s = this.st, an = s === 'chargewarn' ? 'roll' : s === 'charge' ? 'charge' : s === 'throwwarn' || s === 'catch' ? 'throw' : s === 'kickwarn' ? 'kick' : s === 'open' || s === 'hit' ? 'hurt' : 'idle'; const spin = s === 'open' && this.k < 1.1 ? Math.floor(this.k * 9) % 2 === 1 : fl;
    drawChar(c, 'eric', an, s === 'catch' ? 0.5 : this.t, cx + (s === 'chargewarn' ? (w.frame % 4 < 2 ? 1 : -1) : 0), f, { flip: spin, variant: blink(this.flash) }, s === 'charge' ? 16 : s === 'chargewarn' ? 12 : 4);
    if (s.endsWith('warn')) bang(c, cx, f - 60); if (this.open) { this.stars(c, cx - this.face * 6, f - 54); this.hint(c, cx, f - 58); } if (this.talkT > 0) drawBubble(c, this.line, cx, f - 56, 130);
  }
}

// ---------------------------------------------------------------- Arsh
export class Arsh extends Boss {
  sprite = 'arsh'; w = CHARS.arsh.hitbox.w; h = CHARS.arsh.hitbox.h; name = STORY.names.arsh; hp = 4; max = 4; color = '#c8323e'; openFor = 2; passes = 0; block = 0; said = 0; bx: number; hurts = false; sx = 0;
  constructor(public floor: number, ax: number, rematch: boolean) { super(); this.ax = ax; if (rematch) this.easy(); this.place(rematch ? ax + 290 : ax + 460, floor); this.bx = ax + 460; this.face = -1; this.st = rematch ? 'enter' : 'ride'; }
  /** Winded, he lies on the mat and you land on his legs, never on his head. Otherwise his raised hands catch you. */
  get box(): { x: number; y: number; w: number; h: number } { return this.open ? { x: this.cx + this.face * 9 - 17, y: this.feet - 24, w: 34, h: 24 } : { x: this.x, y: this.feet - 56, w: this.w, h: 56 }; }
  private ropes(w: World) { w.add(new RopeWall(this.ax + 10, this.floor, 1, 1)); w.add(new RopeWall(this.ax + 374, this.floor, -1, 1)); }
  private rest(w: World, t: number) { this.go('open'); this.openFor = t; this.vx = 0; void w; }
  private twang(w: World, x: number) { w.ents.forEach(e => { if (e instanceof RopeWall && Math.abs(e.cx - x) < 60) e.bend = 1; }); w.sfx('spring'); w.sfx('snap', 0.7); }
  update(w: World) {
    const p = w.player, L = this.ax + 30, R = this.ax + 354; this.block = Math.max(0, this.block - DT);
    if (this.st === 'count') return this.count(w);
    this.base(w);
    if (!['leap', 'aim', 'lock', 'fall', 'ride'].includes(this.st)) physics(w, this);
    switch (this.st) {
      case 'ride': { // rolls up on the bike, revs it, hops in
        if (this.k === DT || w.opts.seenSpeech && this.k < 1.2) { w.sfx('rev'); if (w.opts.seenSpeech) this.k = 1.2; }
        const q = Math.min(1, this.k / 1.2); this.bx = this.ax + 460 - q * 118; if (this.k < 1.9) this.place(this.bx - 2, this.floor - 16); else { const j = Math.min(1, (this.k - 1.9) / 0.5); this.place(this.bx - 2 - j * 66, this.floor - 16 * (1 - j) - Math.sin(j * Math.PI) * 34); if (j >= 1) { this.go('enter'); w.say(STORY.arshIntro); } } if (this.k > 1.3 && this.k - DT <= 1.3) w.sfx('rev'); break; }
      case 'enter': this.vx = 0; if (this.k > 0.5) { this.ropes(w); w.sfx('bell'); this.hurts = true; this.go('idle'); } break;
      case 'idle': this.vx = 0; this.face = this.toward(w); if (this.k > 0.75) { const s = ['grapple', 'rope', 'elbow'][this.n++ % 3]; if (s === 'grapple') this.go('walk'); else if (s === 'rope') { this.go('ropewarn'); this.warn(w, 'w_rope'); } else { this.go('leapwarn'); this.warn(w, 'w_elbow'); } } break;
      case 'walk': this.face = this.toward(w); this.vx = this.face * 54; if (Math.abs(p.cx - this.cx) < 58 || this.k > 2.6) { this.vx = 0; this.go('grabwarn'); this.warn(w, 'w_grapple'); } break;
      case 'grabwarn': this.vx = 0; if (this.k > 0.6) { this.go('grab'); w.sfx('shot'); } break;
      case 'grab': this.vx = this.face * 210; if (overlap(p, { x: this.face > 0 ? this.cx : this.cx - 34, y: this.feet - 40, w: 34, h: 40 }) && p.state === 'play' && p.inv <= 0 && p.gold <= 0) { this.vx = 0; p.state = 'held'; p.vx = p.vy = 0; p.rope = null; p.ride = null; w.grab = { m: 0, t: RULES.grabTime }; w.sfx('creak'); this.go('hold'); } else if (this.k > 0.28) this.rest(w, 1.15); break;
      case 'hold': {
        const g = w.grab!; g.t -= DT; if (w.taps & BIT.jump) { g.m += RULES.grabTap; w.sfx('tick'); } if (w.opts.holdGrab && w.prevBits & BIT.jump) g.m += RULES.grabHold * DT; g.m = Math.max(0, g.m - RULES.grabDecay * DT);
        p.x = this.cx + this.face * 21 - p.w / 2; p.y = this.floor - p.h - 5; p.anim = 'hurt'; p.face = -this.face;
        if (g.m >= 1) { w.grab = null; p.state = 'play'; p.inv = 1.2; p.vx = this.face * 90; p.vy = -240; p.onGround = false; w.popup(STORY.arshFree, this.cx, this.y - 20, '#ffd84a'); w.sfx('cheer'); this.damage(w); if (this.hp > 0) { this.go('thrown'); this.vx = -this.face * 260; this.vy = -150; } }
        else if (g.t <= 0) { w.grab = null; p.state = 'play'; p.inv = 0; const d = this.face; p.hurt(w, this.cx); if (p.state === 'play' as string) { p.vx = -d * 250; p.vy = -270; p.hurtT = 0.45; } this.go('idle'); } break; }
      case 'thrown': this.vx = -this.face * 260; if (this.cx < L && this.vx < 0 || this.cx > R && this.vx > 0 || this.k > 1.6) { this.twang(w, this.cx); this.rest(w, 2.2); } break;
      case 'ropewarn': this.vx = 0; if (this.k > 0.55) { this.face = this.cx > this.ax + 192 ? 1 : -1; this.passes = this.hp <= 2 ? 2 : 1; this.go('torope'); } break;
      case 'torope': this.vx = this.face * 170; if (this.face > 0 ? this.cx > R : this.cx < L) { this.twang(w, this.cx); this.face *= -1; this.go('rush'); w.sfx('w_charge', 0.6); } break;
      case 'rush': this.vx = this.face * 235; if (w.frame % 5 === 0) w.dust(this.cx, this.feet, 1); if (this.face > 0 ? this.cx > R : this.cx < L) { this.twang(w, this.cx); this.face *= -1; if (--this.passes <= 0) this.go('winded'); } break;
      case 'winded': this.vx = this.face * Math.max(0, 90 - this.k * 160); if (this.k > 0.8) this.go('idle'); break;
      case 'leapwarn': this.vx = 0; if (this.k > 0.55) { this.go('leap'); this.vy = -640; w.sfx('jump'); } break;
      case 'leap': this.y += this.vy * DT; if (this.feet < this.floor - 250) { this.go('aim'); this.sx = this.cx; } break;
      case 'aim': this.sx += Math.max(-2.5, Math.min(2.5, p.cx - this.sx)); this.sx = Math.max(L + 6, Math.min(R - 6, this.sx)); if (this.k > 0.85) this.go('lock'); break;
      case 'lock': if (this.k > 0.5) { this.place(this.sx, this.floor - 210); this.face = this.toward(w); this.go('fall'); } break;
      case 'fall': this.y += 620 * DT; if (this.feet >= this.floor) { this.y = this.floor - this.h; this.vy = 0; if (Math.abs(p.cx - this.cx) < 26 && p.feet > this.floor - 30) p.hurt(w, this.cx); w.shake(6, 0.4); w.sfx('bosshit'); w.dust(this.cx, this.floor, 14); this.rest(w, 2.1); } break;
      case 'open': this.vx = 0; if (this.k > this.openFor) this.go('idle'); break;
      case 'hit': this.vx = 0; if (this.k > 0.55) this.go('idle'); break;
    }
    if (!['ride', 'enter'].includes(this.st)) { if (this.cx < L - 8) this.x = L - 8 - this.w / 2; if (this.cx > R + 8) this.x = R + 8 - this.w / 2; }
  }
  /** Only his charge and his elbow hurt. Bumping into him just starts the match. */
  bump(_w: World) { return this.st !== 'rush' && this.st !== 'fall'; }
  stomp(w: World) { if (this.open) this.damage(w); else { this.block = 0.4; w.popup(STORY.arshBlock, this.cx, this.feet - 66); } return 'hit' as const; }
  protected onHit(w: World) {
    if (this.hp > 0) { this.go('hit'); this.bubble(STORY.arshLines[this.said++ % STORY.arshLines.length], 1.3); return; }
    w.ents.forEach(e => { if (e instanceof RopeWall && e.x > this.ax && e.x < this.ax + VIEW_W) e.dead = true; }); if (this.rematch) return this.join(w); this.enemy = false; this.hurts = false; this.vx = 0; this.go('count'); w.boss = null; w.sfx('bell');
  }
  /** One, two, three. Then a handshake and a Chrome Hose. */
  private count(w: World) {
    this.k += DT; this.talkT = Math.max(0, this.talkT - DT); physics(w, this); const at = (t: number) => this.k >= t && this.k - DT < t; for (const t of [0.6, 1.2, 1.8]) if (at(t)) { w.sfx('block'); w.sfx('tick'); w.shake(2, 0.15); }
    if (at(2.3)) { this.win(w); w.sfx('bell'); w.sfx('cheer'); } if (at(3)) { this.face = this.toward(w); this.bubble(STORY.arshEnd, 2.4); } if (at(3.4)) w.add(new HoseItem('heart', this.cx + this.face * 34, this.floor - 50, -1)); if (at(3.8)) w.openArena(this.ax);
  }
  draw(w: World, c: C, x: number, y: number) {
    const cx = x + this.w / 2, f = y + this.h, s = this.st, fl = this.face < 0; const X0 = Math.round(this.ax - w.cam.x), F = Math.round(this.floor - w.cam.y);
    if (!this.rematch) drawObj(c, 'motorcycle', 0, this.bx - w.cam.x + (s === 'ride' && this.k > 1.2 ? (w.frame % 4 < 2 ? 1 : 0) : 0), F, { flip: true });
    if (s === 'aim' || s === 'lock' || s === 'fall') { const g = s === 'aim' ? 8 + Math.min(10, this.k * 14) : 19, on = s === 'lock' && w.frame % 8 < 4, sx = Math.round(this.sx - w.cam.x); c.globalAlpha = 0.7; rect(c, on ? '#e23b4e' : DARK, sx - g, F - 3, g * 2, 3); rect(c, on ? '#e23b4e' : DARK, sx - g + 4, F - 5, g * 2 - 8, 2); c.globalAlpha = 1; if (s === 'lock') bang(c, sx, F - 18); }
    if (s === 'aim' || s === 'lock') return; const down = this.open || s === 'count' && this.k < 2.4;
    const an = this.block > 0 ? 'cheer' : down ? 'elbow_drop' : s === 'ride' ? 'idle' : s === 'enter' ? 'attack' : s === 'walk' || s === 'grabwarn' || s === 'grab' || s === 'hold' ? 'grapple' : s === 'torope' || s === 'rush' || s === 'ropewarn' || s === 'winded' ? 'run' : s === 'leapwarn' ? 'cheer' : s === 'leap' ? 'jump' : s === 'fall' ? 'elbow_drop' : s === 'thrown' ? 'fall' : s === 'hit' ? 'hurt' : s === 'count' ? (this.k > 3 ? 'attack' : 'cheer') : 'idle';
    drawChar(c, 'arsh', an, this.t, cx + (s === 'grabwarn' || s === 'leapwarn' ? (w.frame % 4 < 2 ? 1 : -1) : 0), f + (down ? 9 : 0), { flip: fl, variant: blink(this.flash) }, an === 'run' ? 12 : 4);
    if (s.endsWith('warn')) bang(c, cx, f - 66); if (this.open) this.hint(c, cx + this.face * 9, f - 30); if (s === 'open' && this.k < 1) drawText(c, 'phew', cx + this.face * 30, f - 44, { align: 'center' });
    if (s === 'count' && this.k > 0.6 && this.k < 2.3) drawText(c, String(Math.min(3, Math.floor(this.k / 0.6))), X0 + 192, 70, { align: 'center', bold: true, scale: 5, color: '#ffd84a', outline: DARK }); if (s === 'count' && this.k >= 2.3 && this.k < 3.6) drawText(c, 'WINNER!', X0 + 192, 76, { align: 'center', bold: true, scale: 3, color: '#ffd84a', outline: DARK });
    if (this.talkT > 0) drawBubble(c, this.line, cx, f - 62, 130);
  }
}
export function drawGrab(c: C, w: World, label: (s: string) => string) {
  const g = w.grab; if (!g) return; rect(c, DARK, 132, 62, 120, 30); rect(c, '#c8386a', 133, 63, 118, 28); drawText(c, label(w.opts.holdGrab ? 'HOLD {jump}!' : 'TAP {jump}!'), 192, 67, { align: 'center', bold: true, color: w.frame % 20 < 10 ? '#ffffff' : '#ffe08a' });
  rect(c, DARK, 142, 80, 100, 7); rect(c, '#ffd84a', 143, 81, Math.round(98 * Math.min(1, g.m)), 5); rect(c, '#ff8fa8', 143, 89, Math.round(98 * g.t / RULES.grabTime), 1);
}

// ---------------------------------------------------------------- closing shift
/** Hold the shop for 40 seconds, then flip the sign. */
export class ShopHold extends Ent {
  always = true; z = -2; left = 40; next = 1; n = 0; ended = 0; gave = false; static TIME = 40;
  constructor(public ax: number, public floor: number) { super(); this.w = 60; this.h = 30; this.place(ax + 192, floor - 70); }
  update(w: World) {
    if (this.ended) { this.ended += DT; if (this.ended > 1.6) { if (w.camLock !== null) w.openArena(this.ax); } return; }
    this.left -= DT; w.boss = { name: STORY.holdName, hp: this.left, max: ShopHold.TIME, color: '#4fe0d0' };
    const live = w.ents.filter(e => (e instanceof Goblin || e instanceof Raccoon) && e.x > this.ax - 80 && e.x < this.ax + VIEW_W + 80); this.next -= DT;
    if (!this.gave && this.left < 21) { this.gave = true; w.add(new HoseItem('heart', this.ax + 192, this.floor - 120, -1)); w.sfx('item'); }
    if (this.next <= 0 && live.length < (this.left < 15 ? 5 : 4) && this.left > 2) {
      this.next = this.left < 15 ? 1.7 : 2.3; const s = this.n % 2 ? 1 : -1; const x = s > 0 ? this.ax + VIEW_W + 20 : this.ax - 20; const e = this.n++ % 3 === 2 ? Object.assign(new Raccoon(x, this.floor), { wave: true }) : Object.assign(new Goblin(x, this.floor - 60), { wave: true }); e.always = e.awake = true; e.face = -s; w.add(e); w.sfx('tick');
    }
    if (this.left <= 0) { this.ended = 0.01; w.boss = null; w.sfx('bossdown'); w.sfx('switch'); w.emit({ t: 'bossdown' }); w.emit({ t: 'voice', id: 'full' }); w.popup(STORY.holdDone, this.ax + 192, this.floor - 96, '#ffd84a'); w.player.inv = 1; for (const e of live) { e.dead = true; w.burst(e.cx, e.cy, ['#c9b6fa', '#ffffff'], 12, 140); } }
  }
  draw(w: World, c: C) { const X = Math.round(this.ax + 346 - w.cam.x), Y = Math.round(this.floor - 112 - w.cam.y); const cl = this.ended > 0; rect(c, DARK, X - 31, Y, 62, 17); rect(c, cl ? '#a8203a' : '#2f8a5a', X - 30, Y + 1, 60, 15); drawText(c, cl ? 'CLOSED' : 'OPEN', X, Y + 5, { align: 'center', bold: true }); rect(c, DARK, X - 20, Y - 8, 1, 8); rect(c, DARK, X + 20, Y - 8, 1, 8); }
}

// ---------------------------------------------------------------- The Group Chat: Marko again
export class MarkoDuel extends Ent {
  always = true; m: Marko; constructor(public ax: number, public floor: number) { super(); this.w = this.h = 1; this.x = ax; this.y = floor; this.m = new Marko(ax + 290, floor, false, 9); this.m.hp = 2; this.m.duel = true; this.m.always = this.m.awake = true; }
  update(w: World) {
    if (this.t <= DT * 1.5) w.add(this.m); const m = this.m; w.boss = { name: STORY.names.marko, hp: Math.max(0, m.hp), max: 2, color: '#ff8fc4' }; m.home = this.ax + 200; if (m.x < this.ax + 12) { m.x = this.ax + 12; m.face = 1; } if (m.x > this.ax + 355) { m.x = this.ax + 355; m.face = -1; }
    if (m.hp <= 0) { this.dead = true; m.dead = true; joinSide(w, 'marko', m.cx, this.ax); }
  }
}

// ---------------------------------------------------------------- Dark Lord Zein
/** The crew you won back, cheering from the balcony. */
export class Crew extends Ent {
  z = -3; always = true; next = 3; who = 0; talk = 0; constructor(public ax: number, public floor: number) { super(); this.w = 220; this.h = 60; this.x = ax; this.y = floor - 140; }
  update(w: World) { this.talk = Math.max(0, this.talk - DT); if (w.boss && (this.next -= DT) <= 0) { this.next = 9; this.who = (this.who + 1) % 5; this.talk = 1.8; } }
  draw(w: World, c: C) { const X = Math.round(this.ax - w.cam.x), Y = Math.round(this.floor - 92 - w.cam.y); ['julian', 'marko', 'adam', 'eric_fine', 'arsh'].forEach((id, i) => { drawChar(c, id, 'cheer', this.t + i * 0.27, X + 28 + i * 40, Y, { flip: i > 2 }, 4); if (this.talk > 0 && this.who === i) drawText(c, STORY.crewCheers[i], X + 32 + i * 40, Y + 11, { align: 'center', color: '#ffe08a', outline: DARK }); }); rect(c, DARK, X, Y, 212, 8); rect(c, '#c8942a', X, Y + 1, 211, 6); rect(c, '#ffd84a', X, Y + 1, 211, 1); for (let i = 6; i < 210; i += 14) { rect(c, DARK, X + i, Y - 15, 3, 15); rect(c, '#c8942a', X + i + 1, Y - 15, 1, 15); } rect(c, DARK, X, Y - 17, 212, 4); rect(c, '#ffd84a', X, Y - 16, 211, 2); }
}
class FlyBill extends Ent {
  z = 5; always = true; constructor(x: number, y: number, vx: number, vy: number, public sway = 0) { super(); this.w = 10; this.h = 8; this.x = x - 5; this.y = y - 4; this.vx = vx; this.vy = vy; }
  update(w: World) { this.x += (this.vx + Math.sin(this.t * 4) * this.sway) * DT; this.y += this.vy * DT; if (w.boxSolid(this.x + 2, this.y + 2, 6, 4) || this.t > 5 || w.bounds && (this.x < w.bounds.l - 20 || this.x > w.bounds.r + 20)) this.dead = true; }
  touch(w: World) { if (w.player.gold > 0 || w.player.hurt(w, this.cx)) this.dead = true; }
  draw(_w: World, c: C, x: number, y: number) { drawObj(c, 'flying_bill', Math.floor(this.t * 8) % 2, x + 5, y + 11, { flip: this.vx < 0 }); }
}
/** Lands, flashes for a second, then bursts. Harmless until it goes. */
class BagBomb extends Ent {
  z = 4; always = true; land = 0; boom = 0; constructor(x: number, y: number, vx: number, vy: number) { super(); this.w = 20; this.h = 22; this.x = x - 10; this.y = y - 11; this.vx = vx; this.vy = vy; }
  update(w: World) { if (this.boom) { this.boom += DT; if (this.boom > 0.3) this.dead = true; return; } const r = physics(w, this, 520); if (r.ground) { this.vx *= 0.7; if (!this.land) { this.land = 0.001; w.sfx('block'); } } if (this.land) { const o = this.land; this.land += DT; if (Math.floor(o * 6) !== Math.floor(this.land * 6)) w.sfx('tick', 0.7); if (this.land > 1) { this.boom = 0.01; w.sfx('sold'); w.shake(3, 0.2); w.burst(this.cx, this.cy, ['#7fc98a', '#d8f0d0', '#ffd84a'], 26, 190); if (Math.hypot(w.player.cx - this.cx, w.player.cy - this.cy) < 34) w.player.hurt(w, this.cx); } } }
  draw(_w: World, c: C, x: number, y: number) { if (this.boom) { const r = Math.round(this.boom * 110); for (let i = 0; i < 8; i++) drawObj(c, 'flying_bill', i % 2, x + 10 + Math.cos(i * 0.8) * r, y + 16 + Math.sin(i * 0.8) * r); return; } drawObj(c, 'money_bag', 0, x + 10, y + 24, { variant: this.land && Math.floor(this.land * (4 + this.land * 8)) % 2 ? 'white' : 'n' }); if (this.land > 0.5) drawText(c, '!', x + 10, y - 16, { align: 'center', color: '#ff5d6c' }); }
}
/** Shadow on the floor, then a gold bar. */
class BarMark extends Ent {
  always = true; z = 4; constructor(x: number, public floor: number) { super(); this.w = 18; this.h = 2; this.place(x, floor); }
  update(w: World) { if (this.t > 0.8) { this.dead = true; w.add(new Lob('bar', this.cx, w.cam.y + 14, 0, 60, 620)); } }
  draw(w: World, c: C, x: number, y: number) { const s = Math.round(this.t * 11); rect(c, w.frame % 8 < 4 ? '#e23b4e' : DARK, x + 9 - s, y - 1, s * 2, 3); drawText(c, '!', x + 9, y - 14, { align: 'center', color: '#ffe45c' }); }
}
/** Zein buys a stretch of floor: flashing price tags, a SOLD sign, then no floor for a while. */
export class SoldFloor extends Ent {
  z = 3; always = true; tx: number; ty: number; n: number; saved: number[] = []; st: 'tag' | 'gone' = 'tag'; k = 0; static TAG = 1.35; static GONE = 3.2;
  constructor(tx: number, n: number, floor: number) { super(); this.tx = tx; this.n = n; this.ty = Math.floor(floor / TILE); this.x = tx * TILE; this.w = n * TILE; this.h = 4; this.y = floor - 4; }
  update(w: World) {
    this.k += DT; if (this.st === 'tag') { if (this.k >= SoldFloor.TAG) { this.st = 'gone'; this.k = 0; w.sfx('sold'); w.shake(3, 0.25); for (let y = this.ty; y < w.H; y++) for (let x = this.tx; x < this.tx + this.n; x++) { this.saved.push(w.tiles[y * w.W + x]); w.tiles[y * w.W + x] = 0; } } return; }
    if (this.k > SoldFloor.GONE && !overlap(w.player, { x: this.x, y: this.y + 3, w: this.w, h: 200 })) this.restore(w);
  }
  restore(w: World) { if (this.st === 'gone') { let i = 0; for (let y = this.ty; y < w.H; y++) for (let x = this.tx; x < this.tx + this.n; x++) w.tiles[y * w.W + x] = this.saved[i++]; w.sfx('gate', 0.5); } this.dead = true; }
  draw(w: World, c: C, x: number, y: number) {
    if (this.st === 'tag') { const on = Math.floor(this.k * 8) % 2; rect(c, on ? '#ff5d6c' : '#ffd84a', x, y + 2, this.w, 3); for (const o of [0.25, 0.75]) { const X = Math.round(x + this.w * o); rect(c, DARK, X - 11, y - 18, 22, 13); rect(c, on ? '#ff5d6c' : '#ffe08a', X - 10, y - 17, 20, 11); drawText(c, '$$$', X + 1, y - 15, { align: 'center', color: on ? '#fff' : DARK, shadow: null }); } return; }
    if (this.k < 0.7) drawObj(c, 'sold_sign', 0, x + this.w / 2, y + 16 + this.k * this.k * 160); else if (SoldFloor.GONE - this.k < 0.6) for (let i = 0; i < this.w; i += 8) rect(c, w.frame % 8 < 4 ? '#ffd84a' : '#8a6a2a', x + i, y + 4, 4, 2);
  }
}
export class Zein extends Boss {
  sprite = 'zein'; w = CHARS.zein.hitbox.w; h = CHARS.zein.hitbox.h; name = STORY.names.zein; hp = 9; max = 9; color = '#ffd84a'; phase: number; left = 0; ready = false;
  /** On the Golden Throne. While seated, x/feet are the throne's middle and base. */
  seat = false; sunk = false; openFor = 2.7; target = 0; ty = 0;
  constructor(x: number, y: number, ax: number, phase: number) { super(); this.ax = ax; this.phase = phase; this.hp = 9 - phase * 3; this.place(x, y); this.floor = y; this.face = -1; }
  floor: number;
  get hover() { return this.floor - 66; }
  get box(): { x: number; y: number; w: number; h: number } { if (!this.seat) return this; const f = this.feet; return this.open ? { x: this.cx - 23, y: f - 76 + (this.sunk ? 14 : 2), w: 46, h: 38 } : { x: this.cx - 40, y: f - 76, w: 80, h: 74 }; }
  /** Water column under the throne. */
  private get jet() { const q = this.k % 1.7; return this.st === 'sweep' && q > 0.85 ? { x: this.cx - 17, y: this.feet - 8, w: 34, h: this.floor - this.feet + 8 } : null; }
  stun(s: string) { if (this.hp <= 0) return; this.go('open'); this.openFor = 2.7; this.vx = 0; this.bubble(s); if (this.seat) { this.sunk = true; this.openFor = 3.1; this.y = this.floor - this.h; this.vy = 0; } }
  private cage(w: World) { return w.ents.find(e => e instanceof Cage) as Cage | undefined; }
  private clear(w: World, all = false) { for (const e of w.ents) if (e instanceof Lob || e instanceof Wave || e instanceof FlyBill || e instanceof BagBomb || e instanceof BarMark) e.dead = true; else if (all && e instanceof SoldFloor) e.restore(w); }
  private fly(tx: number, ty: number, v: number) { const dx = tx - this.cx, dy = ty - this.feet; this.x += Math.max(-v, Math.min(v, dx * 6)) * DT; this.y += Math.max(-v, Math.min(v, dy * 6)) * DT; return Math.abs(dx) < 4 && Math.abs(dy) < 4; }
  update(w: World) {
    this.base(w); const L = this.ax + 4, R = this.ax + VIEW_W - 4, p = w.player, bob = Math.sin(this.t * 2.4) * 3;
    if (this.phase === 2 && !this.ready) { this.ready = true; this.go('board'); w.add(new RoochSwing(this.ax, this.floor)); }
    if (this.st === 'sulk') return this.soaked(w);
    if (!this.seat && this.st !== 'board') { physics(w, this); if (this.x < L) this.x = L; if (this.x + this.w > R) this.x = R - this.w; }
    const S: string[][] = [['bills', 'charge', 'bags', 'charge'], ['sold', 'mic', 'bars', 'violet'], ['sweep', 'slam', 'rain', 'youssef']];
    switch (this.st) {
      case 'idle': this.vx = 0; this.face = this.toward(w); if (this.seat) this.fly(this.cx, this.hover + bob, 90); if (this.k > (this.phase === 2 ? 0.6 : 0.8)) this.start(w, S[this.phase][this.n++ % 4]); break;
      // --- phase 1, Big Spender ---
      case 'billwarn': if (this.k > 0.65) { this.go('billing'); this.left = 2; this.k = 0.8; } break;
      case 'billing': if (this.k > 0.8) { this.k = 0; this.face = this.toward(w); const o = this.left === 2 ? 0 : 10; for (const a of [-14, 9, 32, 55]) { const r = (a + o) * Math.PI / 180; w.add(new FlyBill(this.cx + this.face * 20, this.y + 18, this.face * Math.cos(r) * 128, Math.sin(r) * 128)); } w.sfx('swap'); if (--this.left <= 0) this.go('idle'); } break;
      case 'bagwarn': if (this.k > 0.65) { for (const o of [-46, 34]) { const d = Math.max(this.ax + 24, Math.min(this.ax + 360, p.cx + o)) - this.cx; w.add(new BagBomb(this.cx, this.y + 6, d / 0.95, -190)); } w.sfx('shot'); this.go('rest'); this.left = 1.5; } break;
      case 'rest': if (this.k > this.left) this.go('idle'); if (this.seat) this.fly(this.cx, this.hover + bob, 90); break;
      case 'chargewarn': if (this.k < 0.4) this.face = this.toward(w); if (this.k > 0.75) this.go('charge'); break;
      case 'charge': this.vx = this.face * 200; if (w.frame % 4 === 0) w.dust(this.cx, this.feet, 2); if (w.frame % 10 === 0) w.shake(1, 0.1);
        if (this.x <= L + 0.5 && this.face < 0 || this.x + this.w >= R - 0.5 && this.face > 0) { w.shake(5, 0.4); w.sfx('bosshit'); w.sfx('kaching'); this.face *= -1; this.stun(STORY.zeinWallet); this.x += this.face * 6; } break;
      // --- phase 2, Hostile Takeover ---
      case 'soldwarn': if (this.k > 0.6) { this.buy(w); this.go('rest'); this.left = 2.6; } break;
      case 'micwarn': this.face = this.toward(w); if (this.k > 0.65) { w.add(new Wave(this.cx + this.face * 24, this.feet, this.face, 'mic', 145)); w.sfx('zap'); if (--this.left > 0) { this.go('micwarn'); this.k = -0.2; this.warn(w, 'w_mic'); } else this.go('idle'); } break;
      case 'barwarn': if (this.k > 0.6) { for (let i = 0; i < 5; i++) w.add(new BarMark(i === 0 ? p.cx : this.ax + 26 + ((i - 1) * 90 + w.rand() * 62), this.floor)); this.go('rest'); this.left = 1.9; } break;
      case 'wait': if (this.seat) this.fly(this.ax + 192, this.hover + bob, 110); if (this.k > 4) this.go('idle'); break;
      // --- phase 3, The Golden Throne ---
      case 'board': { const q = this.k; if (q < 0.9) { this.ty = this.floor - (1 - q / 0.9) * 200; if (q - DT <= 0) this.target = this.cx; } else if (q < 1.3) { if (!this.seat) { w.sfx('bosshit'); w.shake(4, 0.3); } this.seat = true; this.y = this.floor - this.h; } else if (this.fly(this.cx, this.hover, 110)) { this.n = 0; this.go('idle'); } break; }
      case 'edge': if (this.fly(this.target, this.hover, 190)) { this.go('sweepwarn'); this.warn(w, 'w_jets'); this.face = this.target > this.ax + 192 ? -1 : 1; } break;
      case 'sweepwarn': if (this.k > 0.7) this.go('sweep'); break;
      case 'sweep': { this.x += this.face * 92 * DT; const j = this.jet; if (j) { if (w.frame % 2 === 0) w.splash(this.cx, this.floor - 2, 2, 200); if (w.frame % 14 === 0) w.sfx('splash', 0.5); if (overlap(p, j)) p.hurt(w, this.cx); } if (this.face > 0 ? this.cx > this.ax + 336 : this.cx < this.ax + 48) this.go('idle'); break; }
      case 'track': this.fly(Math.max(this.ax + 44, Math.min(this.ax + 340, p.cx)), this.hover, 150); if (this.k > 1.1) { this.go('slamwarn'); this.warn(w, 'w_slam'); } break;
      case 'slamwarn': if (this.k > 0.6) this.go('drop'); break;
      case 'drop': this.y += 560 * DT; if (this.feet >= this.floor) { this.y = this.floor - this.h; w.shake(7, 0.5); w.sfx('bosshit'); w.dust(this.cx, this.floor, 16); for (const d of [-1, 1]) w.add(new Wave(this.cx + d * 44, this.floor, d, 'dust', 128)); this.go('open'); this.sunk = false; this.openFor = 1.5; } break;
      case 'rainwarn': this.fly(this.cx, this.hover + bob, 90); if (this.k > 0.65) { const gap = Math.floor(w.rand() * 7); for (let i = 0; i < 9; i++) if (i !== gap && i !== gap + 1) w.add(new FlyBill(this.ax + 24 + i * 42, w.cam.y - 6 - (i * 37 % 5) * 9, 0, 66, 16)); w.sfx('swap'); this.go('rest'); this.left = 2.5; } break;
      // --- shared ---
      case 'open': this.vx = 0; if (this.k > this.openFor) { this.sunk = false; this.go('idle'); } break;
      case 'hit': if (this.seat) { this.sunk = false; if (this.k > 0.4) this.fly(this.cx, this.hover, 130); if (this.k > 1) this.go('idle'); } else if (this.k > 0.7) this.go('idle'); else this.vx = (this.ax + 192 > this.cx ? 1 : -1) * 60; break;
      case 'next': this.vx = 0; if (this.k > 0.8) { this.phase++; this.n = 0; w.checkpoint = 10 + this.phase; w.emit({ t: 'checkpoint', i: 10 + this.phase }); w.sfx('checkpoint'); w.opts.seenSpeech = false; w.say(this.phase === 1 ? STORY.zeinPhase2 : STORY.zeinPhase3); if (p.hearts < p.maxHearts) p.hearts++; this.go('idle'); } break;
    }
  }
  /** Picks stretches of floor that he isn't standing on, and always leaves at least half of it (and the ledges). */
  private buy(w: World) {
    const t0 = Math.round(this.ax / TILE), free = [0, 1, 2, 3].filter(i => { const a = this.ax + i * 96; return this.cx < a - 24 || this.cx > a + 120; }); const mine = Math.floor((w.player.cx - this.ax) / 96); const n = this.hp <= 5 ? 2 : 1; free.sort((a, b) => Math.abs(a - mine) - Math.abs(b - mine));
    this.bubble(STORY.zeinOrders[2 + (this.n % 2)], 1.4); w.sfx('w_sold'); for (const i of free.slice(0, Math.min(n, free.length))) w.add(new SoldFloor(t0 + i * 6, 6, this.floor));
  }
  private start(w: World, a: string) {
    if (a === 'bills') { this.go('billwarn'); this.warn(w, 'w_throw'); }
    else if (a === 'bags') { this.go('bagwarn'); this.warn(w, 'w_socks'); this.bubble(STORY.zeinOrders[0], 1); }
    else if (a === 'charge') { this.go('chargewarn'); this.warn(w, 'w_charge'); }
    else if (a === 'sold') { this.go('soldwarn'); this.warn(w, 'w_throw'); this.bubble(STORY.zeinOrders[1], 0.6); }
    else if (a === 'mic') { this.left = 2; this.go('micwarn'); this.warn(w, 'w_mic'); }
    else if (a === 'bars') { this.go('barwarn'); this.warn(w, 'w_bars'); }
    else if (a === 'violet') { this.go('wait'); const c = this.cage(w); c?.say(STORY.violetDrop, 2.4); if (c) w.add(new CappBomb(c.x + 10, c.y + 20, this)); }
    else if (a === 'sweep') { this.go('edge'); this.target = this.ax + (w.player.cx > this.ax + 192 ? 48 : 336); }
    else if (a === 'slam') this.go('track');
    else if (a === 'rain') { this.go('rainwarn'); this.warn(w, 'w_throw'); this.bubble(STORY.zeinOrders[3], 1); }
    else if (a === 'youssef') { this.go('wait'); this.talkT = 0; const c = this.cage(w); if (c) { c.talk = 0; c.next = 6; } w.add(new YoussefCharge(w.player.cx < this.ax + 192 ? this.ax + VIEW_W + 20 : this.ax - 20, this.floor, this)); w.sfx('switch'); }
  }
  bump(w: World) { if (!this.seat) return this.open; if (this.st !== 'drop') return true; void w; return false; }
  protected onHit(w: World) {
    this.bubble(STORY.zeinHits[(9 - this.hp) % STORY.zeinHits.length], 1.4);
    if (this.hp <= 0) { this.go('sulk'); this.talkT = 0; this.enemy = false; this.hurts = false; this.clear(w, true); w.sfx('bossdown'); w.sfx('flush'); w.emit({ t: 'music', id: 'none' }); w.emit({ t: 'bossdown' }); w.emit({ t: 'voice', id: 'full' }); w.player.gold = 0; return; }
    if (this.hp === 6 || this.hp === 3) { this.clear(w, true); this.go('next'); } else { this.clear(w); this.go('hit'); }
  }
  /** The throne overflows and soaks every last bill. */
  private soaked(w: World) {
    w.boss = null; this.sunk = true; this.y = this.floor - this.h; if (this.k < 3.2) { for (let i = 0; i < 4; i++) w.splash(this.cx + (Math.random() - 0.5) * 60, this.floor - 46, 2, 330); if (w.frame % 16 === 0) w.sfx('splash', 0.7); if (w.frame % 6 === 0) w.part(this.ax + Math.random() * VIEW_W, w.cam.y - 4, 0, 60, 2.6, '#7fc98a', 3, 10); w.shake(1, 0.1); }
    if (this.k > 0.8 && this.k - DT <= 0.8) this.bubble(STORY.zeinSoaked, 3.4); if (this.k > 5 && this.k - DT <= 5) w.emit({ t: 'final' });
  }
  draw(w: World, c: C, x: number, y: number) {
    const cx = x + this.w / 2, f = y + this.h, s = this.st, F = Math.round(this.floor - w.cam.y); const v = blink(this.flash), shake = s === 'chargewarn' || s === 'micwarn' || s === 'slamwarn' ? (w.frame % 4 < 2 ? 1 : -1) : 0;
    const an = ({ billwarn: 'cheer', bagwarn: 'cheer', billing: 'attack', chargewarn: 'run', charge: 'run', soldwarn: 'attack', micwarn: 'attack', barwarn: 'cheer', rainwarn: 'cheer', slamwarn: 'cheer', track: 'attack', open: 'hurt', hit: 'hurt', next: 'hurt', sulk: 'hurt', sweep: 'attack', sweepwarn: 'cheer' } as Record<string, string>)[s] ?? 'idle';
    if (s === 'board' && !this.seat) { drawChar(c, 'zein', 'cheer', this.t, cx, f, { flip: this.face < 0 }, 4); drawObj(c, 'golden_bidet', Math.floor(this.t * 8) % 2, cx, this.ty - w.cam.y + 8, { flip: this.face < 0 }); return; }
    if (this.seat) {
      const by = f + 8 + (this.sunk ? 14 : 0), fl = this.face < 0, fr = Math.floor(this.t * 8) % 2; const X = Math.round(cx + shake);
      if (s === 'track' || s === 'slamwarn' || s === 'drop') { const on = s !== 'track' && w.frame % 8 < 4; c.globalAlpha = 0.65; rect(c, on ? '#e23b4e' : DARK, X - 38, F - 3, 76, 3); rect(c, on ? '#e23b4e' : DARK, X - 30, F - 5, 60, 2); c.globalAlpha = 1; }
      const j = this.jet; if (j) for (let i = 0; i < j.h; i += 4) { const o = Math.round(Math.sin(i * 0.3 + w.frame * 0.5) * 2); rect(c, '#4aa8ff', X - 17 + o, j.y - w.cam.y + i, 34, 4); rect(c, '#aee9ff', X - 8 + o, j.y - w.cam.y + i, 14, 4); if ((i + w.frame * 4) % 20 < 6) rect(c, '#ffffff', X - 3 + o, j.y - w.cam.y + i, 5, 3); }
      else if (s === 'sweepwarn' || s === 'sweep' && this.k % 1.7 > 0.3) for (let i = 0; i < 5; i++) rect(c, '#aee9ff', X - 14 + i * 7, F - 4 - ((60 - (w.frame * 3 + i * 13) % 60)), 2, 4);
      c.save(); c.beginPath(); c.rect(0, 0, 384, F + 1); c.clip(); const im = frame('golden_bidet', fr, fl, v); const tx = X - 48, ty = Math.round(by - 84); c.drawImage(im, tx, ty); drawChar(c, 'zein', an, s === 'sulk' ? 0 : this.t, X + (fl ? -4 : 4), ty + 62, { flip: fl, variant: v, sy: this.sunk ? 0.9 : 1 }, 5); c.drawImage(im, 0, 38, 96, 46, tx, ty + 38, 96, 46); c.restore();
      if (s === 'sulk' && this.k < 3.4) for (let i = 0; i < 9; i++) { const q = (this.t * 1.6 + i / 9) % 1, d = i % 2 ? 1 : -1; rect(c, i % 3 ? '#4aa8ff' : '#d8f6ff', X + d * (10 + q * 60), ty + 34 - Math.sin(q * 3.1) * 24 + q * 46, 4, 5); }
      if (s.endsWith('warn')) bang(c, X, ty - 8); if (this.open) this.hint(c, X, ty + 8); if (this.talkT > 0) drawBubble(c, this.line, X, ty + 2, 130); return;
    }
    const wallet = s === 'open' && this.phase === 0; drawChar(c, 'zein', wallet ? 'attack' : an, this.t, cx + shake, f, { flip: this.face < 0, variant: v, sy: wallet ? 0.8 : s === 'open' ? 0.93 : 1 }, s === 'chargewarn' ? 18 : s === 'charge' ? 14 : 5);
    if (wallet) { const X = Math.round(cx + this.face * 30); rect(c, DARK, X - 7, f - 9, 14, 9); rect(c, '#7a4a2a', X - 6, f - 8, 12, 7); rect(c, '#7fc98a', X - 4, f - 11, 8, 3); }
    if (s === 'micwarn' && this.k > 0) { const mx = cx + this.face * 26; const r = Math.round(this.k * 14); for (let i = 0; i < 6; i++) { const a = i * 1.05 + this.t * 4; rect(c, '#5ec8ff', mx + Math.cos(a) * (14 - r), f - 48 + Math.sin(a) * (14 - r), 2, 2); } }
    if (s.endsWith('warn')) bang(c, cx, f - 84); if (this.open) { this.stars(c, cx, f - 68); this.hint(c, cx, f - 72); } if (this.talkT > 0) drawBubble(c, this.line, cx, f - 74, 130);
  }
}
