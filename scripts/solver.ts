// Plays levels with the real game simulation. Finds a hit-free input sequence through every checkpoint, iced capp and the goal.
import { World, type WorldOpts } from '../src/game/world';
import { deepClone } from '../src/game/clone';
import { BY_ID } from '../src/levels';
import { BIT } from '../src/engine/input';
import { Pipe, Capp, Checkpoint, Goal, Marko, LagPlat, Bill, Switch } from '../src/game/ents';
import { Paw } from '../src/game/bosses';
import { Arena } from '../src/game/arena';
import { FreeBidet, Order, Ingredient } from '../src/game/gimmicks';
import { TI, type Ent } from '../src/game/types';

const { left: Lf, right: R, down: D, jump: J, run: N, attack: A } = BIT;
export interface Route { level: string; bits: number[]; ok: boolean; reached: string[]; failed?: string; golds: number[]; time: number }
type Target = { name: string; x: number; y: number; done: (w: World) => boolean };

export function targets(w: World): Target[] {
  const t: Target[] = [];
  for (const e of w.ents) {
    if (e instanceof Capp) t.push({ name: 'capp' + e.i, x: e.cx, y: e.cy, done: q => q.capps[e.i] });
    if (e instanceof Checkpoint) t.push({ name: 'checkpoint' + e.i, x: e.cx, y: e.feet - 8, done: q => q.checkpoint >= e.i });
    if (e instanceof Goal) t.push({ name: 'goal', x: e.cx, y: e.feet - 8, done: q => q.completeT >= 0 });
  }
  for (const e of w.ents) if (e instanceof Bill) t.push({ name: 'bill', x: e.cx, y: e.cy, done: q => !q.ents.some(b => b instanceof Bill && b.hidden) });
  for (const e of w.ents) if (e instanceof Arena) t.push({ name: 'arena', x: e.x + 60, y: w.floorBelow(e.x + 60, 8) - 8, done: q => !!q.boss || q.camLock !== null || !q.ents.some(b => b instanceof Arena && b.x === e.x) });
  for (const e of w.ents) if (e instanceof FreeBidet) t.push({ name: 'bidet' + e.i, x: e.cx, y: e.cy - 16, done: q => q.freed.includes(e.i) });
  for (const e of w.ents) if (e instanceof Ingredient) { const o = e.find(w), i = o.seq.indexOf(e.kind); if (i >= 0) t.push({ name: `order${o.n}-${i}`, x: e.cx, y: e.cy, done: q => { const u = q.ents.find(b => b instanceof Order && b.n === e.order) as Order; return u.done || u.got > i; } }); }
  let sw = 0; for (const e of w.ents) if (e instanceof Switch) { const n = sw++; t.push({ name: 'switch' + n, x: e.cx - 48, y: e.cy, done: q => (q.ents.filter(b => b instanceof Switch) as Switch[])[n].on }); }
  // a section that needs a hose hands it out, so the route has to pick it up there
  for (const k in w.prizes) { const pr = w.prizes[k]; if (pr.kind === 'jet' || pr.kind === 'blast' || pr.kind === 'hover') { const x = (+k % w.W) * 16 + 8, y = Math.floor(+k / w.W) * 16 + 40; t.push({ name: `${pr.kind}@${+k % w.W}`, x, y, done: q => q.player.hose === pr.kind && q.player.cx > x - 80 }); } }
  return t;
}
/** Tile distance to a target through open space and pipes. */
function field(w: World, tx: number, ty: number): Float32Array {
  const d = new Float32Array(w.W * w.H).fill(1e6); const q: number[] = [ty * w.W + tx]; d[q[0]] = 0;
  const links = new Map<number, number[]>();
  for (const e of w.ents) if (e instanceof Pipe && e.dest) { const a = Math.floor(e.dest.y / 16 - 1) * w.W + Math.floor(e.dest.x / 16), b = Math.floor(e.y / 16 - 1) * w.W + Math.floor(e.cx / 16); for (const k of [0, -1]) links.set(a + k, [b, b - 1]); }
  for (let h = 0; h < q.length; h++) {
    const i = q[h], x = i % w.W, y = (i / w.W) | 0; const nd = d[i] + 1;
    const push = (k: number, c = nd) => { if (c < d[k]) { d[k] = c; q.push(k); } };
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= w.W || ny >= w.H) continue; const t = w.tile(nx, ny); if (w.solid(nx, ny) && t !== TI.GATE) continue; push(ny * w.W + nx, nd + (t === TI.GATE ? 6 : 0)); }
    for (const l of links.get(i) ?? []) push(l, nd + 2);
  }
  return d;
}
class Heap<T> { a: [number, T][] = []; push(k: number, v: T) { const a = this.a; a.push([k, v]); let i = a.length - 1; while (i) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } } pop(): T | undefined { const a = this.a; if (!a.length) return; const r = a[0][1], l = a.pop()!; if (a.length) { a[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= a.length) break; if (c + 1 < a.length && a[c + 1][0] < a[c][0]) c++; if (a[i][0] <= a[c][0]) break; [a[c], a[i]] = [a[i], a[c]]; i = c; } } return r; } get size() { return this.a.length; } }

