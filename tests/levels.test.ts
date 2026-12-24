// The level checker. It replays recorded, hit-free routes through the real physics, so it only passes if every goal,
// checkpoint, iced capp and hidden bill can be reached with the hoses that level hands out.
// Changed a level or a physics number? Run `npm run solve` to find new routes.
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BY_ID, LEVELS, place } from '../src/levels';
import { World, buildGrid } from '../src/game/world';
import { P } from '../src/config/tuning';
import { GoldSpot, Goal, Checkpoint, Capp, Bill, Moe, Marko, Bat, Crawler, Brute, Rooch, Lamp } from '../src/game/ents';
import { Zein } from '../src/game/bosses2';
import { FreeBidet, Ingredient, Order } from '../src/game/gimmicks';
const BOSS_END = ['sockhop', 'catdog', 'jackson', 'tower', 'nightshift', 'fender', 'mainevent'];
import { TI } from '../src/game/types';
import { STORY } from '../src/config/story';

const load = (n: string) => { const f = `tests/routes/${n}.json`; if (!existsSync(f)) throw new Error(`missing ${f}: run npm run solve`); return JSON.parse(readFileSync(f, 'utf8')) as { rle: number[]; golds?: number[] }; };
const play = (w: World, rle: number[]) => { const got = new Set<string>(); for (let i = 0; i < rle.length; i += 2) for (let k = 0; k < rle[i + 1]; k++) { w.step(rle[i]); for (const e of w.events) got.add(e.t === 'capp' || e.t === 'checkpoint' ? e.t + e.i : e.t); w.events = []; } return got; };
const make = (l: string, o = {}) => World.make(BY_ID[l], { headless: true, skipDialog: true, ...o });
const has = <T>(w: World, c: abstract new (...a: never[]) => T) => w.ents.filter(e => e instanceof c) as T[];

describe.each(LEVELS.map(d => [place(d.id), STORY.levelNames[d.id], d] as const))('level %i %s', (_l, _n, def) => {
  const l = def.id; const w = make(l), g = buildGrid(def);
  it('has the required pieces', () => { expect(g.W).toBeGreaterThanOrEqual(180); expect(g.W).toBeLessThanOrEqual(260); expect(has(w, Checkpoint)).toHaveLength(l === 'groupchat' ? 5 : 2); expect(has(w, Capp)).toHaveLength(3); expect(has(w, Rooch).length).toBeGreaterThan(0); if (l !== 'tower') expect(has(w, Goal)).toHaveLength(1); expect([...g.tiles].some(t => t === TI.FAKE)).toBe(true); for (const r of has(w, Rooch)) expect(STORY.tips[r.tip], r.tip).toBeTruthy(); });
  it('no enemy starts inside a wall or without support', () => {
    for (const e of w.ents) { if (!e.enemy) continue; expect(w.boxSolid(e.box.x, e.box.y, e.box.w, e.box.h - 0.1), `${e.constructor.name} at tile ${e.cx / 16} is inside a wall`).toBe(false);
      if (e instanceof Moe || e instanceof Marko || e instanceof Crawler || e instanceof Brute) { const ty = Math.floor((e.feet + 1) / 16); expect(w.solid(Math.floor(e.cx / 16), ty) || w.oneWay(Math.floor(e.cx / 16), ty), `${e.constructor.name} at tile ${e.cx / 16} floats`).toBe(true); } void Bat; }
    for (const e of w.ents) if (e instanceof Checkpoint || e instanceof Rooch || e instanceof Goal || e instanceof Lamp) expect(w.solid(Math.floor(e.cx / 16), Math.floor((e.feet + 1) / 16)), `${e.constructor.name} at tile ${e.cx / 16} floats`).toBe(true);
  });
  it('can be finished without a hit, collecting everything', () => {
    const q = make(l); const bill = has(q, Bill).length > 0; const got = play(q, load('level-' + l).rle);
    for (const k of ['capp0', 'capp1', 'capp2', 'checkpoint0', 'checkpoint1', ...(bill ? ['bill'] : [])]) expect(got.has(k), k).toBe(true);
    expect(q.stats.kills).toBeGreaterThanOrEqual(0); expect(q.player.hearts).toBeGreaterThanOrEqual(3); if (l === 'tower') expect(q.freed).toHaveLength(5); if (BOSS_END.includes(l)) expect(q.boss).toBeTruthy(); else expect(q.completeT).toBeGreaterThanOrEqual(0);
  });
});

