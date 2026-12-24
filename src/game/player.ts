import { DT, P, RULES, TILE } from '../config/tuning';
import { BIT } from '../engine/input';
import { CHARS, drawChar } from '../engine/sprites';
import type { HoseId } from '../engine/save';
import { TI, type Ent } from './types';
import type { World } from './world';

export class Player {
  x = 0; y = 0; w: number; h: number; vx = 0; vy = 0; face = 1;
  onGround = false; coyote = 0; buffer = 0; jumping = false; hovering = false; hoverLeft = P.hoverTime; jetReady = true;
  hearts: number; maxHearts: number; inv = 0; gold = 0; hose: HoseId | null = null; reserve: HoseId | null = null;
  shotCd = 0; ride: Ent | null = null; rope: Ent | null = null; drop = 0; inWater = false; swimCd = 0; ropeCd = 0;
  state: 'play' | 'pipe' | 'goal' | 'dead' | 'scene' | 'held' = 'play';
  stateT = 0; pipeTo: { x: number; y: number } | null = null; pipeFrom = { x: 0, y: 0 };
  safeX = 0; safeY = 0; anim = 'idle'; animT = 0; squash = 0; attackT = 0; hurtT = 0; skidT = 0; prevFeet = 0; launch = 0;
  groundTile = 0; airT = 0;

  constructor(public sprite: string, hearts: number) {
    const hb = CHARS[sprite].hitbox; this.w = hb.w; this.h = hb.h; this.hearts = this.maxHearts = hearts;
  }
  get cx() { return this.x + this.w / 2; }
  get cy() { return this.y + this.h / 2; }
  get feet() { return this.y + this.h; }

