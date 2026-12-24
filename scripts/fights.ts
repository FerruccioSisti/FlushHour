// npx vite-node scripts/fights.ts <level> [checkpoint]: the bot fights one boss with 3 hearts and no hose, and the inputs are saved for the tests.
import { mkdirSync, writeFileSync } from 'node:fs';
import { World } from '../src/game/world';
import { BY_ID } from '../src/levels';
import { fight } from './solver';
const l = process.argv[2], cp = Number(process.argv[3] ?? 1); const t = Date.now();
const w = World.make(BY_ID[l], { headless: true, skipDialog: true, checkpoint: cp, noBills: true }); const bits: number[] = [];
for (let i = 0; i < 900 && !w.boss; i++) { const b = i < 5 ? 0 : 2; w.step(b); bits.push(b); }
if (!w.boss) { console.log('never reached the arena', w.player.cx / 16); process.exit(1); }
const start = w.time; let fin = false; const over = (q: World) => { for (const e of q.events) if (e.t === 'final') fin = true; return l === 'tower' ? !q.boss && q.ents.some(e => (e as { st?: string }).st === 'sulk') : !q.boss && q.camLock === null && q.frame > 30; };
const r = fight(w, bits, over, 60 * 170, true, 2);
console.log(`L${l} cp${cp}: ${r ? 'WON' : 'LOST'} hearts ${w.player.hearts} fight ${(w.time - start).toFixed(1)}s, took ${((Date.now() - t) / 1000).toFixed(1)}s`); void fin;
if (r) { mkdirSync('tests/routes', { recursive: true }); const o: number[] = []; for (const x of bits) if (o.length && o[o.length - 2] === x) o[o.length - 1]++; else o.push(x, 1); writeFileSync(`tests/routes/boss-${l}-${cp}.json`, JSON.stringify({ level: l, cp, rle: o })); }
process.exit(r ? 0 : 1);