describe('bosses can be beaten with 3 hearts, no hose, stomps only', () => {
  it.each([['sockhop', 1], ['catdog', 1], ['jackson', 1], ['nightshift', 1], ['fender', 1], ['mainevent', 1], ['tower', 1], ['tower', 11], ['tower', 12]] as [string, number][])('%s from checkpoint %i', (l, cp) => { const w = make(l, { checkpoint: cp, noBills: true }); const got = play(w, load(`boss-${l}-${cp}`).rle); expect(w.player.hearts).toBeGreaterThan(0); expect(got.has('died')).toBe(false); if (l === 'tower') expect(has(w, Zein)[0].hp).toBe(0); else expect(w.boss).toBeNull(); });
});

describe('Jackson Park golden chain', () => {
  const w = make('jackson'); const spots = has(w, GoldSpot).filter(s => s.x < 230 * 16).map(s => s.cx);
  it('every stand is 1 to 2 s inside the 10 s window, at run speed and at golden speed', () => { expect(spots.length).toBe(4); for (let i = 1; i < spots.length; i++) for (const v of [P.run, P.run * P.goldSpeed]) { const spare = P.goldTime - (spots[i] - spots[i - 1]) / v; expect(spare).toBeGreaterThanOrEqual(0.9); expect(spare).toBeLessThanOrEqual(2.1); } });
  it('holds in real play: running and jumping from stand to stand keeps gold the whole way', () => {
    // A simple runner: hold right and run, jump at walls and gaps. No planning.
    const q = make('jackson'); let lost = 0; const picks: number[] = []; let n = 0;
    for (let f = 0; f < 60 * 60 && q.golds < 4; f++) { const p = q.player; const ty = Math.floor((p.feet + 4) / 16), tx = Math.floor((p.x + p.w + 14) / 16); const gap = p.onGround && !q.solid(tx, ty) && !q.solid(tx, ty + 1) && !q.solid(tx, ty + 2); const wall = q.solid(tx, ty - 1) || q.tile(tx, ty - 1) === TI.FAKE; q.step(2 | 16 | (gap || wall || !p.onGround && p.vy < 0 ? 8 : 0)); q.events = []; if (q.golds > n) { n = q.golds; picks.push(q.time); } if (n && p.gold <= 0) lost++; }
    expect(q.golds).toBe(4); expect(lost).toBe(0); expect(q.player.hearts).toBe(3); for (let i = 1; i < picks.length; i++) { expect(picks[i] - picks[i - 1]).toBeLessThan(9.2); }
  });
  it('a missed stand comes back', () => { const q = make('jackson'); const s = has(q, GoldSpot)[0]; q.player.x = s.x; q.player.y = s.y; for (let i = 0; i < 30; i++) q.step(0); expect(q.golds).toBe(1); q.player.x = 16; for (let i = 0; i < 60 * 13; i++) q.step(0); expect((q.ents.find(e => e instanceof GoldSpot) as GoldSpot).ready).toBe(true); });
});

