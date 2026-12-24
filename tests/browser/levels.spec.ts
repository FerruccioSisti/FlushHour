import { test, expect, route, run, snap, startLevel } from './util';
for (let l = 1; l <= 10; l++) test(`level ${l} plays through with scripted input`, async ({ game }) => {
  const bits = route('level' + l); await startLevel(game, l, bits); let done = 0; const at = [0.2, 0.52, 0.82].map(q => Math.floor(bits.length * q));
  for (let i = 0; i < 3; i++) { await run(game, at[i] - done); done = at[i]; await snap(game, `L${l}-${i + 1}`); }
  const boss = [3, 6, 9, 10].includes(l); const r = await run(game, bits.length - done + (boss ? 0 : 400));
  expect(r.hearts).toBeGreaterThanOrEqual(3); expect(r.capps).toEqual([true, true, true]);
  if (boss) expect(r.boss).toBeTruthy(); else { expect(r.same).toBe(false); await run(game, 60); await snap(game, `L${l}-clear`); }
});