interface Node { w: World; prev: Node | null; bits: number[]; f: number }
const near = (w: World) => w.ents.length;
void near;
function key(w: World) {
  const p = w.player; let dyn = 0; for (const e of w.ents) if (e instanceof LagPlat && Math.abs(e.cx - p.cx) < 200) dyn = dyn * 5 + e.i;
  const t = p.ride || p.rope || w.def.beat || w.def.tide || dyn || (w as World & { timed?: boolean }).timed ? (w.frame / 24) | 0 : (w.frame / 90) | 0;
  return `${(p.cx / 8) | 0},${(p.feet / 8) | 0},${Math.round(p.vx / 65)},${p.onGround ? 0 : Math.round(p.vy / 90) + 9},${p.jetReady ? 1 : 0}${p.rope ? 'r' : ''}${p.hose ?? ''}${p.state === 'pipe' ? 'p' : ''},${t}`;
}
function macros(w: World): number[][] {
  const p = w.player, M = 8; const out: number[][] = []; const seq = (b: number, first = b) => { const a = new Array(M).fill(b); a[0] = first; return a; };
  if (p.state !== 'play') return [seq(0)];
  const g = p.onGround || p.coyote > 0 || p.inWater || !!p.rope; const air2 = !g && p.hose === 'jet' && p.jetReady;
  for (const d of [R | N, Lf | N, 0, R]) { out.push(seq(d)); if (g || air2) out.push(seq(d | J, d)); if (!g) out.push(seq(d | J)); }
  if (p.onGround) out.push(seq(D, 0)); if (p.hose === 'blast' && p.onGround) { out.push(seq(A, 0)); out.push(seq(Lf | A, Lf)); out.push(seq(R | A, R)); }
  return out;
}
export interface SolveOpts { maxNodes?: number; /** Give up on one target after this long. */ seconds?: number; log?: boolean; world?: WorldOpts; allowHits?: boolean }

