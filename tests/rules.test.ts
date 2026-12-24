import { describe, expect, it } from 'vitest';
import { P, DT, RULES } from '../src/config/tuning';
import { World } from '../src/game/world';
import type { LevelDef } from '../src/game/types';
import { bindKey, defaultBindings, findConflict, sanitizeBindings, ACTIONS } from '../src/engine/input';
import { Save, addLife, addRoll, loseLife, newRun, type Store } from '../src/engine/save';
import { VoiceRules } from '../src/engine/voice';
import { STORY } from '../src/config/story';
import { hasGlyph } from '../src/engine/font';
import { TRACKS } from '../src/engine/music';

const R = 2, L = 1, J = 8, RUN = 16, D = 4;
const room = (rows: string[], extra: Partial<LevelDef> = {}): World => World.make({ id: 'legday', theme: 'gym', height: rows.length, music: 'gym', chunks: [{ name: 't', rows }], ...extra }, { headless: true, skipDialog: true });
const open = (h = 14, w = 40) => [...Array(h - 2).fill('.'.repeat(w)), '#'.repeat(w), '#'.repeat(w)];
const put = (rows: string[], x: number, y: number, s: string) => { rows[y] = rows[y].slice(0, x) + s + rows[y].slice(x + s.length); return rows; };
const go = (w: World, bits: number, n: number) => { for (let i = 0; i < n; i++) w.step(bits); };

describe('movement and collision', () => {
  it('stands on the ground and stops at walls', () => {
    const w = room(put(put(put(open(), 2, 11, 'S'), 10, 11, '#'), 10, 10, '#')); go(w, 0, 10); expect(w.player.onGround).toBe(true); expect(w.player.feet).toBe(12 * 16);
    go(w, R | RUN, 120); expect(w.player.x + w.player.w).toBeCloseTo(160, 1);
  });
  it('full jump is about 68 px and takes 0.4 s to the top', () => {
    const w = room(put(open(), 2, 11, 'S')); go(w, 0, 5); const y = w.player.feet; let top = y, at = 0; for (let i = 1; i < 60; i++) { w.step(J); if (w.player.feet < top - 0.01) { top = w.player.feet; at = i; } }
    expect(y - top).toBeGreaterThan(65); expect(y - top).toBeLessThan(70); expect(at * DT).toBeCloseTo(0.4, 1);
  });
  it('releasing early makes a short hop', () => { const w = room(put(open(), 2, 11, 'S')); go(w, 0, 5); const y = w.player.feet; let top = y; for (let i = 0; i < 50; i++) { w.step(i < 4 ? J : 0); top = Math.min(top, w.player.feet); } expect(y - top).toBeLessThan(36); expect(y - top).toBeGreaterThan(8); });
  it('a run jump clears 4 tiles with room to spare and a walk jump clears about 4', () => {
    const dist = (b: number) => { const w = room(put(open(14, 80), 2, 11, 'S')); go(w, b, 60); const x = w.player.x; w.step(b | J); let n = 0; while (!w.player.onGround && n++ < 90) w.step(b | J); return w.player.x - x; };
    expect(dist(R | RUN)).toBeGreaterThan(5.5 * 16); expect(dist(R)).toBeGreaterThan(3.6 * 16);
  });
  it('coyote time: jumps just after leaving a ledge', () => {
    const rows = open(); rows[8] = '........................................'; put(rows, 2, 7, 'S'); put(rows, 0, 8, '######'); const w = room(rows); go(w, 0, 3); let n = 0; while (w.player.onGround && n++ < 200) w.step(R); go(w, R, 3); w.step(R | J); expect(w.player.vy).toBeLessThan(-200);
  });
  it('jump buffer: a press just before landing still jumps', () => { const w = room(put(open(), 2, 11, 'S')); go(w, 0, 3); w.player.y -= 40; w.player.onGround = false; w.player.coyote = 0; let n = 0; while (w.player.feet < 192 - 18 && n++ < 60) w.step(0); w.step(J); go(w, J, 7); expect(w.player.vy).toBeLessThan(0); });
  it('4 px corner correction slips past a ceiling edge', () => { const w = room(put(put(open(), 2, 11, 'S'), 3, 8, '#')); w.player.x = 48 - w.player.w + 3; go(w, 0, 2); go(w, J, 20); expect(w.player.feet).toBeLessThan(192 - 50); });
  it('drops through one-way platforms and lands on them from above', () => { const w = room(put(put(open(), 2, 8, 'S'), 1, 9, '====')); go(w, 0, 10); expect(w.player.feet).toBe(144); go(w, D, 20); expect(w.player.feet).toBeGreaterThan(150); });
  it('stomping bounces the player and beats Moe', () => { const w = room(put(put(open(), 6, 8, 'S'), 6, 11, 'm')); w.player.onGround = false; w.player.y = 90; go(w, 0, 40); expect(w.player.hearts).toBe(3); expect(w.stats.kills).toBe(1); });
  it('touching an enemy costs one heart, then protects for 1.5 s', () => { const w = room(put(put(open(), 2, 11, 'S'), 6, 11, 'm')); go(w, R, 60); expect(w.player.hearts).toBe(2); expect(w.player.inv).toBeGreaterThan(0); });
  it('a pit costs one heart and returns to safe ground', () => { const rows = open(); for (const y of [12, 13]) rows[y] = '######' + '.'.repeat(10) + '#'.repeat(24); put(rows, 2, 11, 'S'); const w = room(rows); go(w, 0, 10); for (let i = 0; i < 200 && w.player.hearts === 3; i++) w.step(R); expect(w.player.hearts).toBe(2); expect(w.player.feet).toBe(192); expect(w.player.x).toBeLessThan(96); });
  it('losing the last heart ends the life', () => { const w = room(put(open(), 2, 11, 'S')); w.player.hearts = 1; w.player.hurt(w, 0); expect(w.player.state).toBe('dead'); expect(w.events.some(e => e.t === 'died')).toBe(true); });
  it('hoses: one equipped, one in reserve, and a hit keeps both', () => { const w = room(put(open(), 2, 11, 'S')); w.takeHose('jet'); w.takeHose('blast'); expect([w.player.hose, w.player.reserve]).toEqual(['blast', 'jet']); w.player.hurt(w, 0); expect([w.player.hose, w.player.reserve]).toEqual(['blast', 'jet']); go(w, 0, 30); w.step(64); expect(w.player.hose).toBe('jet'); });
  it('golden hose lasts 10 s', () => { const w = room(put(open(), 2, 11, 'S')); w.takeHose('gold'); let n = 0; while (w.player.gold > 0) { w.step(0); n++; } expect(n * DT).toBeCloseTo(P.goldTime, 0); });
  it('lamp light keeps shades out', () => { const w = room(put(put(put(open(), 8, 11, 'S'), 9, 11, 'l'), 20, 11, 'x')); go(w, 0, 900); expect(w.player.hearts).toBe(3); });
});

