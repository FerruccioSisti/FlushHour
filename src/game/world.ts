import { DT, P, RULES, TILE, VIEW_H, VIEW_W } from '../config/tuning';
import { BIT } from '../engine/input';
import type { HoseId } from '../engine/save';
import type { SfxId } from '../engine/audio';
import { STORY } from '../config/story';
import { Player } from './player';
import { TI, overlap, type Ent, type EntDef, type LevelDef, type Line, type PrizeKind, type WorldEvent } from './types';
import { Bill, HoseItem, Shot, Bubble } from './ents';
import { Billboard } from './gimmicks';
import { spawnEntity } from './spawn';
import { wake } from './clone';

export interface WorldOpts {
  sprite?: string; hearts?: number; hose?: HoseId | null; reserve?: HoseId | null; checkpoint?: number; capps?: boolean[]; billTaken?: boolean;
  headless?: boolean; skipDialog?: boolean; /** The boss already gave the speech this visit. */ seenSpeech?: boolean; god?: boolean; infiniteJumps?: boolean; permaGold?: boolean; /** A guaranteed $5 bill waits at the start. */ startBill?: boolean; holdGrab?: boolean; /** The short scene before the bridge Marko was already seen. */ seenCut?: boolean; noBills?: boolean; gift?: boolean; time?: number; seed?: number;
}
export interface Prize { kind: PrizeKind; n: number; state: 'full' | 'out' | 'used'; t: number; bump: number }
export interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; c: string; s: number; g: number }
interface Popup { text: string; x: number; y: number; t: number; color: string }

export interface Spawned { chunk: number; cx0: number; def: EntDef; tx: number; ty: number }
/** Chunks laid side by side as one grid. Shared (never cloned). */
export interface Grid { __shared: true; W: number; H: number; tiles: Uint8Array; prizes: [number, PrizeKind, number][]; spawns: Spawned[]; chunkAt: Uint8Array; chunkX: number[]; start: [number, number] }

const TILES: Record<string, number> = {
  '#': TI.SOLID, B: TI.BRICK, '=': TI.ONEWAY, '^': TI.SPIKES, o: TI.ROLL, '~': TI.WATER, '%': TI.FAKE, D: TI.SLICK, '1': TI.BEAT_A, '2': TI.BEAT_B, '>': TI.CONV_R, '<': TI.CONV_L, '|': TI.GATE, I: TI.INVIS,
};
const PRIZES: Record<string, PrizeKind> = { '?': 'rolls', h: 'heart', J: 'jet', F: 'blast', V: 'hover', G: 'gold' };
const ENTS: Record<string, EntDef> = {
  m: { t: 'moe' }, k: { t: 'marko' }, b: { t: 'bat' }, f: { t: 'flamingo' }, p: { t: 'pipe', plunger: true }, P: { t: 'pipe' }, T: { t: 'tramp' }, t: { t: 'barbell' }, r: { t: 'rooch' },
  l: { t: 'lamp' }, n: { t: 'bench' }, z: { t: 'lightning' }, x: { t: 'crawler' }, Y: { t: 'brute' }, g: { t: 'goldspot' }, j: { t: 'geyser' }, w: { t: 'fire' }, L: { t: 'laser' }, R: { t: 'rope' },
  s: { t: 'switch' }, K: { t: 'checkpoint' }, X: { t: 'goal' }, c: { t: 'capp' }, $: { t: 'bill' },
};

