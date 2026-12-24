// Every number that affects how the game feels lives here. Units: pixels and seconds.
export const TILE = 16;
export const VIEW_W = 384;
export const VIEW_H = 216;
export const DT = 1 / 60;

const JUMP_HEIGHT = 68;
const JUMP_TIME = 0.4;

export const P = {
  walk: 85,
  run: 130,
  goldSpeed: 1.12,
  accel: 620,
  airAccel: 520,
  friction: 780,
  skid: 1150,
  slipAccel: 230,
  slipFriction: 85,
  gravityUp: (2 * JUMP_HEIGHT) / (JUMP_TIME * JUMP_TIME),
  gravityDownMult: 1.3,
  jumpV: (2 * JUMP_HEIGHT) / JUMP_TIME,
  jumpCut: 0.42,
  maxFall: 330,
  coyote: 0.1,
  buffer: 0.12,
  corner: 4,
  stompBounce: 210,
  stompBounceHigh: 345,
  doubleJumpV: 300,
  hoverTime: 1.2,
  hoverFall: 26,
  waterSpeed: 0.62,
  waterGravity: 0.32,
  waterMaxFall: 75,
  swimV: 165,
  waterExitV: 312,
  invuln: 1.5,
  goldTime: 10,
  goldWarn: 2,
  lowGravity: 0.6,
  shotSpeed: 230,
  shotCooldown: 0.22,
  maxShots: 3,
  trampoline: 455,
  geyser: 300,
  bidetSpray: 505,
  ropeBounce: 300,
  ropeBounceHigh: 410,
};

export const RULES = {
  hearts: 3,
  startLives: 5,
  maxLives: 9,
  rollsPerLife: 100,
  enemyBillChance: 0.03,
  hoseRefill: 6,
  voiceCooldown: 4,
  /** Breaking a grapple: progress per tap, per second of holding (assist), and lost per second. */
  grabTap: 0.13, grabHold: 0.5, grabDecay: 0.08, grabTime: 3.6,
  crowdFull: 6,
  stealMax: 5,
};
