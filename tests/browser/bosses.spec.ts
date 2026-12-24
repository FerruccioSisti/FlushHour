import { test, expect, route, run, snap, startLevel } from './util';
const fights: [string, string, number, string][] = [['boss-sockhop-1', 'sockhop', 1, 'julian'], ['boss-catdog-1', 'catdog', 1, 'adam'], ['boss-jackson-1', 'jackson', 1, 'stand'], ['boss-nightshift-1', 'nightshift', 1, 'closing'], ['boss-fender-1', 'fender', 1, 'eric'], ['boss-mainevent-1', 'mainevent', 1, 'arsh'], ['boss-tower-1', 'tower', 1, 'zein']];
for (const [file, level, cp, name] of fights) test(`fight: ${name}`, async ({ game }) => {
  const bits = route(file); await startLevel(game, level, bits, cp); const n = name === 'zein' ? 8 : 4; const part = Math.floor(bits.length / (n + 1)); let used = 0; let r = { same: true, scene: '' } as Awaited<ReturnType<typeof run>>;
  for (let i = 1; i <= n && r.same; i++) { r = await run(game, part); used += r.i; await snap(game, `boss-${name}-${i}`); expect(r.hearts).toBeGreaterThan(0); }
  if (r.same) r = await run(game, bits.length - used + (name === 'zein' ? 500 : 0));
  if (name === 'zein') {
    expect(r.scene).toBe('CutsceneScene'); await run(game, 150); await snap(game, 'ending-1');
    // read every line of the ending, then sit through the credits
    const seen = await game.evaluate(() => { const { app } = (window as any).__fh; const s = app.top; let i = 0; for (; i < 20000 && app.top === s; i++) { app.input.script = i % 20 === 0 ? 8 : 0; app.step(); } app.input.script = null; return { scene: app.top instanceof (window as any).__fh.CreditsScene ? 'CreditsScene' : 'other', i, beaten: app.save.records.beaten }; });
    expect(seen.scene).toBe('CreditsScene'); expect(seen.beaten).toBe(true);
    for (const [i, k] of [400, 700, 900].entries()) { await run(game, k); await snap(game, `credits-${i + 1}`); } await run(game, 1200); await snap(game, 'credits-end');
  } else if (name === 'stand') { expect(r.scene).toBe('CutsceneScene'); await run(game, 260); await snap(game, 'reunion'); }
  else { expect(r.boss).toBeNull(); expect(r.hearts).toBeGreaterThan(0); }
});