const grids = new WeakMap<LevelDef, Grid>();
export function buildGrid(def: LevelDef): Grid {
  const cached = grids.get(def); if (cached) return cached;
  const H = def.height; const widths = def.chunks.map(c => Math.max(...c.rows.map(r => r.length)));
  const W = widths.reduce((a, b) => a + b, 0);
  const g: Grid = { __shared: true, W, H, tiles: new Uint8Array(W * H), prizes: [], spawns: [], chunkAt: new Uint8Array(W), chunkX: [], start: [2, H - 4] };
  let x0 = 0;
  def.chunks.forEach((ch, ci) => {
    g.chunkX.push(x0); g.chunkAt.fill(ci, x0, x0 + widths[ci]);
    if (ch.rows.length > H) throw new Error(`level ${def.id} chunk "${ch.name}" is taller than the level`);
    const off = H - ch.rows.length;
    ch.rows.forEach((row, ry) => {
      for (let rx = 0; rx < row.length; rx++) {
        const c = row[rx]; if (c === '.' || c === ' ') continue;
        const tx = x0 + rx, ty = off + ry, i = ty * W + tx;
        const d = ch.defs?.[c] ?? def.defs?.[c];
        if (d) { if (d.t === 'prize') { g.tiles[i] = TI.PRIZE; g.prizes.push([i, d.prize!, d.n ?? 1]); } else g.spawns.push({ chunk: ci, cx0: x0, def: d, tx, ty }); continue; }
        if (c in TILES) { g.tiles[i] = TILES[c]; continue; }
        if (c in PRIZES) { g.tiles[i] = TI.PRIZE; g.prizes.push([i, PRIZES[c], c === '?' ? 5 : 1]); continue; }
        if (c === 'S') { g.start = [tx, ty]; continue; }
        const e = ENTS[c]; if (e && (c === 'c' || c === '$') && (row[rx - 1] === '%' || row[rx + 1] === '%')) g.tiles[i] = TI.FAKE; // hidden inside a fake wall
        if (!e) throw new Error(`level ${def.id} chunk "${ch.name}": unknown symbol '${c}'`);
        g.spawns.push({ chunk: ci, cx0: x0, def: c === 'r' ? { ...e, tip: ch.tip } : e, tx, ty });
      }
    });
    x0 += widths[ci];
  });
  grids.set(def, g); return g;
}

const SOLID = new Uint8Array(32); for (const t of [TI.SOLID, TI.BRICK, TI.PRIZE, TI.USED, TI.SLICK, TI.CONV_R, TI.CONV_L, TI.INVIS, TI.PIPE, TI.GATE]) SOLID[t] = 1;

export class World {
  W: number; H: number; tiles: Uint8Array; prizes: Record<number, Prize> = {}; ents: Ent[] = []; player: Player;
  frame = 0; time = 0; prevBits = 0; acc = 0; rng = 12345;
  events: WorldEvent[] = [];
  cam = { x: 0, y: 0, look: 0 }; camLock: number | null = null; bounds: { l: number; r: number } | null = null;
  hitPause = 0; shakeT = 0; shakeA = 0;
  boss: { name: string; hp: number; max: number; color: string } | null = null;
  dialog: { lines: Line[]; i: number; t: number } | null = null;
  parts: Particle[] = []; popups: Popup[] = [];
  capps: boolean[]; billDropped = false; checkpoint = -1; secrets = 0; revealed: number[] = []; fakeSeen = 0;
  completeT = -1; bonus = 0; flash = 0; tideY = 1e9; beatOn = 0; gateFlash = 0; golds = 0; stats = { hits: 0, kills: 0 };
  slowDark = 0;
  /** Arenas: camera height, how deep a fall may go, and which track plays. */
  lockY: number | null = null; killY: number | null = null; bossMusic: string;
  /** Held in a grapple: progress 0..1 and time left. */
  grab: { m: number; t: number } | null = null; taps = 0;
  crowd = 0; combo = 0; freed: number[] = [];
  /** A short exchange that stops the action. Bubbles over whoever is talking. */
  cut: { lines: { at: Ent | null; text: string; dur: number }[]; i: number; t: number } | null = null;

