import { TILE } from '../config/tuning';
import type { Ent } from './types';
import { TI } from './types';
import type { Spawned, World } from './world';
import * as E from './ents';
import * as B from './bosses';

/** Turns one level-map symbol into an entity standing on the bottom of its tile. */
export function spawnEntity(w: World, s: Spawned, n: { capp: number; cp: number }): Ent | null {
  const d = s.def, x = s.tx * TILE + 8, y = (s.ty + 1) * TILE;
  switch (d.t) {
    case 'moe': return new E.Moe(x, y);
    case 'marko': return new E.Marko(x, y, d.tough, d.len ?? 8);
    case 'bat': return new E.Bat(x, y);
    case 'flamingo': return new E.Flamingo(x, y, d.phase ?? s.tx * 0.7, d.dx ?? 10);
    case 'pipe': {
      let k = 0; while (s.ty + k < w.H && !(w.solid(s.tx, s.ty + k) && w.solid(s.tx + 1, s.ty + k))) { w.tiles[(s.ty + k) * w.W + s.tx] = TI.PIPE; w.tiles[(s.ty + k) * w.W + s.tx + 1] = TI.PIPE; k++; }
      return new E.Pipe(x, y, d.id ?? '', d.to ?? '', !!d.plunger, Math.max(1, k));
    }
    case 'tramp': return new E.Tramp(x, y);
    case 'barbell': return new E.Barbell(x, y);
    case 'band': return new E.Band(x, y, d.w ?? 3);
    case 'rope': return new E.Rope(x, y, d.len ?? 5);
    case 'mover': return new E.MovPlat(x, y, d.w ?? 3, d.dx ?? 0, d.dy ?? 0, d.period ?? 4, d.phase ?? 0);
    case 'lag': return new E.LagPlat(x, y, d.w ?? 3, d.path ?? [[0, 0], [4, 0]], d.phase ?? 0);
    case 'rooch': return new E.Rooch(x, y, d.tip ?? 'move');
    case 'lamp': return new E.Lamp(x, y);
    case 'bench': return new E.Bench(x, y);
    case 'lightning': return new E.Lightning(x, y, d.period ?? 3.2, d.phase ?? 0);
    case 'crawler': return new E.Crawler(x, y);
    case 'brute': return new E.Brute(x, y);
    case 'goldspot': return new E.GoldSpot(x, y, d.period);
    case 'geyser': return new E.Geyser(x, y, d.h ?? 5, d.on ?? 2, d.off ?? 1.4, d.phase ?? 0);
    case 'fire': return new E.Fire(x, y);
    case 'laser': return new E.Laser(x, y, d.on ?? 1.3, d.off ?? 1.7, d.phase ?? 0);
    case 'switch': return new E.Switch(x, y);
    case 'checkpoint': return new E.Checkpoint(x, y, n.cp);
    case 'goal': return new E.Goal(x, y);
    case 'capp': return w.capps[n.capp] ? null : new E.Capp(x, y, n.capp);
    case 'bill': return w.opts.billTaken || w.opts.noBills ? null : new E.Bill(x, y, true);
    case 'arena': return new B.Arena(s.cx0 * TILE, d.id!, d.w ?? 24);
    case 'gatearch': return new B.GateArch(x, y);
    case 'fountain': return new B.Fountain(x, y);
  }
  throw new Error('unknown entity type ' + d.t);
}
