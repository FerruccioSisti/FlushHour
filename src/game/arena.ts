import { TILE, VIEW_H, VIEW_W } from '../config/tuning';
import { STORY } from '../config/story';
import { Ent } from './types';
import type { World } from './world';
import { Adam, Cage, Julian, LastStand } from './bosses';
import { Arsh, Crew, Eric, MarkoDuel, ShopHold, Zein } from './bosses2';

/** Locks the camera and starts the fight once the player is well inside. */
export class Arena extends Ent {
  constructor(x: number, public id: string, public wide: number, public rematch = false) { super(); this.x = x; this.y = 0; this.w = wide * TILE; this.h = 1; this.always = true; }
  update(w: World) {
    const p = w.player; if (p.cx > this.x + this.w) { this.dead = true; return; } // came back at a checkpoint past this fight
    if (p.cx < this.x + 44 || p.state !== 'play') return;
    const floor = w.floorBelow(this.x + 200, p.y); const ax = this.x;
    this.dead = true; w.camLock = ax; w.lockY = floor + 48 - VIEW_H; w.bounds = { l: ax + 2, r: ax + VIEW_W - 2 };
    const start = (music: string) => { if (!this.rematch) { w.bossMusic = music; w.emit({ t: 'music', id: music }); } };
    switch (this.id) {
      case 'julian': { const b = new Julian(ax + 300, floor, ax); if (this.rematch) b.easy(); else w.say(STORY.julianIntro); w.add(b); start('boss'); break; }
      case 'adam': { const b = new Adam(ax, floor); if (this.rematch) b.easy(); else w.say(STORY.adamIntro); w.add(b); start('boss'); break; }
      case 'marko': w.add(new MarkoDuel(ax, floor)); break;
      case 'eric': { const b = new Eric(ax + 300, floor, ax); if (this.rematch) b.easy(); else w.say(STORY.ericIntro); w.add(b); start('boss'); break; }
      case 'arsh': { const b = new Arsh(floor, ax, this.rematch); w.add(b); start('arena'); break; }
      case 'hold': w.add(new ShopHold(ax, floor)); start('night'); break;
      case 'stand': w.add(new LastStand(ax, floor)); start('jackson'); break;
      case 'zein': {
        const ph = Math.max(0, w.checkpoint - 10); w.killY = floor + 60; w.add(new Crew(ax, floor)); w.add(new Cage(ax + 344, floor - 84)); w.add(new Zein(ax + 290, floor, ax, ph));
        w.say(ph === 0 ? STORY.zeinIntro : ph === 1 ? STORY.zeinPhase2 : STORY.zeinPhase3); start('clubboss');
      }
    }
  }
}