  constructor(public def: LevelDef & { __shared?: boolean }, public grid: Grid, public opts: WorldOpts = {}) {
    this.bossMusic = def.music; this.W = grid.W; this.H = grid.H; this.tiles = grid.tiles.slice(); this.rng = opts.seed ?? 12345;
    this.time = opts.time ?? 0;
    for (const [i, kind, n] of grid.prizes) this.prizes[i] = { kind, n, state: 'full', t: 0, bump: 0 };
    this.capps = [...(opts.capps ?? [false, false, false])];
    this.player = new Player(opts.sprite ?? 'hammoudi', opts.hearts ?? RULES.hearts);
    this.player.hose = opts.hose ?? null; this.player.reserve = opts.reserve ?? null;
    let capp = 0, cp = 0;
    const cps: Ent[] = [];
    for (const s of grid.spawns) {
      const e = spawnEntity(this, s, { capp, cp });
      if (s.def.t === 'capp') capp++;
      if (s.def.t === 'checkpoint') { cp++; if (e) cps.push(e); }
      if (e) this.ents.push(e);
    }
    for (const s of def.signs ?? []) { let ty = this.H; while (ty > 0 && this.solid(s.x, ty - 1)) ty--; this.ents.push(new Billboard(s.x * TILE + 8, ty * TILE, s.text)); }
    if (opts.startBill && !(opts.checkpoint! >= 0)) this.ents.push(new Bill((grid.start[0] + 5) * TILE, (grid.start[1] + 1) * TILE - 4, true, true));
    this.sortEnts();
    const at = opts.checkpoint ?? -1;
    this.checkpoint = at;
    const p = this.player;
    if (at >= 0 && cps.length) {
      const c = cps[Math.min(at, cps.length - 1)]; p.x = c.cx - p.w / 2 + 14; p.y = c.feet - p.h;
      cps.forEach((e, i) => { if (i <= at) (e as Ent & { lit: boolean }).lit = true; });
    } else { p.x = grid.start[0] * TILE + 8 - p.w / 2; p.y = (grid.start[1] + 1) * TILE - p.h; }
    p.safeX = p.x; p.safeY = p.y; p.onGround = true;
    if (opts.gift) this.ents.push(new Bubble(p.cx + 26, p.feet, STORY.roochGift, 6), new HoseItem('heart', p.cx + 48, p.feet, -1));
    this.updateTide(); this.snapCamera();
    for (const e of this.ents) (e as Ent & { init?(w: World): void }).init?.(this);
  }
  static make(def: LevelDef, opts: WorldOpts = {}) { (def as { __shared?: boolean }).__shared = true; return new World(def, buildGrid(def), opts); }

  sortEnts() { this.ents.sort((a, b) => a.z - b.z); }
  add(e: Ent) { let i = this.ents.length; while (i > 0 && this.ents[i - 1].z > e.z) i--; this.ents.splice(i, 0, e); return e; }
  rand() { this.rng = (this.rng * 48271) % 2147483647; return this.rng / 2147483647; }
  emit(e: WorldEvent) { this.events.push(e); }
  sfx(id: SfxId, vol?: number) { if (!this.opts.headless) this.events.push({ t: 'sfx', id, vol }); }
  /** Sound only if the source is on (or near) the screen. */
  sfxAt(id: SfxId, x: number, vol?: number) { if (x > this.cam.x - 32 && x < this.cam.x + VIEW_W + 32) this.sfx(id, vol); }
  shake(a: number, t: number) { this.shakeA = Math.max(this.shakeA, a); this.shakeT = Math.max(this.shakeT, t); }
  pause(f: number) { this.hitPause = Math.max(this.hitPause, f); }
  say(lines: Line[]) { if (this.opts.skipDialog || this.opts.seenSpeech || !lines.length) return; this.dialog = { lines, i: 0, t: 0 }; }