/** Bosses and the last stand: short random rollouts, always keeping the best plan found so far. */
export function fight(w: World, bits: number[], done: (w: World) => boolean, maxFrames = 60 * 150, log = false, tolerate = 0): World | null {
  let plan: number[][] = []; const start = w.frame; let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const M = 8, DEPTH = 9; const opts = [R | N, Lf | N, 0, R | N | J, Lf | N | J, J, R, Lf, R | J, Lf | J]; const hurtAt = w.player.hearts - tolerate;
  const score = (q: World, h0: number) => {
    if (q.grab) return q.grab.m * 900 + q.player.hearts * 10; const p = q.player; const b = q.ents.find(e => 'hp' in e && 'open' in e && 'hp' in e && !(e instanceof Marko && !e.duel)) as (Ent & { hp: number; open: boolean; st: string }) | undefined; let s = 0;
    s -= Math.max(0, h0 - p.hearts) * 4000; if (p.state === 'dead') s -= 1e5;
    if (b) { s -= b.hp * 1500; const dx = Math.abs(p.cx - b.cx); const mid = q.camLock! + 192;
      const paw = q.ents.find(e => e instanceof Paw && !e.cat && e.st === 'rest') as Paw | undefined;
      if ((b as Ent & { sprite?: string }).sprite === 'adam') { // Adam up on a ledge
        if (paw) { s -= p.ride === paw || p.feet < paw.y ? dx * 0.8 + Math.max(0, p.feet - (b.y - 6)) : Math.abs(p.cx - paw.cx) + 200; } else s -= Math.abs(p.cx - (b.cx < mid ? b.cx + 110 : b.cx - 110)) * 0.5; }
      else if (b.open) { const bb = b.box; s -= Math.abs(p.cx - bb.x - bb.w / 2) * 1.5; if (p.feet > bb.y + bb.h * 0.5) s -= 20; } else s -= Math.max(0, 110 - dx) * 0.8 + Math.abs(p.cx - mid) * 0.12; }
    else if (p.gold > 0) s += 50; else { const g = q.ents.filter(e => 'ready' in e); if (g.length) s -= Math.min(...g.map(e => Math.abs(e.cx - p.cx) + ((e as Ent & { ready: boolean }).ready ? 0 : 60))); }
    return s;
  };
  const run = (q: World, mac: number[]) => { for (const b of mac) q.step(b); };
  const mk = (b: number) => { const a = new Array(M).fill(b); if (b & J && rnd() < 0.6) a[0] = b & ~J; if (b & J && rnd() < 0.3) for (let i = 3; i < M; i++) a[i] = b & ~J; return a; };
  while (!done(w)) {
    if (w.frame - start > maxFrames || w.player.state === 'dead' || w.player.hearts < hurtAt) { if (log) console.log('  fight lost', w.frame - start, 'hearts', w.player.hearts, 'boss', w.boss); return null; }
    let best = -1e9, bp: number[][] = []; const cands: number[][][] = []; if (plan.length) cands.push([...plan, mk(0)]);
    for (let i = 0; i < 26; i++) { const c: number[][] = []; let b = opts[(rnd() * opts.length) | 0]; for (let k = 0; k < DEPTH; k++) { if (rnd() < 0.4) b = opts[(rnd() * opts.length) | 0]; c.push(mk(b)); } if (i < 8 && plan.length) for (let k = 0; k < 4 && k < plan.length; k++) c[k] = plan[k]; cands.push(c); }
    for (const c of cands) { const q = deepClone(w); const h0 = q.player.hearts; let s = 0, disc = 1; for (const m of c) { run(q, m); q.events = []; if (done(q)) { s += 5000; break; } if (q.player.state === 'dead') break; s += score(q, h0) * 0.1 * disc; disc *= 0.97; } s += score(q, h0); if (s > best) { best = s; bp = c; } }
    run(w, bp[0]); bits.push(...bp[0]); plan = bp.slice(1);
    for (const e of w.events) if (e.t === 'reunion') (w as World & { reunion?: boolean }).reunion = true; w.events = [];
  }
  return w;
}

