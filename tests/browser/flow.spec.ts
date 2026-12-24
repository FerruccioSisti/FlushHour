import { test, expect, run, snap, FILE } from './util';
import type { Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
const step = (p: Page, n: number) => p.evaluate(n => { for (let i = 0; i < n; i++) (window as any).__fh.app.step(); }, n);
const info = (p: Page) => p.evaluate(() => { const f = (window as any).__fh, a = f.app, s = a.top; return { scene: Object.keys(f).find(k => f[k] === s.constructor) ?? 'overlay', n: a.scenes.length, run: a.save.run && JSON.parse(JSON.stringify(a.save.run)), settings: a.save.settings, records: a.save.records, world: s.world ? { x: s.world.player.cx, y: s.world.player.feet, vy: s.world.player.vy, ground: s.world.player.onGround, frame: s.world.frame } : null }; });
const key = async (p: Page, k: string) => { await p.keyboard.down(k); await p.waitForTimeout(50); await p.keyboard.up(k); await p.waitForTimeout(50); };
const leaveCard = async (p: Page) => { await p.waitForFunction(() => (window as any).__fh.app.top.t > 1.05); await key(p, 'Space'); };
const songsReady = async (p: Page) => { await leaveCard(p); await p.waitForFunction(() => (window as any).__fh.app.audio.status.songsLoaded === 7, null, { timeout: 20000 }); };
/** Fresh run, straight into a level. */
const playRun = (p: Page, level = 'legday') => p.evaluate(level => { const { app, PlayScene, newRun, ORDER, place } = (window as any).__fh; app.save.run = { ...newRun(), rolls: 12, unlocked: level, cleared: Object.fromEntries(ORDER.slice(0, place(level) - 1).map((l: string) => [l, true])), seenIntro: true }; app.save.saveRun(); app.go(new PlayScene(app, level, 'run')); }, level);

test('card, title, settings and map', async ({ game }) => {
  await snap(game, 'card'); await key(game, 'Space'); expect((await info(game)).scene).toBe('CardScene'); await leaveCard(game); expect((await info(game)).scene).toBe('TitleScene'); await game.waitForTimeout(200); await snap(game, 'title');
  await key(game, 'ArrowDown'); await key(game, 'Enter'); expect((await info(game)).scene).toBe('SettingsScene'); await snap(game, 'settings-1'); for (const [i, x] of [155, 232, 306].entries()) { await game.mouse.click(x * 2, 34 * 2); await game.waitForTimeout(60); await snap(game, `settings-${i + 2}`); } await key(game, 'Escape'); expect((await info(game)).scene).toBe('TitleScene');
  await game.evaluate(() => { const { app, MapScene } = (window as any).__fh; app.save.run = null; app.go(new MapScene(app, 'practice', 'jackson')); }); await game.waitForTimeout(100); await snap(game, 'map');
});
test('new run plays the intro, then the map, then level 1', async ({ game }) => {
  await leaveCard(game); await key(game, 'Enter'); expect((await info(game)).scene).toBe('CutsceneScene'); await step(game, 200); await snap(game, 'intro-1'); await game.evaluate(() => { const { app } = (window as any).__fh; for (let i = 0; i < 620; i++) { app.input.script = i % 25 ? 0 : 8; app.step(); } app.input.script = null; }); await snap(game, 'intro-2');
  await key(game, 'Escape'); await snap(game, 'pause-cutscene'); expect((await info(game)).n).toBe(2); await key(game, 'Escape'); await key(game, 'KeyK'); expect((await info(game)).scene).toBe('MapScene'); await key(game, 'Enter'); const i = await info(game); expect(i.scene).toBe('PlayScene'); expect(i.run.lives).toBe(5);
  await game.keyboard.down('ArrowRight'); await game.waitForTimeout(500); await game.keyboard.up('ArrowRight'); expect((await info(game)).world!.x).toBeGreaterThan(i.world!.x + 20);
});
test('losing all 5 lives: black screen, exact text, full reset, settings survive', async ({ game }) => {
  await game.evaluate(() => { const { app } = (window as any).__fh; app.save.settings.music = 3; app.saveSettings(); }); await playRun(game, 'catdog'); await game.waitForTimeout(300);
  const kill = () => game.evaluate(() => { const { app } = (window as any).__fh; const p = app.top.world.player; p.inv = 0; p.hearts = 1; p.hurt(app.top.world, 0); });
  for (let l = 4; l >= 1; l--) { await kill(); const n = await game.evaluate(() => { const { app } = (window as any).__fh; let n = 0; const w = app.top.world; while (app.top.world === w && n < 200) { app.step(); n++; } return n; }); expect(n).toBeLessThan(60); expect((await info(game)).run.lives).toBe(l); if (l === 3) { await step(game, 30); await snap(game, 'rooch-gift'); } }
  await kill(); await game.evaluate(() => { const f = (window as any).__fh; let n = 0; while (!(f.app.top instanceof f.InternetScene) && n++ < 100) f.app.step(); });
  let i = await info(game); expect(i.scene).toBe('InternetScene'); expect(i.run).toBeNull(); expect(await game.evaluate(() => Object.keys(localStorage).includes('flushhour.run'))).toBe(false);
  const lit = () => game.evaluate(() => { const { app, view } = (window as any).__fh; const c = view.getContext('2d'); app.draw(c); const d = c.getImageData(0, 0, 384, 216).data; let n = 0, other = 0; for (let k = 0; k < d.length; k += 4) { if (d[k] === 255 && d[k + 1] === 255 && d[k + 2] === 255) n++; else if (d[k] || d[k + 1] || d[k + 2]) other++; } return [n, other]; });
  expect(await lit()).toEqual([0, 0]); await step(game, 45); const [white, other] = await lit(); expect(white).toBeGreaterThan(100); expect(other).toBe(0); await snap(game, 'internet'); await step(game, 230);
  i = await info(game); expect(i.scene).toBe('TitleScene'); expect(i.settings.music).toBe(3);
  await game.reload(); await game.waitForFunction(() => (window as any).__fh); i = await info(game); expect(i.run).toBeNull(); expect(i.settings.music).toBe(3);
  await leaveCard(game); await key(game, 'Enter'); await game.waitForTimeout(400); await key(game, 'KeyK'); i = await info(game); expect(i.run.lives).toBe(5); expect(i.run.unlocked).toBe('legday'); expect(i.run.rolls).toBe(0); expect(i.scene).toBe('MapScene');
});
test('rebind jump from the pause menu mid-level: works at once and after a reload', async ({ game }) => {
  await playRun(game); await game.waitForTimeout(500); await key(game, 'Escape'); await snap(game, 'pause'); await key(game, 'ArrowDown'); await key(game, 'Enter'); expect((await info(game)).scene).toBe('SettingsScene'); for (let k = 0; k < 3; k++) await key(game, 'ArrowDown'); await key(game, 'Enter'); await snap(game, 'rebind'); await key(game, 'KeyJ'); await snap(game, 'rebind-conflict'); await key(game, 'ArrowDown'); await key(game, 'Enter');
  await key(game, 'Enter'); await key(game, 'KeyU'); await key(game, 'Escape'); await key(game, 'Escape'); expect((await info(game)).scene).toBe('PlayScene');
  const jumps = async (k: string) => { await game.waitForTimeout(700); await game.keyboard.down(k); await game.waitForTimeout(120); const w = (await info(game)).world!; await game.keyboard.up(k); return !w.ground && w.vy < 0; };
  expect(await jumps('Space')).toBe(false); expect(await jumps('KeyU')).toBe(true); await game.reload(); await game.waitForFunction(() => (window as any).__fh); await playRun(game); await game.waitForTimeout(200); expect(await jumps('Space')).toBe(false); expect(await jumps('KeyU')).toBe(true);
});
test('art and sound load from file://, and the voice line plays', async ({ game }) => {
  await leaveCard(game); await game.waitForFunction(() => (window as any).__fh.app.audio.status.voicesLoaded === 2, null, { timeout: 5000 }); const r = await game.evaluate(async () => { const a = (window as any).__fh.app.audio; a.voice('full'); a.voice('short'); const ids = ['title', 'map', 'gym', 'party', 'pipes', 'woods', 'server', 'boss', 'gold', 'victory', 'lair', 'night', 'lunch', 'arena', 'club', 'clubboss', 'moe', 'marko', 'adam', 'jackson', 'zein']; for (const t of ids) { a.music(t); await new Promise(r => setTimeout(r, 90)); } return { state: a.ctx.state, plays: a.status.voicePlays, track: a.currentTrack }; });
  expect(r.state).toBe('running'); expect(r.plays).toEqual({ short: 0, full: 1 });
});
test('checkpoint autosave survives closing the tab; losing focus pauses', async ({ game }) => {
  await playRun(game, 'splash'); await game.evaluate(() => { const { app } = (window as any).__fh; const w = app.top.world; const c = w.ents.filter((e: any) => 'lit' in e)[0]; w.player.x = c.x; w.player.y = c.feet - 32; w.snapCamera(); for (let i = 0; i < 90; i++) app.step(); }); await game.goto(FILE + '?debug=1'); await game.waitForFunction(() => (window as any).__fh); expect((await info(game)).run.checkpoint).toMatchObject({ level: 'splash', index: 0 });
  await leaveCard(game); await key(game, 'Enter'); await game.waitForTimeout(100); await snap(game, 'map-run'); await key(game, 'Enter'); let i = await info(game); expect(i.scene).toBe('PlayScene'); expect(i.world!.x).toBeGreaterThan(1000); await game.evaluate(() => window.dispatchEvent(new Event('blur'))); expect((await info(game)).n).toBe(2);
});
test('remaining screens draw: extras, secret, Jackson Park intro, boss speech', async ({ game }) => {
  await game.evaluate(() => { const { app, SecretScene } = (window as any).__fh; app.go(new SecretScene(app)); }); await step(game, 60); await snap(game, 'secret'); await game.evaluate(() => { const f = (window as any).__fh; f.app.go(new f.CutsceneScene(f.app, f.scenes.jacksonIntro, () => f.app.go(new f.TitleScene(f.app)))); }); await step(game, 170); await snap(game, 'jackson-intro'); await game.evaluate(() => { const { app } = (window as any).__fh; for (let i = 0; i < 300; i++) { app.input.script = i % 25 ? 0 : 8; app.step(); } app.input.script = null; }); await snap(game, 'jackson-intro-2');
  await game.evaluate(() => { const f = (window as any).__fh; f.app.save.records.beaten = true; f.app.go(new f.TitleScene(f.app)); }); await step(game, 20); await snap(game, 'title-beaten');
  for (const [l, n] of [['sockhop', 'julian'], ['catdog', 'adam'], ['fender', 'eric'], ['mainevent', 'arsh'], ['tower', 'zein']] as const) { await game.evaluate(l => { const f = (window as any).__fh; f.app.go(new f.PlayScene(f.app, l, 'practice', 1)); f.app.input.script = 2; for (let i = 0; i < 1200 && !f.app.top.world.dialog; i++) f.app.step(); f.app.input.script = null; for (let i = 0; i < 150; i++) f.app.step(); }, l); await snap(game, `speech-${n}`); await key(game, 'Escape'); expect((await info(game)).n).toBe(2); }
});
void run;
test('a step and a draw fit easily inside a 240 Hz frame, and speed does not depend on refresh rate', async ({ game }) => {
  const r = await game.evaluate(async () => { const f = (window as any).__fh; const out: number[] = []; const c = f.view.getContext('2d'); for (const l of ['splash', 'woods', 'jackson', 'tower', 'nightshift', 'fender', 'lunch', 'mainevent', 'groupchat']) { f.app.go(new f.PlayScene(f.app, l, 'practice')); f.app.input.script = 18; const t = performance.now(); for (let i = 0; i < 300; i++) { f.app.step(); f.app.draw(c); } c.getImageData(0, 0, 1, 1); out.push((performance.now() - t) / 300); } f.app.go(new f.PlayScene(f.app, 'legday', 'practice')); f.app.input.script = 0; await new Promise(r => setTimeout(r, 300)); const a = f.app.frames, t = performance.now(); await new Promise(r => setTimeout(r, 1500)); return { out, hz: (f.app.frames - a) / ((performance.now() - t) / 1000) }; });
  console.log('ms per frame', r.out.map(x => x.toFixed(2)).join(' '), 'sim Hz', r.hz.toFixed(1)); for (const x of r.out) expect(x).toBeLessThan(4.2); expect(r.hz).toBeGreaterThan(57); expect(r.hz).toBeLessThan(63);
});

const LOOPS = JSON.parse(readFileSync('expansion/audio/music.json', 'utf8')).tracks as Record<string, { loopStart: number; loopEnd: number }>;
const SONG_FILES = { club: 'club_theme', clubboss: 'club_theme_boss', moe: 'moe_theme', marko: 'marko_theme', adam: 'adam_theme', jackson: 'jackson_theme', zein: 'zein_theme' };
test('every song loops twice with no gap or click at the loop point', async ({ game }) => {
  expect(Object.values(SONG_FILES).sort()).toEqual(Object.keys(LOOPS).sort());
  await songsReady(game);
  for (const [id, file] of Object.entries(SONG_FILES)) {
    const { loopStart, loopEnd } = LOOPS[file];
    const r = await game.evaluate(async ([id, s, e]) => {
      const a = (window as any).__fh.app.audio; a.music(id); const live = [a.songSrc.loop, a.songSrc.loopStart, a.songSrc.loopEnd, a.songSrc.buffer === a.songs[id]];
      const b: AudioBuffer = a.songs[id], len = e - s, sr = b.sampleRate; const o = new OfflineAudioContext(1, Math.ceil(sr * (len * 2 + 3)), sr); const n = o.createBufferSource(); n.buffer = b; n.loop = true; n.loopStart = s; n.loopEnd = e; n.connect(o.destination); n.start(0, s); const d = (await o.startRendering()).getChannelData(0);
      const jump = (from: number, to: number) => { let m = 0; for (let i = Math.floor(from * sr); i < to * sr; i++) m = Math.max(m, Math.abs(d[i] - d[i - 1])); return m; };
      const quiet = (from: number, to: number) => { let q = 0, z = 0; for (let i = Math.floor(from * sr); i < to * sr; i++) { z = Math.abs(d[i]) < 1e-4 ? z + 1 : 0; q = Math.max(q, z / sr * 1000); } return q; };
      let e2 = 0; for (let i = 0; i < len * sr; i++) e2 += d[i] * d[i];
      return { id, live, dur: b.duration, ch: b.numberOfChannels, usual: jump(1, len - 1), rms: Math.sqrt(e2 / (len * sr)), seams: [1, 2].map(k => ({ jump: jump(len * k - 0.004, len * k + 0.004), quietMs: quiet(len * k - 0.03, len * k + 0.03) })) };
    }, [id, loopStart, loopEnd] as const);
    console.log(JSON.stringify(r)); expect(r.live, id).toEqual([true, loopStart, loopEnd, true]); expect(r.dur, id).toBeGreaterThanOrEqual(loopEnd); expect(r.rms, id).toBeGreaterThan(0.01); for (const q of r.seams) { expect(q.jump, id).toBeLessThanOrEqual(r.usual); expect(q.quietMs, id).toBeLessThan(12); }
  }
});
test('Marko asks his question with both of them on screen', async ({ game }) => {
  await game.evaluate(() => { const f = (window as any).__fh; f.app.go(new f.PlayScene(f.app, 'stretch', 'practice', 1)); f.app.input.script = 2; for (let i = 0; i < 600 && !f.app.top.world.cut; i++) f.app.step(); f.app.input.script = null; for (let i = 0; i < 40; i++) f.app.step(); }); await snap(game, 'mom-1'); expect(await game.evaluate(() => (window as any).__fh.app.top.world.cut.lines[0].text)).toBe('Does your mom know?'); expect(await game.evaluate(() => { const w = (window as any).__fh.app.top.world, m = w.cut.lines[0].at; return m.x > w.cam.x && m.x + m.w < w.cam.x + 384 && w.player.x > w.cam.x; })).toBe(true); await step(game, 70); await snap(game, 'mom-2');
});

test('the all-capps preview unlocks the extras and leaves the real save alone', async ({ game }) => {
  const store = () => game.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));
  await game.evaluate(() => { const s = (window as any).__fh.app.save; s.records.cappsEver.legday = [true, false, false]; s.saveRecords(); s.run = (window as any).__fh.newRun(); s.run.lives = 3; s.saveRun(); s.saveSettings(); });
  const before = await store();
  await game.goto(new URL('../../Preview all iced capps.html', import.meta.url).href); await game.waitForURL(/release\/FlushHour\.html\?allcapps=1$/);
  await game.goto(FILE + '?allcapps=1&debug=1'); await game.waitForFunction(() => (window as any).__fh); await leaveCard(game);
  const r = await game.evaluate(() => {
    const f = (window as any).__fh, app = f.app, title = app.top; const pick = (label: string) => { const m = app.top.menu, it = m.items.find((x: any) => x.label === label); if (!it || it.off) throw new Error('not available: ' + label); return it; };
    pick('Extras').ok(); pick('Permanent Golden Hose').side(); const extras = app.top; const s = new f.PlayScene(app, 'legday', 'practice'); app.go(s); for (let i = 0; i < 900; i++) app.step(); const gold = s.world.player.gold > 0;
    app.go(title); pick('Extras').ok(); pick('Secret screen').ok(); void extras; app.save.saveSettings(); app.save.saveRun(); app.save.deleteRun(); return { gold, secret: app.top instanceof f.SecretScene, total: app.save.totalCapps };
  });
  expect(r).toEqual({ gold: true, secret: true, total: 45 }); await snap(game, 'secret-preview'); expect(await store()).toBe(before);
});