  // ---- tiles ----
  tile(tx: number, ty: number) { return tx < 0 || tx >= this.W ? TI.INVIS : ty < 0 || ty >= this.H ? 0 : this.tiles[ty * this.W + tx]; }
  solid(tx: number, ty: number) { return SOLID[this.tile(tx, ty)] === 1; }
  beatSolid(t: number) { return t === TI.BEAT_A ? this.beatOn === 0 : t === TI.BEAT_B ? this.beatOn === 1 : false; }
  oneWay(tx: number, ty: number) { const t = this.tile(tx, ty); return t === TI.ONEWAY || this.beatSolid(t); }
  boxSolid(x: number, y: number, w: number, h: number) {
    const x1 = Math.floor((x + w - 0.001) / TILE), y1 = Math.floor((y + h - 0.001) / TILE);
    for (let ty = Math.floor(y / TILE); ty <= y1; ty++) for (let tx = Math.floor(x / TILE); tx <= x1; tx++) if (this.solid(tx, ty)) return true;
    return false;
  }
  moveX(b: { x: number; y: number; w: number; h: number }, dx: number): boolean {
    if (!dx) return false;
    const nx = b.x + dx;
    const col = dx > 0 ? Math.floor((nx + b.w - 0.001) / TILE) : Math.floor(nx / TILE);
    const y1 = Math.floor((b.y + b.h - 0.001) / TILE);
    for (let ty = Math.floor(b.y / TILE); ty <= y1; ty++) if (this.solid(col, ty)) {
      const lim = dx > 0 ? col * TILE - b.w : (col + 1) * TILE;
      if (dx > 0 ? lim >= b.x - 0.01 : lim <= b.x + 0.01) { b.x = lim; return true; }
    }
    b.x = nx; return false;
  }
  moveY(b: { x: number; y: number; w: number; h: number }, dy: number, drop = false): 'floor' | 'ceil' | null {
    const ny = b.y + dy; const x0 = Math.floor(b.x / TILE), x1 = Math.floor((b.x + b.w - 0.001) / TILE);
    if (dy >= 0) {
      const row = Math.floor((ny + b.h) / TILE), prev = b.y + b.h;
      for (let ty = Math.floor((prev - 0.001) / TILE); ty <= row; ty++) for (let tx = x0; tx <= x1; tx++) {
        const top = ty * TILE;
        if (top >= prev - 0.02 && (this.solid(tx, ty) || !drop && this.oneWay(tx, ty))) { b.y = top - b.h; return 'floor'; }
      }
    } else {
      const row = Math.floor(ny / TILE);
      for (let tx = x0; tx <= x1; tx++) if (this.solid(tx, row)) { const lim = (row + 1) * TILE; if (lim <= b.y + 0.02) { b.y = lim; return 'ceil'; } }
    }
    b.y = ny; return null;
  }
  tileUnder(b: { x: number; y: number; w: number; h: number }) {
    const ty = Math.floor((b.y + b.h + 1) / TILE), c = this.tile(Math.floor((b.x + b.w / 2) / TILE), ty);
    if (SOLID[c] || c === TI.ONEWAY || this.beatSolid(c)) return c;
    return this.tile(Math.floor((b.x + b.w - 0.01) / TILE), ty) || this.tile(Math.floor(b.x / TILE), ty);
  }
  onlyOneWayBelow(b: { x: number; y: number; w: number; h: number }) {
    const ty = Math.floor((b.y + b.h + 1) / TILE); let one = false;
    for (let tx = Math.floor(b.x / TILE); tx <= Math.floor((b.x + b.w - 0.01) / TILE); tx++) { if (this.solid(tx, ty)) return false; if (this.oneWay(tx, ty)) one = true; }
    return one;
  }
  /** Distance to the first solid tile below, in pixels. */
  floorBelow(x: number, y: number): number { const tx = Math.floor(x / TILE); for (let ty = Math.floor(y / TILE); ty < this.H; ty++) if (this.solid(tx, ty)) return ty * TILE; return this.H * TILE; }
  isWater(x: number, y: number) { return y > this.tideY && !this.solid(Math.floor(x / TILE), Math.floor(y / TILE)) || this.tile(Math.floor(x / TILE), Math.floor(y / TILE)) === TI.WATER; }
  gravityAt(x: number) { return this.def.chunks[this.grid.chunkAt[Math.max(0, Math.min(this.W - 1, Math.floor(x / TILE)))]].moon ? P.lowGravity : 1; }

