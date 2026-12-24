// npm run solve [levels...]: finds a route through each level and stores it in tests/routes for the test suite.
import { mkdirSync, writeFileSync } from 'node:fs';
import { solve } from './solver';
import { ORDER } from '../src/levels/order';
mkdirSync('tests/routes', { recursive: true }); const which = process.argv.slice(2); let bad = 0;
/** Run-length encoding keeps the files small and readable. */
const rle = (b: number[]) => { const o: number[] = []; for (const x of b) if (o.length && o[o.length - 2] === x) o[o.length - 1]++; else o.push(x, 1); return o; };
for (const l of which.length ? which : [...ORDER]) { const t = Date.now(); if (l === 'groupchat') delete process.env.NOFIGHT; else process.env.NOFIGHT = '1'; /* fights are solved by scripts/fights.ts, except the gauntlet, which is one long route */ const r = solve(l, { log: true }); console.log(`LEVEL ${l}: ${r.ok ? 'OK' : 'FAILED at ' + r.failed} ${r.reached.join(' ')} game ${r.time.toFixed(1)}s, took ${((Date.now() - t) / 1000).toFixed(1)}s`, r.golds.length ? r.golds.map(g => g.toFixed(1)).join(' ') : ''); if (r.ok) writeFileSync(`tests/routes/level-${l}.json`, JSON.stringify({ level: l, reached: r.reached, golds: r.golds, rle: rle(r.bits) })); else if (!r.ok) bad++; }
process.exit(bad ? 1 : 0);
