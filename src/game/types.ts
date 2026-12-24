import type { World } from './world';
import type { HoseId } from '../engine/save';
import type { SfxId } from '../engine/audio';
import type { VoiceId } from '../engine/voice';

export const TI = {
  EMPTY: 0, SOLID: 1, BRICK: 2, ONEWAY: 3, SPIKES: 4, PRIZE: 5, USED: 6, SLICK: 7, BEAT_A: 8, BEAT_B: 9,
  CONV_R: 10, CONV_L: 11, WATER: 12, FAKE: 13, ROLL: 14, INVIS: 15, PIPE: 16, GATE: 17,
} as const;

export type PrizeKind = 'rolls' | 'heart' | HoseId | 'gold' | 'bill';
/** Entity parameters in level data. `t` picks the kind; everything else is optional tuning. */
export interface EntDef {
  t: string; w?: number; h?: number; id?: string; to?: string; path?: [number, number][]; on?: number; off?: number; phase?: number;
  text?: string; skin?: string; seq?: string[]; speed?: number; tip?: string; dir?: 1 | -1; dx?: number; dy?: number; period?: number; rise?: number; plunger?: boolean; len?: number; tough?: boolean; prize?: PrizeKind; n?: number;
}
export interface Chunk {
  /** What this stretch teaches or tests. */
  name: string; rows: string[]; defs?: Record<string, EntDef>;
  moon?: boolean; tip?: string; decor?: string;
}
export interface LevelDef {
  id: string; theme: string; height: number; music: string; chunks: Chunk[];
  /** Level gets higher as it goes: a fall counts as a pit once there is nothing underneath. */
  climb?: boolean;
  /** Stomps in a row fill the crowd meter. */
  crowd?: boolean;
  /** Billboards and SOLD signs in the background: tile column and text. */
  signs?: { x: number; text: string }[];
  /** The song keeps playing while golden. */
  keepMusic?: boolean;
  defs?: Record<string, EntDef>; tide?: { low: number; high: number }; beat?: number; storm?: boolean; dark?: boolean;
}

export type WorldEvent =
  | { t: 'sfx'; id: SfxId; vol?: number } | { t: 'voice'; id: VoiceId } | { t: 'roll' } | { t: 'bill'; hidden: boolean; gift?: boolean } | { t: 'steal'; by: { loot: number } } | { t: 'rollback'; n: number } | { t: 'freed'; i: number } | { t: 'capp'; i: number }
  | { t: 'checkpoint'; i: number } | { t: 'died' } | { t: 'complete'; bonus: number } | { t: 'bossdown' } | { t: 'final' } | { t: 'reunion' } | { t: 'secret' } | { t: 'music'; id: string | null };

export interface Line { who: string; text: string }

/** Everything in the world other than the player. Plain data only, so a World can be cloned. */
export abstract class Ent {
  x = 0; y = 0; w = 16; h = 16; vx = 0; vy = 0; face = 1; t = 0; dead = false; awake = false;
  z = 0;
  enemy = false;
  platform = false;
  /** Always updated, even far from the camera. */
  always = false;
  get cx() { return this.x + this.w / 2; }
  get cy() { return this.y + this.h / 2; }
  get feet() { return this.y + this.h; }
  place(cx: number, feet: number) { this.x = cx - this.w / 2; this.y = feet - this.h; return this; }
  /** Platforms move here, before the player does. */
  pre(_w: World) {}
  update(_w: World) {}
  touch(_w: World) {}
  draw(_w: World, _c: CanvasRenderingContext2D, _x: number, _y: number) {}
  // platform interface
  dx = 0; dy = 0;
  surface(_px: number): number | null { return null; }
  onLand(_w: World, _speed: number) {}
  // enemy interface
  stomp(_w: World): 'hit' | 'bounce' | 'hurt' { return 'hit'; }
  shot(_w: World, _dir: number): boolean { return true; }
  golden(_w: World) {}
  /** Touched from the side. Return true if it did something other than hurt. */
  bump(_w: World): boolean { return false; }
  hurts = true;
  get box() { return this as { x: number; y: number; w: number; h: number }; }
}
export const overlap = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