  // ---- player services ----
  landOnPlatform(p: Player) {
    for (const e of this.ents) {
      if (!e.platform || e.dead) continue;
      let s = e.surface(p.cx); if (s === null) s = e.surface(p.x + 2) ?? e.surface(p.x + p.w - 2);
      if (s === null) continue;
      if (p.prevFeet <= s - e.dy + 3 && p.feet >= s - 0.5 && p.feet < s + 20) {
        const sp = p.vy; p.y = s - p.h; p.vy = 0; p.onGround = true; p.groundTile = 0; p.ride = e; e.onLand(this, sp); return;
      }
    }
  }
  tryPipe(): boolean {
    const p = this.player;
    for (const e of this.ents) {
      const q = e as Ent & { dest?: { x: number; y: number } | null; isPipe?: boolean };
      if (q.isPipe && q.dest && Math.abs(e.cx - p.cx) < 14 && Math.abs(e.y - p.feet) < 3) { p.enterPipe(q.dest, e.cx, e.y); this.sfx('pipe'); return true; }
    }
    return false;
  }
  headHit(p: Player) {
    const ty = Math.floor((p.y - 2) / TILE); let best = -1, bd = 1e9;
    for (let tx = Math.floor(p.x / TILE); tx <= Math.floor((p.x + p.w - 0.01) / TILE); tx++) if (this.solid(tx, ty)) { const d = Math.abs(tx * TILE + 8 - p.cx); if (d < bd) { bd = d; best = tx; } }
    if (best < 0) return;
    const i = ty * this.W + best; const pr = this.prizes[i];
    this.sfx('block');
    // anything standing on the block gets bounced off
    for (const e of this.ents) if (e.enemy && !e.dead && Math.abs(e.feet - ty * TILE) < 3 && Math.abs(e.cx - (best * TILE + 8)) < 14) this.defeat(e);
    if (!pr || pr.state !== 'full') return;
    pr.bump = 0.16;
    if (pr.kind === 'rolls') { this.emit({ t: 'roll' }); this.sfx('roll'); this.rollPop(best * TILE + 8, ty * TILE - 4); if (--pr.n <= 0) { pr.state = 'used'; this.tiles[i] = TI.USED; } return; }
    if (pr.kind === 'bill') { pr.state = 'used'; this.tiles[i] = TI.USED; this.add(new Bill(best * TILE + 8, ty * TILE, true)); this.sfx('item'); return; }
    pr.state = 'out'; pr.t = 0; this.tiles[i] = TI.USED; this.sfx('item');
    this.add(new HoseItem(pr.kind, best * TILE + 8, ty * TILE, i, p.face));
  }
  rollPop(x: number, y: number) { this.popup('+1', x, y - 6, '#fff6d8'); }
  markSafe(p: Player) {
    if (this.boss) return;
    const ty = Math.floor((p.feet + 1) / TILE), a = Math.floor((p.x - 3) / TILE), b = Math.floor((p.x + p.w + 3) / TILE);
    for (let tx = a; tx <= b; tx++) if (!this.solid(tx, ty) || this.tile(tx, ty - 1) === TI.SPIKES) return;
    p.safeX = p.x; p.safeY = p.y;
  }
  /** The floor under the last safe spot can be gone (Zein buys it). Move to the nearest ground that is still there. */
  private solidSafe(p: Player) {
    const ty = Math.floor((p.safeY + p.h + 1) / TILE), ok = (x: number) => this.solid(Math.floor(x / TILE), ty) && this.solid(Math.floor((x + p.w - 1) / TILE), ty) && !this.boxSolid(x, p.safeY, p.w, p.h);
    const l = this.bounds?.l ?? 0, r = (this.bounds?.r ?? this.W * TILE) - p.w; if (ok(p.safeX)) return;
    for (let d = 8; d < 400; d += 8) for (const x of [p.safeX - d, p.safeX + d]) if (x > l + 4 && x < r - 4 && ok(x)) { p.safeX = x; return; }
  }
  countShots() { let n = 0; for (const e of this.ents) if (e instanceof Shot && !e.dead) n++; return n; }
  spawnShot(x: number, y: number, dir: number) { this.add(new Shot(x, y, dir)); }

  takeHose(kind: 'heart' | HoseId | 'gold') {
    const p = this.player;
    if (kind === 'heart') { if (p.hearts < p.maxHearts) p.hearts++; else p.hearts = p.maxHearts + 1; this.emit({ t: 'voice', id: 'short' }); this.popup('+1 \x01', p.cx, p.y - 8, '#ff6b7a'); }
    else if (kind === 'gold') { p.gold = P.goldTime; this.golds++; if (!this.def.keepMusic) this.emit({ t: 'music', id: 'gold' }); this.emit({ t: 'voice', id: 'short' }); this.popup('GOLDEN!', p.cx, p.y - 8, '#ffd84a'); }
    else { p.give(this, kind); this.popup(STORY.hoseNames[kind], p.cx, p.y - 8, '#ffffff'); }
    this.burst(p.cx, p.cy, ['#aee9ff', '#ffffff', '#4aa8ff'], 14, 110);
  }
  /** Regular enemy beaten: stomp, water, or golden touch. */
  defeat(e: Ent, how: 'stomp' | 'shot' | 'gold' = 'stomp') {
    if (e.dead) return;
    (e as Ent & { onDefeat?(w: World, how: string): void }).onDefeat?.(this, how); this.stats.kills++;
    if (!this.billDropped && !this.opts.noBills && this.rand() < RULES.enemyBillChance) { this.billDropped = true; this.add(new Bill(e.cx, e.y, false)); }
  }

