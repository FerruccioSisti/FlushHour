import { test, expect, route, startLevel } from './util';
import type { Page } from '@playwright/test';
import { ORDER } from '../../src/levels/order';
/** What should be playing, level by level, and in each fight. */
const LEVEL: Record<string, string> = { legday: 'gym', splash: 'moe', sockhop: 'party', depths: 'pipes', stretch: 'marko', nightshift: 'night', catdog: 'adam', fender: 'gym', lunch: 'lunch', woods: 'woods', mainevent: 'arena', lagspike: 'server', jackson: 'jackson', groupchat: 'club', tower: 'zein' };
const FIGHT: [string, string, string][] = [['boss-sockhop-1', 'sockhop', 'boss'], ['boss-nightshift-1', 'nightshift', 'night'], ['boss-catdog-1', 'catdog', 'adam'], ['boss-fender-1', 'fender', 'boss'], ['boss-mainevent-1', 'mainevent', 'arena'], ['boss-jackson-1', 'jackson', 'jackson'], ['boss-tower-1', 'tower', 'zein']];
const ready = async (p: Page) => { await p.waitForFunction(() => (window as any).__fh.app.top.t > 1.05); await p.keyboard.press('Space', { delay: 50 }); await p.waitForFunction(() => (window as any).__fh.app.audio.status.songsLoaded === 7, null, { timeout: 20000 }); };
/** Steps the game, noting each change of track, how often a recording was started, and what played during a fight and while golden. */
const listen = (p: Page, n: number) => p.evaluate(n => {
  const { app } = (window as any).__fh, a = app.audio, s = app.top; const heard: string[] = [], fight = new Set<string>(), gold = new Set<string>(); let starts = 0, src = a.songSrc;
  const note = () => { const t = String(a.currentTrack); if (heard[heard.length - 1] !== t) heard.push(t); if (a.songSrc !== src) { src = a.songSrc; if (src) starts++; } };
  note(); for (let i = 0; i < n && app.top === s; i++) { app.step(); note(); const w = s.world; if (app.top !== s || !w) break; if (w.boss) fight.add(String(a.currentTrack)); if (w.player.gold > 0) gold.add(String(a.currentTrack)); }
  return { heard, starts, fight: [...fight], gold: [...gold], golds: s.world?.golds };
}, n);