  step(w: World, bits: number, pressed: number) {
    const dt = DT;
    this.animT += dt; this.stateT += dt;
    this.inv = Math.max(0, this.inv - dt); this.shotCd = Math.max(0, this.shotCd - dt); this.attackT = Math.max(0, this.attackT - dt);
    this.hurtT = Math.max(0, this.hurtT - dt); this.swimCd = Math.max(0, this.swimCd - dt); this.ropeCd = Math.max(0, this.ropeCd - dt);
    this.drop = Math.max(0, this.drop - dt); this.launch = Math.max(0, this.launch - dt);
    this.squash *= 0.82;
    if (this.gold > 0 && !w.opts.permaGold) {
      const was = this.gold; this.gold = Math.max(0, this.gold - dt);
      if (this.gold < P.goldWarn && Math.floor(was * 4) !== Math.floor(this.gold * 4)) w.sfx('goldwarn');
      if (this.gold === 0) { this.inv = Math.max(this.inv, 0.8); if (!w.def.keepMusic) w.emit({ t: 'music', id: null }); }
    }
    if (this.state === 'pipe') return this.pipeStep(w);
    if (this.state !== 'play') { if (this.state === 'goal' || this.state === 'scene') { this.vx *= 0.8; this.gravity(w, 0); this.moveAll(w); } return; }

    let dir = (bits & BIT.right ? 1 : 0) - (bits & BIT.left ? 1 : 0);
    if (this.hurtT > 0) dir = 0;
    if (pressed & BIT.swap && this.reserve) { [this.hose, this.reserve] = [this.reserve, this.hose]; w.sfx('swap'); }
    if (pressed & BIT.jump) this.buffer = P.buffer; else this.buffer = Math.max(0, this.buffer - dt);
    if (pressed & BIT.attack && this.hose === 'blast' && this.shotCd <= 0) this.shoot(w);

    if (this.rope) {
      if (this.buffer > 0) {
        const r = this.rope as Ent & { release(w: World): void }; this.buffer = 0; r.release(w);
        this.rope = null; this.ropeCd = 0.35; this.jumping = false; this.jetReady = true; this.hoverLeft = P.hoverTime; w.sfx('jump');
      } else { (this.rope as Ent & { pump(d: number): void }).pump(dir); if (dir) this.face = dir; this.anim = 'jump'; return; }
    }

    // --- water ---
    const wasWater = this.inWater;
    this.inWater = w.isWater(this.cx, this.y + this.h * 0.5);
    if (this.inWater !== wasWater) { w.splash(this.cx, this.cy, 10); w.sfx('splash', 0.7); if (this.inWater) this.vy *= 0.4; }
    const headOut = !w.isWater(this.cx, this.y - 2);

    // --- horizontal ---
    const running = !!(bits & BIT.run);
    let max = running ? P.run : P.walk;
    if (this.gold > 0) max *= P.goldSpeed;
    if (this.inWater) max *= P.waterSpeed;
    const slick = this.onGround && this.groundTile === TI.SLICK;
    if (dir) {
      this.face = dir;
      const turning = this.vx * dir < 0;
      let a = this.onGround ? (slick ? P.slipAccel : turning ? P.skid : P.accel) : P.airAccel;
      if (Math.abs(this.vx) > max && !turning) { a = slick ? P.slipFriction : this.onGround ? P.friction * 0.5 : 60; this.vx = dir * Math.max(max, Math.abs(this.vx) - a * dt); }
      else this.vx += dir * a * dt, Math.abs(this.vx) > max && !turning && (this.vx = dir * max);
      if (turning && this.onGround && Math.abs(this.vx) > 40) { this.skidT = 0.1; if (w.frame % 4 === 0) w.dust(this.cx, this.feet, 1); }
    } else {
      const f = (this.onGround ? (slick ? P.slipFriction : P.friction) : P.airAccel * 0.55) * dt;
      this.vx = Math.abs(this.vx) <= f ? 0 : this.vx - Math.sign(this.vx) * f;
    }
    this.skidT = Math.max(0, this.skidT - dt);

    // --- jump ---
    this.coyote = this.onGround ? P.coyote : Math.max(0, this.coyote - dt);
    if (bits & BIT.down && this.onGround && pressed & BIT.down) {
      if (w.tryPipe()) return;
      if (this.ride || w.onlyOneWayBelow(this)) { this.drop = 0.18; this.onGround = false; this.ride = null; this.coyote = 0; this.y += 1; }
    }
    if (this.buffer > 0) {
      if (this.coyote > 0 && !(this.inWater && !this.onGround)) this.jump(w, this.inWater && !headOut ? P.swimV * 1.25 : P.jumpV, 'jump');
      else if (this.inWater) { if (this.swimCd <= 0) { this.swimCd = 0.22; this.jump(w, headOut ? P.waterExitV : P.swimV, 'jump'); } }
      else if (this.hose === 'jet' && this.jetReady && this.launch <= 0.0) { this.jetReady = false; this.jump(w, P.doubleJumpV, 'doublejump'); w.splash(this.cx, this.feet, 14, 200); }
      else if (w.opts.infiniteJumps) this.jump(w, P.jumpV * 0.9, 'jump');
    }
    if (this.jumping && !(bits & BIT.jump)) { this.jumping = false; if (this.vy < 0) this.vy *= P.jumpCut; }
    if (this.vy >= 0) this.jumping = false;

    this.gravity(w, bits);
    this.moveAll(w);

    // --- hover ---
    if (this.hovering && w.frame % 3 === 0) { w.splash(this.cx, this.feet, 1, 120); if (w.frame % 9 === 0) w.sfx('glide'); }

    // --- animation ---
    if (this.hurtT > 0) this.anim = 'hurt';
    else if (this.attackT > 0) this.anim = 'attack';
    else if (!this.onGround) this.anim = this.vy < 0 ? 'jump' : 'fall';
    else if (Math.abs(this.vx) > 8 || dir) this.anim = 'run';
    else this.anim = 'idle';
  }

  jump(w: World, v: number, sfx: 'jump' | 'doublejump') {
    this.vy = -v; this.jumping = true; this.onGround = false; this.coyote = 0; this.buffer = 0; this.ride = null; this.squash = -0.22; this.launch = 0;
    w.sfx(sfx); if (sfx === 'jump') w.dust(this.cx, this.feet, 3);
  }