  // ---- effects (skipped when headless) ----
  dust(x: number, y: number, n: number) { if (this.opts.headless) return; for (let i = 0; i < n; i++) this.part(x + (Math.random() - 0.5) * 12, y - 1, (Math.random() - 0.5) * 50, -Math.random() * 25, 0.35, '#d9d4e4', 2, 0); }
  splash(x: number, y: number, n: number, v = 90) { if (this.opts.headless) return; for (let i = 0; i < n; i++) this.part(x + (Math.random() - 0.5) * 10, y, (Math.random() - 0.5) * v, (Math.random() - 0.3) * v, 0.45, ['#4aa8ff', '#aee9ff', '#ffffff'][i % 3], 2, 300); }
  burst(x: number, y: number, cs: string[], n: number, v: number) { if (this.opts.headless) return; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = v * (0.4 + Math.random() * 0.6); this.part(x, y, Math.cos(a) * s, Math.sin(a) * s, 0.5, cs[i % cs.length], 2, 120); } }
  part(x: number, y: number, vx: number, vy: number, life: number, c: string, s: number, g: number) { if (this.opts.headless || this.parts.length > 260) return; this.parts.push({ x, y, vx, vy, life, max: life, c, s, g }); }
  popup(text: string, x: number, y: number, color = '#ffffff') { if (!this.opts.headless) this.popups.push({ text, x, y, t: 0, color }); }
  confetti() { for (let i = 0; i < 6; i++) this.part(this.cam.x + Math.random() * VIEW_W, this.cam.y - 4, (Math.random() - 0.5) * 40, 40 + Math.random() * 60, 2.4, ['#ff5d6c', '#ffd84a', '#6fe07a', '#4aa8ff', '#c89cf5'][i % 5], 3, 20); }

  // ---- camera ----
  private camTarget(): [number, number] {
    const p = this.player; const maxX = this.W * TILE - VIEW_W, maxY = this.H * TILE - VIEW_H;
    const who = this.cut?.lines.find(l => l.at)?.at; const x = this.camLock ?? (who ? (p.cx + who.cx) / 2 : p.cx + this.cam.look) - VIEW_W / 2; // both speakers in view
    let y = this.cam.y; const sy = p.cy - y;
    if (this.camLock !== null) y = this.lockY ?? maxY; else if (sy < 84) y = p.cy - 84; else if (sy > 138) y = p.cy - 138;
    return [Math.max(0, Math.min(maxX, x)), Math.max(0, Math.min(maxY, y))];
  }
  snapCamera() { this.cam.look = this.player.face * 36; this.cam.y = this.player.cy - 130; const [x, y] = this.camTarget(); this.cam.x = x; this.cam.y = y; }
  private moveCamera() {
    const p = this.player; const want = p.face * (30 + Math.min(26, Math.abs(p.vx) * 0.16));
    this.cam.look += Math.max(-1.8, Math.min(1.8, (want - this.cam.look) * 0.06));
    const [x, y] = this.camTarget();
    const mx = this.camLock !== null ? 4 : 8; this.cam.x += Math.max(-mx, Math.min(mx, (x - this.cam.x) * 0.2));
    this.cam.y += Math.max(-7, Math.min(7, (y - this.cam.y) * 0.25));
  }
  onScreen(e: { x: number; y: number; w: number; h: number }, m = 0) { return e.x + e.w > this.cam.x - m && e.x < this.cam.x + VIEW_W + m && e.y + e.h > this.cam.y - m && e.y < this.cam.y + VIEW_H + m; }

  private updateTide() {
    const td = this.def.tide; if (!td) return;
    const { v } = this.tidePhase(); const lo = (this.H - td.low) * TILE + 4, hi = (this.H - td.high) * TILE + 4;
    this.tideY = lo + (hi - lo) * v;
  }
  /** v: 0 low, 1 high. next: seconds until the water starts to move the other way. */
  tidePhase() {
    const L = 8, M = 3, C = (L + M) * 2, t = (this.frame * DT) % C; const s = (x: number) => x * x * (3 - 2 * x);
    if (t < L) return { v: 0, rising: true, next: L - t };
    if (t < L + M) return { v: s((t - L) / M), rising: true, next: 0 };
    if (t < 2 * L + M) return { v: 1, rising: false, next: 2 * L + M - t };
    return { v: 1 - s((t - 2 * L - M) / M), rising: false, next: 0 };
  }

  // ---- the step ----
  step(bits: number) {
    let pressed = bits & ~this.prevBits; this.prevBits = bits;
    if (this.dialog) {
      const d = this.dialog; d.t += DT; this.moveCamera(); // let the camera settle on whoever is talking

      if (pressed & BIT.swap) this.dialog = null;
      else if (pressed & (BIT.jump | BIT.attack)) { if (d.t * 60 < d.lines[d.i].text.length) d.t = 99; else if (++d.i >= d.lines.length) this.dialog = null; else { d.t = 0; this.sfx('move'); } }
      return;
    }
    if (this.cut) {
      const c = this.cut; c.t += DT; this.moveCamera(); this.player.animT += DT; for (const l of c.lines) if (l.at) l.at.t += DT;
      if (pressed & (BIT.swap | BIT.jump | BIT.attack)) this.cut = null; else if (c.t >= c.lines[c.i].dur) { c.t = 0; if (++c.i >= c.lines.length) this.cut = null; }
      return;
    }
    if (this.hitPause > 0) { this.hitPause--; this.acc |= pressed; return; }
    pressed |= this.acc; this.acc = 0;
    this.frame++; this.taps = pressed;
    if (this.completeT < 0) this.time += DT;
    this.updateTide();
    if (this.def.beat) {
      const per = this.def.beat, k = this.frame % per; const on = Math.floor(this.frame / per) % 2;
      if (on !== this.beatOn) { this.beatOn = on; this.sfx('swap', 0.7); } else if (k === per - 15 || k === per - 30) this.sfx('tick');
    }
    const p = this.player;
    for (let i = 0; i < this.ents.length; i++) {
      let e = this.ents[i]; if (!e.awake) { if (e.always) e.awake = true; else if (this.onScreen(e, 40)) e = this.ents[i] = wake(e); else continue; }
      e.dx = 0; e.dy = 0; e.pre(this);
    }
    p.step(this, bits, pressed);
    this.tileContacts();
    for (let i = 0; i < this.ents.length; i++) {
      const e = this.ents[i]; if (e.dead || !e.awake) continue;
      e.t += DT; e.update(this);
      if (e.dead || p.state !== 'play') continue;
      if (e.enemy) this.enemyContact(e); else if (overlap(p, e)) e.touch(this);
    }
    if (this.ents.some(e => e.dead)) this.ents = this.ents.filter(e => !e.dead);
    for (const k in this.prizes) {
      const pr = this.prizes[k]; if (pr.bump > 0) pr.bump -= DT;
      if (pr.state === 'out' && (pr.t += DT) >= RULES.hoseRefill) { pr.state = 'full'; this.tiles[k] = TI.PRIZE; }
    }
    if (this.def.crowd) { if (p.onGround) { this.combo = 0; this.crowd = Math.max(0, this.crowd - 0.35 * DT); } }
    if (p.state === 'play' && (p.y > this.H * TILE + 8 || this.killY !== null && p.y > this.killY || this.def.climb && p.y > p.safeY + 190 && this.floorBelow(p.cx, p.y) >= this.H * TILE)) {
      p.hurt(this, 0, true);
      if (p.state === 'play') { this.solidSafe(p); p.x = p.safeX; p.y = p.safeY; p.vx = p.vy = 0; p.ride = null; p.rope = null; p.onGround = true; this.snapCamera(); }
    }
    if (this.completeT >= 0) { this.completeT += DT; this.confetti(); if (this.completeT > 2.6 && this.completeT < 2.7) { this.completeT = 100; this.emit({ t: 'complete', bonus: this.bonus }); } }
    this.moveCamera();
    if (this.shakeT > 0) { this.shakeT -= DT; if (this.shakeT <= 0) this.shakeA = 0; }
    this.flash = Math.max(0, this.flash - DT);
    if (!this.opts.headless) this.updateFx();
  }
  private updateFx() {
    const p = this.player;
    if (p.gold > 0 && this.frame % 2 === 0) this.part(p.cx + (Math.random() - 0.5) * 18, p.y + Math.random() * p.h, -p.vx * 0.15, -20, 0.6, Math.random() < 0.5 ? '#ffe98a' : '#ffffff', 2, 0);
    for (const q of this.parts) { q.life -= DT; q.vy += q.g * DT; q.x += q.vx * DT; q.y += q.vy * DT; }
    this.parts = this.parts.filter(q => q.life > 0);
    for (const q of this.popups) { q.t += DT; q.y -= 22 * DT; }
    this.popups = this.popups.filter(q => q.t < 0.9);
  }
  private tileContacts() {
    const p = this.player; if (p.state !== 'play') return;
    const x0 = Math.floor(p.x / TILE), x1 = Math.floor((p.x + p.w - 0.01) / TILE), y0 = Math.floor(p.y / TILE), y1 = Math.floor((p.feet - 0.01) / TILE);
    let fake = false;
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      const t = this.tile(tx, ty);
      if (t === TI.ROLL) { this.tiles[ty * this.W + tx] = 0; this.emit({ t: 'roll' }); this.sfx('roll'); this.burst(tx * 16 + 8, ty * 16 + 8, ['#fff', '#ffe98a'], 4, 50); }
      else if (t === TI.SPIKES && p.feet > ty * TILE + 7 && p.x + p.w > tx * TILE + 3 && p.x < tx * TILE + 13) p.hurt(this, tx * TILE + 8 + p.vx * 0.01);
      else if (t === TI.FAKE) { fake = true; this.reveal(tx, ty); }
    }
    void fake;
  }
  private reveal(tx: number, ty: number) {
    const i = ty * this.W + tx; if (this.revealed.includes(i)) return;
    const q = [i]; const seen = new Set(this.revealed);
    while (q.length) { const k = q.pop()!; if (seen.has(k) || this.tiles[k] !== TI.FAKE) continue; seen.add(k); q.push(k - 1, k + 1, k - this.W, k + this.W); }
    this.revealed = [...seen]; this.secrets++; this.emit({ t: 'secret' }); this.emit({ t: 'voice', id: 'short' }); this.popup('SECRET!', this.player.cx, this.player.y - 10, '#c89cf5');
  }
  private enemyContact(e: Ent) {
    const p = this.player;
    if (!overlap(p, e.box)) return;
    const b = e.box;
    if (p.gold > 0) { e.golden(this); return; }
    if (!e.hurts) { e.touch(this); return; }
    const above = Math.min(p.prevFeet, p.feet) <= b.y + b.h * 0.5;
    if (p.vy > 0 && above && !p.onGround) {
      const r = e.stomp(this);
      if (r !== 'hurt') { this.bounce(e); return; }
    } else if (above && p.vy <= 0 && p.feet < b.y + b.h * 0.5) return;
    if (e.bump(this)) return;
    p.hurt(this, e.cx);
  }
  bounce(e: Ent) {
    const p = this.player; const high = !!(this.prevBits & BIT.jump);
    p.vy = -(high ? P.stompBounceHigh : P.stompBounce); p.jumping = false; p.jetReady = true; p.hoverLeft = P.hoverTime; p.squash = 0.2; p.ride = null; p.onGround = false; p.launch = 0.1; p.inv = Math.max(p.inv, 0.12);
    this.pause(4); this.shake(1, 0.08); this.sfx('stomp'); if (this.def.crowd) this.cheer(++this.combo); this.burst(e.box.x + e.box.w / 2, e.box.y, ['#ffd84a', '#ffffff'], 8, 120);
  }
  /** Main Event: each stomp in a row without landing is worth more. A full meter drops something nice. */
  private cheer(n: number) {
    this.crowd += n; if (n > 1) { this.popup(`x${n}`, this.player.cx, this.player.y - 16, '#ffd84a'); this.sfx('cheer', 0.6); }
    if (this.crowd < RULES.crowdFull) return;
    this.crowd = 0; this.sfx('cheer'); this.popup('THE CROWD GOES WILD!', this.player.cx, this.player.y - 28, '#ffd84a'); this.add(new HoseItem('heart', this.player.cx + this.player.face * 24, Math.max(this.cam.y + 40, this.player.y - 70), -1));
  }
  /** Ends a fight: camera and walls let go, the way forward opens. */
  openArena(ax: number) { this.boss = null; this.camLock = null; this.lockY = null; this.killY = null; this.grab = null; this.bounds = { l: ax, r: this.W * TILE }; }
  finish(bonus: number) {
    if (this.completeT >= 0) return;
    this.completeT = 0; this.bonus = bonus; const p = this.player; p.state = 'goal'; p.anim = 'cheer'; p.gold = 0; p.rope = null; p.vx = 0;
    this.sfx('flush'); this.emit({ t: 'music', id: 'victory' }); this.emit({ t: 'voice', id: 'full' }); this.shake(2, 0.5);
  }
}