describe('expansion rules', () => {
  const idle = (w: World, n: number, b = 0) => { for (let i = 0; i < n; i++) w.step(b); };
  /** Steps until Arsh has hold of the hero. */
  const grabbed = (o = {}) => { const w = make('mainevent', { checkpoint: 1, noBills: true, ...o }); for (let i = 0; i < 700 && !w.boss; i++) w.step(2); for (let i = 0; i < 2400 && !w.grab; i++) w.step(0); expect(w.grab).toBeTruthy(); return w; };
  it('a grapple breaks at 4 taps a second', () => { const w = grabbed(); const h = w.player.hearts; for (let i = 0; i < 260 && w.grab; i++) w.step(i % 15 < 5 ? 8 : 0); expect(w.grab).toBeNull(); expect(w.player.hearts).toBe(h); idle(w, 20); expect(w.boss!.hp).toBe(3); });
  it('a grapple breaks by holding when the assist is on, and not when it is off', () => { for (const on of [true, false]) { const w = grabbed({ holdGrab: on }); const h = w.player.hearts; for (let i = 0; i < 300 && w.grab; i++) w.step(8); expect(w.grab).toBeNull(); expect(w.player.hearts).toBe(on ? h : h - 1); } });
  it('losing a grapple costs one heart and gives control back', () => { const w = grabbed(); const h = w.player.hearts; idle(w, 240); expect(w.grab).toBeNull(); expect(w.player.hearts).toBeLessThan(h); expect(w.player.state).not.toBe('held'); });
  it('orders can never get stuck: a knocked-off ingredient is back on the map, and any mess can be finished', () => {
    const w = make('lunch'); const orders = has(w, Order), all = has(w, Ingredient); expect(orders).toHaveLength(3);
    for (const o of orders) { const its = all.filter(i => i.order === o.n); for (const k of o.seq) expect(its.some(i => i.kind === k), k).toBe(true); let r = 5; for (let i = 0; i < 200 && !o.done; i++) { r = (r * 48271) % 2147483647; const free = its.filter(q => !o.has(q.kind)); const it = i < 60 ? free[r % free.length] : free.find(q => q.kind === o.seq[o.got])!; expect(it, 'an ingredient is always available').toBeTruthy(); if (i < 60 && o.got === o.seq.length - 1) { const wrong = free.find(q => q.kind !== o.seq[o.got]); if (wrong) { o.offer(w, wrong.kind); expect(o.has(o.seq[o.got])).toBe(false); continue; } } o.offer(w, it.kind); } expect(o.done).toBe(true); }
    expect([...w.tiles].some(t => t === TI.GATE)).toBe(false);
  });
  it('SOLD floors always leave ground under the hero and at least half the arena', () => {
    const w = make('tower', { checkpoint: 11, noBills: true, god: true }); for (let i = 0; i < 700 && !w.boss; i++) w.step(2); const l = w.camLock! / 16, ty = Math.round((w.lockY! + 216 - 48) / 16); let gone = 0;
    for (let f = 0; f < 60 * 60; f++) { w.step((f >> 6) % 3 === 0 ? 2 : (f >> 6) % 3 === 1 ? 4 * 0 + 1 : 0); let n = 0; for (let x = 0; x < 24; x++) if (w.solid(l + x, ty)) n++; expect(n).toBeGreaterThanOrEqual(12); gone = Math.max(gone, 24 - n); } expect(gone).toBeGreaterThan(0);
  });
  it('the guaranteed $5 bill is at the start, collectable, and separate from the hidden one', () => { const w = make('nightshift', { startBill: true }); let gift = false; for (let i = 0; i < 160; i++) { w.step(2); for (const e of w.events) if (e.t === 'bill' && e.gift) gift = true; w.events = []; } expect(gift).toBe(true); });
  it('Marko asks his question once, both stand still, and it can be skipped', () => { const w = World.make(BY_ID.stretch, { headless: true, checkpoint: 1 }); let f = 0; while (!w.cut && f++ < 400) w.step(2); expect(w.cut!.lines[0].text).toBe('Does your mom know?'); expect(w.cut!.lines[0].dur).toBe(1.5); const x = w.player.x, h = w.player.hearts; let n = 0; while (w.cut && n++ < 400) w.step(2); expect(w.player.x).toBe(x); expect(w.player.hearts).toBe(h); expect(n).toBeGreaterThan(120); expect(n).toBeLessThan(160); const q = World.make(BY_ID.stretch, { headless: true, checkpoint: 1, seenCut: true }); f = 0; while (!q.cut && f++ < 400) q.step(2); q.step(0); q.step(8); expect(q.cut).toBeNull(); });
  it('no golden hose before Jackson Park', () => { for (const d of LEVELS) if (place(d.id) < place('jackson')) { const w = make(d.id); expect(has(w, GoldSpot)).toHaveLength(0); expect(Object.values(w.prizes).some(p => p.kind === 'gold')).toBe(false); } });
  it('has five bidets to free in the tower', () => { expect(has(make('tower'), FreeBidet).map(b => b.i).sort()).toEqual([0, 1, 2, 3, 4]); });
});