describe('remapping', () => {
  it('finds conflicts and swaps', () => { const b = defaultBindings(); expect(findConflict(b, 'KeyJ', 'jump', 0)).toEqual({ action: 'attack', slot: 0 }); const n = bindKey(b, 'jump', 0, 'KeyJ', true); expect(n.jump[0]).toBe('KeyJ'); expect(n.attack[0]).toBe('Space'); expect(b.jump[0]).toBe('Space'); });
  it('does nothing on conflict without a swap', () => { const b = defaultBindings(); expect(bindKey(b, 'jump', 0, 'KeyJ', false)).toEqual(b); });
  it('repairs broken saved bindings', () => { const s = sanitizeBindings({ jump: 5, pause: ['', ''], left: ['KeyQ', 'KeyE'] }); expect(s.jump[0]).toBe('Space'); expect(s.pause[0]).toBe('Escape'); expect(s.left).toEqual(['KeyQ', 'KeyE']); for (const a of ACTIONS) expect(s[a].some(Boolean)).toBe(true); });
});

const mem = (): Store & { d: Record<string, string> } => { const d: Record<string, string> = {}; return { d, getItem: k => d[k] ?? null, setItem: (k, v) => { d[k] = v; }, removeItem: k => { delete d[k]; } }; };
describe('saves, lives and the full reset', () => {
  it('saves and loads a run', () => { const m = mem(), s = new Save(m); s.run = newRun(); s.run.lives = 3; s.run.unlocked = 'depths'; s.run.hose = 'jet'; s.saveRun(); const t = new Save(m); expect(t.run).toEqual(s.run); });
  it('survives blocked or broken storage', () => { const bad: Store = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); }, removeItem() { throw new Error('blocked'); } }; const s = new Save(bad); s.run = newRun(); s.saveRun(); s.saveSettings(); s.deleteRun(); expect(s.settings.master).toBe(8); const m = mem(); m.setItem('flushhour.run', '{oops'); m.setItem('flushhour.settings', '{"music":"loud","speed":80}'); const t = new Save(m); expect(t.run).toBeNull(); expect(t.settings.music).toBe(6); expect(t.settings.speed).toBe(80); });
  it('a run saved by the first release stays in the same level, by id', () => {
    const m = mem(); const old = { lives: 3, rolls: 41, unlocked: 6, hose: 'jet', reserve: null, capps: Array.from({ length: 10 }, (_, i) => [i < 5, false, i === 5]), bills: Array.from({ length: 10 }, (_, i) => i === 1), checkpoint: { level: 6, index: 1, time: 33.5, capps: [false, false, true] }, seenIntro: true };
    m.setItem('flushhour.run', JSON.stringify(old)); m.setItem('flushhour.records', JSON.stringify({ furthest: 8, best: [40, null, 50, null, null, null, null, null, null, 99], cappsEver: old.capps, beaten: true, playAsViolet: true, goldToggle: false, ghosts: Array(10).fill(null) }));
    const s = new Save(m), r = s.run!; expect(r.unlocked).toBe('catdog'); expect(r.checkpoint).toEqual({ level: 'catdog', index: 1, time: 33.5, capps: [false, false, true] }); expect([r.lives, r.rolls, r.hose]).toEqual([3, 41, 'jet']);
    expect(r.cleared).toEqual({ legday: true, splash: true, sockhop: true, depths: true, stretch: true }); expect(r.capps.catdog).toEqual([false, false, true]); expect(r.capps.legday[0]).toBe(true); expect(r.bills.splash).toBe(true);
    expect(s.records.furthest).toBe('lagspike'); expect(s.records.best).toEqual({ legday: 40, sockhop: 50 }); expect(s.records.beaten).toBe(true); expect(s.totalCapps).toBe(6); s.saveRun(); expect(new Save(m).run).toEqual(r);
  });
  it('starts with 5 lives, caps at 9, and 100 rolls give one', () => { const r = newRun(); expect(r.lives).toBe(5); for (let i = 0; i < 20; i++) addLife(r); expect(r.lives).toBe(9); r.lives = 5; let ups = 0; for (let i = 0; i < 100; i++) if (addRoll(r)) ups++; expect([ups, r.lives, r.rolls]).toEqual([1, 6, 0]); });
  it('losing a life drops the equipped hose but keeps the reserve', () => { const r = newRun(); r.hose = 'jet'; r.reserve = 'hover'; expect(loseLife(r, false)).toBe('retry'); expect([r.hose, r.reserve, r.lives]).toEqual([null, 'hover', 4]); });
  it('the fifth lost life resets the run, while settings and records stay', () => {
    const m = mem(), s = new Save(m); s.settings.music = 2; s.saveSettings(); s.records.furthest = 'woods'; s.records.best.legday = 50; s.saveRecords(); s.run = newRun(); s.run.unlocked = 'woods'; s.saveRun(); const out = Array.from({ length: 5 }, () => loseLife(s.run!, false)); expect(out).toEqual(['retry', 'retry', 'retry', 'retry', 'reset']); s.deleteRun();
    const t = new Save(m); expect(t.run).toBeNull(); expect(t.settings.music).toBe(2); expect(t.records.furthest).toBe('woods'); expect(t.records.best.legday).toBe(50);
  });
  it('infinite lives never runs out', () => { const r = newRun(); for (let i = 0; i < 20; i++) expect(loseLife(r, true)).toBe('retry'); expect(r.lives).toBe(5); });
});