export function solve(level: string, o: SolveOpts = {}): Route {
  const max = o.maxNodes ?? 60000, limit = o.seconds ?? Number(process.env.SECS ?? 12); let w = World.make(BY_ID[level], { headless: true, skipDialog: true, ...o.world });
  (w as World & { timed?: boolean }).timed = level === 'lagspike' || level === 'catdog' || level === 'depths' || ['tower', 'nightshift', 'fender', 'lunch', 'mainevent', 'groupchat'].includes(level);
  const bits: number[] = []; const reached: string[] = []; let todo = targets(w); const golds: number[] = []; let lastG = 0;
  // visit in the order the level presents them: by path distance from the start
  const d0 = field(w, Math.floor(w.player.cx / 16), Math.floor(w.player.cy / 16));
  // field() is measured from the start here, so pipes are followed backwards; fall back to x for those
  const ord = (t: Target) => { const v = d0[Math.floor(t.y / 16) * w.W + Math.floor(t.x / 16)]; return v < 1e5 ? v : 1e5 + t.x; };
  const hasPipes = w.ents.some(e => e instanceof Pipe && e.dest); todo.sort((a, b) => hasPipes ? a.x - b.x : ord(a) - ord(b));
  // ingredients go on in ticket order
  for (const n of new Set(todo.map(t => /^order(\d+)/.exec(t.name)?.[1]).filter(Boolean))) { const at = todo.flatMap((t, i) => t.name.startsWith(`order${n}-`) ? [i] : []); const its = at.map(i => todo[i]).sort((a, b) => a.name < b.name ? -1 : 1); at.forEach((i, k) => { todo[i] = its[k]; }); }
  /** Reached, on solid ground, and not about to be hit: otherwise the next leg could start from a hopeless spot. */
  const safe = (q: World) => { if (q.completeT >= 0) return true; const p = q.player; if (!p.onGround || p.ride || p.state !== 'play') return false; const c = deepClone(q), h = p.hearts; for (let i = 0; i < 40; i++) c.step(0); return c.player.hearts === h; };
  const fin = (ok: boolean, failed?: string): Route => ({ level, bits, ok, reached, failed, golds, time: w.time });
  const note = (q: World) => { if (q.golds > lastG) { lastG = q.golds; golds.push(q.time); } };
  while (todo.length) {
    const tg = todo[0]; if (tg.done(w)) { reached.push(tg.name); todo.shift(); continue; }
    if (w.boss) { if (process.env.NOFIGHT) { reached.push('boss'); return fin(true, 'fight skipped'); } const f = fight(w, bits, q => !q.boss && !q.bounds?.r === false && (q.camLock === null || (q as World & { reunion?: boolean }).reunion === true) || !q.boss && q.camLock === null, undefined, o.log); if (!f) return fin(false, 'boss'); w = f; w.events = []; continue; }
    const fd = field(w, Math.floor(tg.x / 16), Math.floor(tg.y / 16)); const hearts = w.player.hearts;
    const h = (q: World) => { const p = q.player; if (tg.done(q)) return p.onGround ? 0 : 20; if (p.state === 'pipe' && p.pipeTo) return fd[Math.floor(p.pipeTo.y / 16 - 1) * q.W + Math.floor(p.pipeTo.x / 16)] * 16 - 8; const x = Math.max(0, Math.min(q.W - 1, Math.floor(p.cx / 16))), y = Math.max(0, Math.min(q.H - 1, Math.floor((p.feet - 4) / 16))); const v = fd[y * q.W + x]; return (v < 1e5 ? v * 16 : 5000) + (v < 3 ? Math.hypot(p.cx - tg.x, p.cy - tg.y) : 0); };
    const open = new Heap<Node>(); const seen = new Set<string>(); const f0 = w.frame; open.push(h(w), { w, prev: null, bits: [], f: 0 }); let n = 0, found: Node | null = null; let bestH = 1e9, bestW = w; const t0 = Date.now();
    while (open.size && n < max && (n & 63 || Date.now() - t0 < limit * 1000)) {
      const nd = open.pop()!; n++; const hh = h(nd.w); if (hh < bestH) { bestH = hh; bestW = nd.w; }
      for (const m of macros(nd.w)) {
        const q = deepClone(nd.w); const used: number[] = [];
        for (const b of m) { q.step(b); used.push(b); if (q.completeT >= 0 || q.boss || q.player.hearts < hearts) break; }
        q.events = []; if (q.player.hearts < hearts || q.player.state === 'dead' || q.player.y > q.H * 16 - 6) continue;
        const nn = { w: q, prev: nd, bits: used, f: 0 }; if (tg.done(q) && safe(q) || q.boss) { found = nn; break; }
        const k = key(q); if (seen.has(k)) continue; seen.add(k); open.push(h(q) + (q.frame - f0) * 0.9 + (q.player.onGround ? 0 : 4), nn);
      }
      if (found) break;
    }
    if (!found) { const p = bestW.player; if (o.log) console.log(`  L${level} stuck before ${tg.name} at tile ${(p.cx / 16).toFixed(1)},${(p.feet / 16).toFixed(1)} (chunk "${w.def.chunks[w.grid.chunkAt[Math.floor(p.cx / 16)]].name}") nodes ${n}, target ${(tg.x / 16) | 0},${(tg.y / 16) | 0}`); return fin(false, tg.name); }
    const chain: number[][] = []; const worlds: World[] = []; for (let c: Node | null = found; c; c = c.prev) { chain.push(c.bits); worlds.push(c.w); } chain.reverse(); for (const q of worlds.reverse()) note(q); for (const c of chain) bits.push(...c); w = found.w;
    if (o.log) console.log(`  L${level} ${w.boss ? 'reached boss' : tg.name} nodes ${n} t=${w.time.toFixed(1)} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  }
  return fin(true);
}
void Marko;
