import { TILE } from '../config/tuning';
import type { Ent } from './types';
import { MomScene } from './bosses2';
import { TI } from './types';
import type { Spawned, World } from './world';
import * as E from './ents';
import * as B from './bosses';
import * as G from './gimmicks';
import { Arena } from './arena';
import { STORY } from '../config/story';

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
    case 'rope': return new E.Rope(x, y, d.len ?? 5, d.skin);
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
    case 'arena': return new Arena(s.cx0 * TILE, d.id!, d.w ?? 24, !!d.on);
    case 'prop': return new G.Prop(x + (d.dx ?? 0), y, d.id!, d.text ?? '');
    case 'puff': return new G.Cycle(x, y, d.w ?? 3, 'puff', d.on ?? 2.7, d.off ?? 1.6, d.phase ?? 0, d.rise ?? 0);
    case 'msg': return new G.Cycle(x, y, d.w ?? 4, 'msg', d.on ?? 3, d.off ?? 1.6, d.phase ?? 0, d.rise ?? 0, d.text ?? STORY.chatLines[(s.tx * 7) % STORY.chatLines.length]);
    case 'fog': return new G.Fog(x, y, d.w ?? 6, d.h ?? 4);
    case 'goblin': return new G.Goblin(x, y);
    case 'raccoon': return new G.Raccoon(x, y);
    case 'thief': return new G.Thief(x, y);
    case 'heist': return new G.Heist(x, y, d.w ?? 36);
    case 'pickle': return new G.Pickle(x, y);
    case 'meatball': return new G.Meatball(x, y);
    case 'sale': return new G.Sale(x, y, d.w ?? 3);
    case 'cash': return new G.Cash(x, y, d.n ?? 3);
    case 'bags': return new G.BagDrop(x, y, d.period ?? 2.6, d.phase ?? 0);
    case 'bidet': return new G.FreeBidet(x, y, d.n ?? 0);
    case 'press': return new G.Press(x, y, d.skin ?? 'gold', d.phase ?? 0, d.period);
    case 'cars': { const n = d.n ?? 3; for (let i = 1; i < n; i++) w.ents.push(new G.Car(x - 8, y, (d.w ?? 20) * TILE, n, i, d.speed ?? 62, d.dir ?? 1, !!d.on)); return new G.Car(x - 8, y, (d.w ?? 20) * TILE, n, 0, d.speed ?? 62, d.dir ?? 1, !!d.on); }
    case 'light': return new G.TrafficLight(x, y);
    case 'airbag': return new G.Airbag(x, y);
    case 'toaster': return new G.Toaster(x, y);
    case 'ping': return new G.Ping(x, y);
    case 'bed': return new G.Bed(x, y);
    case 'ropewall': return new G.RopeWall(x, y, d.dir ?? 1, d.n ?? 1);
    case 'pyro': return new G.Pyro(x, y, d.h ?? 4, d.phase ?? 0, d.on ?? 0.9, d.off ?? 2.1, d.skin ?? 'pyro');
    case 'order': return new G.Order(x, y, d.seq!, d.w ?? 40, d.n ?? 1);
    case 'ing': return new G.Ingredient(x, y, d.id!, d.n ?? 1);
    case 'flame': return new G.Flame(x, y);
    case 'pole': return new G.Pole(x, y, d.h ?? 10);
    case 'rush': return new G.Rush(x, y, d.w ?? 40);
    case 'mom': return new MomScene(x, y);
    case 'gatearch': return new B.GateArch(x, y);
    case 'fountain': return new B.Fountain(x, y);
  }
  throw new Error('unknown entity type ' + d.t);
}