describe('voice line priority', () => {
  const v = () => new VoiceRules({ short: 1, full: 6 });
  it('short has a 4 s cooldown and chimes instead', () => { const r = v(); expect(r.request('short', 0)).toBe('play'); expect(r.request('short', 2)).toBe('chime'); expect(r.request('short', RULES.voiceCooldown)).toBe('play'); });
  it('full interrupts short, short never interrupts full', () => { const r = v(); r.request('short', 0); expect(r.request('full', 0.3)).toBe('play'); expect(r.current(1)).toBe('full'); expect(r.request('short', 5)).toBe('chime'); });
  it('boss win plus level clear plays once', () => { const r = v(); expect(r.request('full', 0)).toBe('play'); expect(r.request('full', 3)).toBe('none'); expect(r.request('full', 9)).toBe('none'); expect(r.request('full', 60)).toBe('play'); });
});

describe('content', () => {
  it('has the exact required texts', () => { expect(STORY.card).toBe('For the $5 Club, thanks for the year of laughs and for helping me use all my tokens'); expect(STORY.outOfLives).toBe('Sorry my internet cut out'); expect(STORY.finalLine).toBe('$5 Club, 2026'); });
  it('every character in story.ts exists in the pixel font', () => { const bad = new Set<string>(); const walk = (x: unknown): void => { if (typeof x === 'string') { for (const c of x) if (!hasGlyph(c) && !'{}'.includes(c)) bad.add(c); } else if (x && typeof x === 'object') Object.values(x).forEach(walk); }; walk(STORY); expect([...bad]).toEqual([]); });
  it('music loops line up: every channel is a whole number of bars', () => { for (const [id, t] of Object.entries(TRACKS)) for (const c of t.channels) { expect(c.notes.length % 16, id).toBe(0); expect(t.channels[0].notes.length % c.notes.length, id + ' ' + c.kind).toBe(0); } });
});
void L;
