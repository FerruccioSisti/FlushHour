import { test, expect, route, run, snap, FILE } from './util';
import { test as plain } from '@playwright/test';
/** One real run, level 1 to the credits, with lives, unlocks and saves on. */
test('a whole run from level 1 to the credits unlocks and saves as it goes', async ({ game }) => {
  game.on('console', m => { if (m.text().startsWith('start')) console.log(m.text()); });
  await game.evaluate(() => { const { app } = (window as any).__fh; app.save.run = { lives: 5, rolls: 0, unlocked: 1, hose: null, reserve: null, capps: Array.from({ length: 10 }, () => [false, false, false]), bills: Array(10).fill(false), checkpoint: null, seenIntro: true }; app.save.saveRun(); });
  const start = (level: number, bits: number[], cp: number) => game.evaluate(([level, bits, cp]) => { const { app, PlayScene } = (window as any).__fh; const had = [app.save.run.hose, app.save.run.reserve]; app.save.run.hose = app.save.run.reserve = null; /* recordings start without a carried hose */ console.log('start', level, 'carried', JSON.stringify(had)); const s = new PlayScene(app, level, 'run', cp, 0, { skipDialog: true, seed: 12345, noBills: false, billTaken: false }); s.script = bits; app.go(s); }, [level, bits, cp] as const);
  const state = () => game.evaluate(() => { const f = (window as any).__fh, a = f.app; return { scene: Object.keys(f).find(k => f[k] === a.top.constructor) ?? 'overlay', run: JSON.parse(localStorage.getItem('flushhour.run') ?? 'null'), records: a.save.records }; });
  const walk = () => game.evaluate(() => { const { app } = (window as any).__fh; const s = app.top; s.script = null; app.input.script = 2; for (let i = 0; i < 1500 && app.top === s; i++) { app.input.script = i % 50 < 20 ? 2 | 8 : 2; app.step(); } app.input.script = null; });
  for (let l = 1; l <= 10; l++) {
    const boss = [3, 6, 9, 10].includes(l); const bits = route('level' + l); await start(l, bits, -1); await run(game, bits.length + (boss ? 0 : 400));
    if (boss) { const b = route(`boss${l}-1`); await start(l, b, 1); const r = await run(game, b.length + (l === 10 ? 500 : 0));
      // once a boss is beaten, simply walking right must finish the level
      if (l === 3 || l === 6) { expect(r.boss).toBeNull(); await walk(); } }
    if (l === 9) { await game.evaluate(() => { const { app } = (window as any).__fh; const s = app.top; for (let i = 0; i < 20000 && app.top === s; i++) { app.input.script = i % 20 === 0 ? 8 : 0; app.step(); } app.input.script = null; }); expect((await state()).scene).toBe('PlayScene'); await walk(); }
    const s = await state(); console.log(l, s.scene, 'lives', s.run?.lives, 'rolls', s.run?.rolls, 'unlocked', s.run?.unlocked);
    if (l < 10) { expect(s.run.unlocked).toBe(l + 1); expect(s.run.lives).toBeGreaterThanOrEqual(5); expect(['overlay', 'MapScene']).toContain(s.scene); if (l === 3) await snap(game, 'boss-clear'); }
    else expect(s.scene).toBe('CutsceneScene');
  }
  await game.evaluate(() => { const { app } = (window as any).__fh; const s = app.top; for (let i = 0; i < 20000 && app.top === s; i++) { app.input.script = i % 20 === 0 ? 8 : 0; app.step(); } app.input.script = null; });
  const s = await state(); expect(s.scene).toBe('CreditsScene'); expect(s.records.beaten).toBe(true);
});
plain('the file opens as a friend opens it: no debug tools, no errors', async ({ page }) => {
  const errs: string[] = []; page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text()); }); page.on('pageerror', e => errs.push(String(e)));
  await page.goto(FILE); await page.waitForTimeout(1500); plain.expect(await page.evaluate(() => '__fh' in window)).toBe(false); await page.screenshot({ path: 'shots/plain-1.png' });
  for (const k of ['Space', 'Enter']) { await page.keyboard.press(k, { delay: 60 }); await page.waitForTimeout(500); } await page.keyboard.press('KeyK', { delay: 60 }); await page.waitForTimeout(400); await page.keyboard.press('Enter', { delay: 60 }); await page.waitForTimeout(1800);
  await page.keyboard.down('ArrowRight'); await page.waitForTimeout(700); await page.keyboard.up('ArrowRight'); await page.screenshot({ path: 'shots/plain-2.png' }); await page.setViewportSize({ width: 1366, height: 768 }); await page.waitForTimeout(200); await page.screenshot({ path: 'shots/plain-3.png' }); plain.expect(errs).toEqual([]);
});