test('every level starts with its own song', async ({ game }) => {
  await ready(game); expect(Object.keys(LEVEL).sort()).toEqual([...ORDER].sort());
  for (const l of ORDER) { await startLevel(game, l, []); expect((await listen(game, 30)).heard, l).toEqual([LEVEL[l]]); }
});
for (const [file, level, song] of FIGHT) test(`fight music: ${level}`, async ({ game }) => {
  await ready(game); const bits = route(file); await startLevel(game, level, bits, 1); const r = await listen(game, bits.length); /* Silence is right once Zein is beaten, until the ending starts. */ expect(r.fight.filter(t => level !== 'tower' || t !== 'null')).toEqual([song]); expect(r.heard[r.heard.length - 1]).toBe(level === 'tower' ? 'null' : LEVEL[level]);
  if (['catdog', 'jackson', 'tower'].includes(level)) { expect(r.starts, 'the song never restarts').toBe(0); expect(r.heard.filter(t => t !== 'null')).toEqual([song]); }
  if (level === 'jackson' || level === 'tower') { expect(r.golds).toBeGreaterThan(0); expect(r.gold).toEqual([song]); }
});
test('songs run unbroken through Stretch Goals, Jackson Park, the tower climb and the rematches', async ({ game }) => {
  await ready(game);
  for (const l of ['stretch', 'jackson', 'tower', 'groupchat']) { const bits = route('level-' + l); await startLevel(game, l, bits); const r = await listen(game, bits.length); expect(r.heard.filter(t => t !== 'victory'), l).toEqual([LEVEL[l]]); expect(r.starts, l).toBe(0); if (l === 'jackson') { expect(r.golds).toBeGreaterThanOrEqual(3); expect(r.gold).toEqual(['jackson']); } }
});
test('gold keeps the level song in Jackson Park and Zein Tower, switches it elsewhere, and always warns near the end', async ({ game }) => {
  await ready(game);
  for (const [l, want] of [['legday', ['gym', 'gold', 'gym']], ['jackson', ['jackson']], ['tower', ['zein']]] as const) {
    const r = await game.evaluate(l => { // one call, so the page's own frames can't slip in between
      const f = (window as any).__fh, app = f.app, a = app.audio; const s = new f.PlayScene(app, l, 'practice', -1, 0, { skipDialog: true, god: true }); app.go(s); const w = s.world, heard = [a.currentTrack]; let warns = 0, early = 0; const real = a.sfx; a.sfx = (id: string, ...x: unknown[]) => { if (id === 'goldwarn') { warns++; if (w.player.gold > 2) early++; } return real.call(a, id, ...x); };
      w.takeHose('gold'); for (let i = 0; i < 660; i++) { app.step(); if (heard[heard.length - 1] !== a.currentTrack) heard.push(a.currentTrack); } a.sfx = real; return { heard, warned: warns >= 6, early, over: w.player.gold === 0 };
    }, l);
    expect(r, l).toEqual({ heard: want, warned: true, early: 0, over: true });
  }
});
test('the opening scene of Jackson Park leads into the level without a restart', async ({ game }) => {
  await ready(game);
  const r = await game.evaluate(() => { const f = (window as any).__fh, a = f.app; f.app.go(new f.CutsceneScene(a, f.scenes.jacksonIntro, () => a.go(new f.PlayScene(a, 'jackson', 'practice')))); a.step(); const src = a.audio.songSrc, t = a.audio.currentTrack; a.top.skip(); a.step(); return { t, now: a.audio.currentTrack, same: !!src && a.audio.songSrc === src }; });
  expect(r).toEqual({ t: 'jackson', now: 'jackson', same: true });
});
test('the ending changes song at the $5 bill and carries it into the credits; card and title share one too', async ({ game }) => {
  const card = await game.evaluate(() => (window as any).__fh.app.audio.currentTrack); expect(card).toBe('club'); await ready(game); expect(await game.evaluate(() => (window as any).__fh.app.audio.currentTrack)).toBe('club');
  const r = await game.evaluate(() => {
    const f = (window as any).__fh, app = f.app, a = app.audio; const s = new f.CutsceneScene(app, f.scenes.ending, null); app.go(s); const heard: string[] = []; let src: unknown = null, atHandover = false;
    for (let i = 0; i < 20000 && app.top === s; i++) { app.input.script = i % 20 ? 0 : 8; app.step(); const t = a.currentTrack; if (heard[heard.length - 1] !== t) { heard.push(t); if (t === 'clubboss') { src = a.songSrc; atHandover = s.actors.some((q: any) => q.id === 'extra_life' && q.hidden); } } } app.input.script = null; for (let i = 0; i < 60; i++) app.step();
    return { heard, atHandover, credits: app.top instanceof f.CreditsScene, now: a.currentTrack, same: !!src && a.songSrc === src };
  });
  expect(r).toEqual({ heard: ['map', 'clubboss'], atHandover: true, credits: true, now: 'clubboss', same: true });
});
test('dying never leaves the wrong song on, golden or in a fight, and running out of lives cuts all sound', async ({ game }) => {
  await ready(game);
  for (const [l, song, cp, gold] of [['legday', 'gym', -1, true], ['jackson', 'jackson', -1, true], ['sockhop', 'party', 1, false], ['catdog', 'adam', 1, false], ['tower', 'zein', 11, true]] as const) {
    const t = await game.evaluate(([l, cp, gold]) => { const f = (window as any).__fh, app = f.app; const s = new f.PlayScene(app, l, 'practice', cp, 0, { skipDialog: true }); app.go(s); if (cp > 0) { app.input.script = 2; for (let i = 0; i < 900 && !s.world.boss; i++) app.step(); app.input.script = null; } if (gold) { s.world.takeHose('gold'); app.step(); } const w = s.world, p = w.player; p.gold = 0; p.inv = 0; p.hearts = 1; p.hurt(w, 0); for (let i = 0; i < 200 && s.world === w; i++) app.step(); const respawned = s.world !== w; for (let i = 0; i < 20; i++) app.step(); return [respawned, app.audio.currentTrack]; }, [l, cp, gold] as const);
    expect(t, l).toEqual([true, song]);
  }
  const r = await game.evaluate(async () => { const f = (window as any).__fh, app = f.app, a = app.audio; app.save.run = { ...f.newRun(), lives: 1 }; app.go(new f.PlayScene(app, 'jackson', 'run')); const p = app.top.world.player; p.hearts = 1; p.hurt(app.top.world, 0); for (let i = 0; i < 200 && !(app.top instanceof f.InternetScene); i++) app.step(); await new Promise(q => setTimeout(q, 150)); return { scene: app.top instanceof f.InternetScene, track: a.currentTrack, src: a.songSrc, gain: a.master.gain.value }; });
  expect(r).toEqual({ scene: true, track: null, src: null, gain: 0 });
});
test('a song that will not decode falls back to a synth track', async ({ game }) => {
  await ready(game); const r = await game.evaluate(async () => { const a = (window as any).__fh.app.audio; const out: string[] = []; for (const id of ['club', 'clubboss', 'moe', 'marko', 'adam', 'jackson', 'zein']) { a.music(null); a.songs[id] = null; let n = 0; const real = a.note; a.note = (...x: unknown[]) => { n++; return real.apply(a, x); }; a.music(id); await new Promise(q => setTimeout(q, 250)); a.note = real; if (!n || a.songSrc) out.push(id); } return out; }); expect(r).toEqual([]);
});