  private gravity(w: World, bits: number) {
    let g = this.vy < 0 ? P.gravityUp : P.gravityUp * P.gravityDownMult, cap = P.maxFall;
    const m = w.gravityAt(this.cx); g *= m;
    if (this.inWater) { g *= P.waterGravity; cap = P.waterMaxFall; }
    this.hovering = false;
    if (this.hose === 'hover' && this.state === 'play' && !this.onGround && !this.inWater && this.vy >= 0 && bits & BIT.jump && this.hoverLeft > 0 && !this.jumping) {
      this.hovering = true; this.hoverLeft -= DT; this.vy = Math.min(this.vy, P.hoverFall); g = 0;
    }
    const dv = g * DT;
    this._dy = (this.vy + dv / 2) * DT;
    this.vy = this.vy + dv > cap ? (this.vy > cap ? Math.max(cap, this.vy - dv * 2) : cap) : this.vy + dv;
  }
  private _dy = 0;

  private moveAll(w: World) {
    const wasGround = this.onGround, fall = this.vy;
    let dx = this.vx * DT;
    if (this.onGround && this.groundTile === TI.CONV_R) dx += 62 * DT;
    if (this.onGround && this.groundTile === TI.CONV_L) dx -= 62 * DT;
    // carried by a platform
    if (this.ride) {
      const r = this.ride;
      if (r.dead) this.ride = null;
      else {
        w.moveX(this, r.dx);
        const s = r.surface(this.cx);
        if (s === null || Math.abs(s - this.feet) > 14 + Math.abs(r.dy)) this.ride = null;
        else { const oy = this.y; this.y = s - this.h; if (r.dy < 0 && w.boxSolid(this.x, this.y, this.w, this.h)) { this.y = oy; this.ride = null; } }
      }
    }
    if (w.moveX(this, dx)) {
      // forgive a jump that clips a ledge by up to 4 px
      let ok = false;
      if (!this.onGround && this.vy > -60) for (let i = 1; i <= 4 && !ok; i++) if (!w.boxSolid(this.x + Math.sign(dx), this.y - i, this.w, this.h)) { this.y -= i; w.moveX(this, dx); ok = true; }
      if (!ok) this.vx = 0;
    }
    if (w.bounds) { const l = w.bounds.l, r = w.bounds.r - this.w; if (this.x < l) { this.x = l; this.vx = Math.max(0, this.vx); } if (this.x > r) { this.x = r; this.vx = Math.min(0, this.vx); } }
    this.x = Math.max(0, Math.min(w.W * TILE - this.w, this.x));

    this.prevFeet = this.feet;
    this.onGround = false;
    if (this.ride && this.vy >= 0) { this.onGround = true; this.vy = 0; this.groundTile = 0; }
    else {
      const r = w.moveY(this, this._dy, this.drop > 0);
      if (r === 'floor') { this.onGround = true; this.vy = 0; this.groundTile = w.tileUnder(this); }
      else if (r === 'ceil') {
        let ok = false;
        for (let i = 1; i <= P.corner && !ok; i++) for (const s of [1, -1]) if (!w.boxSolid(this.x + s * i, this.y - 1.5, this.w, this.h)) { this.x += s * i; this.y -= 1; ok = true; break; }
        if (!ok) { w.headHit(this); this.vy = Math.max(this.vy, 20); this.jumping = false; }
      }
      if (this.vy >= 0 && this.drop <= 0 && !this.onGround) w.landOnPlatform(this);
    }
    if (this.onGround) {
      this.jetReady = true; this.hoverLeft = P.hoverTime; this.airT = 0;
      if (!wasGround && fall > 120) { this.squash = Math.min(0.28, fall / 1100); w.dust(this.cx, this.feet, 4); w.sfx('land'); }
      if (!this.ride && w.frame % 6 === 0) w.markSafe(this);
    } else this.airT += DT;
  }

  private shoot(w: World) {
    if (w.countShots() >= P.maxShots) return;
    this.shotCd = P.shotCooldown; this.attackT = 0.18; w.spawnShot(this.face > 0 ? this.x + this.w + 4 : this.x - 4, this.y + 13, this.face); w.sfx('shot');
  }

  enterPipe(to: { x: number; y: number }, x: number, top: number) {
    this.state = 'pipe'; this.stateT = 0; this.pipeTo = to; this.pipeFrom = { x: x - this.w / 2, y: top - this.h }; this.x = this.pipeFrom.x; this.vx = this.vy = 0; this.anim = 'idle'; this.ride = null;
  }
  private pipeStep(w: World) {
    const D = 0.4, t = this.stateT;
    if (t < D) this.y = this.pipeFrom.y + (this.h + 2) * (t / D);
    else if (this.pipeTo && t < D * 2) {
      const n = this.pipeTo; if (this.x !== n.x - this.w / 2) { this.x = n.x - this.w / 2; w.snapCamera(); w.sfx('pipe'); }
      this.y = n.y - this.h + (this.h + 2) * (1 - (t - D) / D);
    } else if (this.pipeTo) { this.y = this.pipeTo.y - this.h; this.state = 'play'; this.pipeTo = null; this.vy = 0; this.buffer = 0; }
  }

  give(w: World, h: HoseId) {
    if (this.hose !== h) { if (this.hose) this.reserve = this.hose; if (this.reserve === h) this.reserve = null; this.hose = h; }
    w.emit({ t: 'voice', id: 'short' });
  }

  hurt(w: World, fromX: number, pit = false): boolean {
    if (this.state !== 'play' || w.opts.god) return false;
    if (!pit && (this.inv > 0 || this.gold > 0)) return false;
    if (pit && this.inv > P.invuln - 0.1) return false;
    this.hearts--; this.inv = P.invuln; w.sfx('hurt'); w.shake(3, 0.2); w.pause(4); this.rope = null;
    if (this.hearts <= 0) { this.state = 'dead'; this.stateT = 0; this.anim = 'hurt'; w.emit({ t: 'died' }); return true; }
    if (!pit) { this.hurtT = 0.22; this.vx = this.cx < fromX ? -110 : 110; this.vy = -150; this.ride = null; this.onGround = false; this.jumping = false; }
    return true;
  }

  draw(w: World, c: CanvasRenderingContext2D, ox: number, oy: number) {
    if (this.state === 'play' && this.inv > 0 && this.gold <= 0 && Math.floor(this.inv * 15) % 2 && this.hurtT <= 0) return;
    const s = this.squash;
    const flash = this.gold > 0 && this.gold < P.goldWarn && !w.opts.permaGold && Math.floor(this.gold * 8) % 2 === 0;
    const x = this.cx - ox, y = this.feet - oy;
    const clip = this.state === 'pipe';
    if (clip) { c.save(); c.beginPath(); const top = (this.stateT < 0.4 ? this.pipeFrom.y + this.h : this.pipeTo!.y) - oy; c.rect(0, 0, 400, Math.round(top)); c.clip(); }
    drawChar(c, this.sprite, this.anim, this.animT, x, y, { flip: this.face < 0, sx: 1 + s, sy: 1 - s, outline: this.gold > 0 ? (flash ? 'white' : 'gold') : undefined },
      this.anim === 'run' ? 6 + Math.abs(this.vx) / 12 : 3);
    if (clip) c.restore();
    // hose effect: a couple of colored droplets orbiting the hero
    if (this.hose && this.state === 'play') {
      const col = { jet: '#4aa8ff', blast: '#ff7a3a', hover: '#6fe07a' }[this.hose];
      for (let i = 0; i < 3; i++) {
        const a = this.animT * 3 + i * 2.1; const px = Math.round(x + Math.cos(a) * 13), py = Math.round(y - 17 + Math.sin(a * 1.3) * 10);
        c.fillStyle = col; c.fillRect(px, py, 2, 2); c.fillStyle = '#e8fbff'; c.fillRect(px, py, 1, 1);
      }
    }
  }
}
export const maxHeartsFor = (extra: boolean) => RULES.hearts + (extra ? 2 : 0);
