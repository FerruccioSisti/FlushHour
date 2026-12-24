import { defaultBindings, sanitizeBindings, type Bindings } from './input';
import { RULES } from '../config/tuning';
import { FIRST, LEGACY, ORDER } from '../levels/order';

export interface Settings {
  bindings: Bindings; master: number; music: number; sfx: number; voice: number;
  shake: 0 | 1 | 2; reducedFlash: boolean; fullscreen: boolean; showTimer: boolean; alwaysRun: boolean;
  infiniteLives: boolean; extraHearts: boolean; speed: number; infiniteJumps: boolean; holdGrab: boolean;
}
export const defaultSettings = (): Settings => ({
  bindings: defaultBindings(), master: 8, music: 6, sfx: 8, voice: 10, shake: 2, reducedFlash: false, fullscreen: false, showTimer: true,
  alwaysRun: false, infiniteLives: false, extraHearts: false, speed: 100, infiniteJumps: false, holdGrab: false,
});

export type HoseId = 'jet' | 'blast' | 'hover';
/** Everything per level is keyed by level id, so levels can be added or moved without touching saves. */
export interface CheckpointState { level: string; index: number; time: number; capps: boolean[] }
export interface Run {
  v: 2; lives: number; rolls: number;
  /** Furthest level reached. Everything before it is open. */
  unlocked: string; cleared: Record<string, boolean>;
  hose: HoseId | null; reserve: HoseId | null;
  capps: Record<string, boolean[]>; bills: Record<string, boolean>;
  /** Guaranteed $5 bills already handed out this run. */
  gifts: Record<string, boolean>;
  /** Bidets freed in Zein Tower, shown in the ending. */
  freed: boolean[];
  checkpoint: CheckpointState | null; seenIntro: boolean;
}
const each = <T>(f: () => T): Record<string, T> => Object.fromEntries(ORDER.map(id => [id, f()]));
export const newRun = (): Run => ({
  v: 2, lives: RULES.startLives, rolls: 0, unlocked: FIRST, cleared: {}, hose: null, reserve: null,
  capps: each(() => [false, false, false]), bills: {}, gifts: {}, freed: [], checkpoint: null, seenIntro: false,
});

export interface Records {
  v: 2; furthest: string; best: Record<string, number>; cappsEver: Record<string, boolean[]>; beaten: boolean;
  playAsViolet: boolean; goldToggle: boolean; ghosts: Record<string, number[]>;
}
export const newRecords = (): Records => ({
  v: 2, furthest: FIRST, best: {}, cappsEver: each(() => [false, false, false]), beaten: false, playAsViolet: false, goldToggle: false, ghosts: {},
});
type Raw = Record<string, unknown>;
const known = (id: unknown): id is string => typeof id === 'string' && (ORDER as readonly string[]).includes(id);
/** First-release saves used level numbers. The old level 10 was replaced, so its times and cups don't carry over. */
const legacyId = (n: unknown) => typeof n === 'number' ? LEGACY[Math.max(1, Math.min(10, n)) - 1] : undefined;
const byId = (a: unknown, keep: (id: string) => boolean = () => true): Raw => Array.isArray(a) ? Object.fromEntries(a.map((x, i) => [LEGACY[i], x]).filter(([id, x]) => id && x !== null && keep(id as string))) : {};
export function migrateRun(r: Raw): Raw {
  if (r.v === 2) return r; const id = legacyId(r.unlocked) ?? FIRST, n = LEGACY.indexOf(id); const c = r.checkpoint as Raw | null | undefined; const fresh = (l: string) => l !== 'tower';
  return { ...r, v: 2, unlocked: id, cleared: Object.fromEntries(LEGACY.slice(0, n).map(l => [l, true])), capps: byId(r.capps, fresh), bills: byId(r.bills, fresh), gifts: {}, freed: [],
    checkpoint: c && legacyId(c.level) ? { ...c, level: legacyId(c.level), ...(c.level === 10 ? { capps: [false, false, false], time: 0 } : {}) } : null };
}
export function migrateRecords(r: Raw): Raw {
  if (r.v === 2) return r; const fresh = (l: string) => l !== 'tower';
  return { ...r, v: 2, furthest: legacyId(r.furthest) ?? FIRST, best: byId(r.best, fresh), cappsEver: byId(r.cappsEver, fresh), ghosts: byId(r.ghosts, fresh) };
}

export interface Store { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }
const KEY = 'flushhour.';

export class Save {
  settings = defaultSettings();
  records = newRecords();
  run: Run | null = null;
  constructor(private store: Store | null) { this.load(); }

  private read(k: string): Record<string, unknown> | null {
    try { const s = this.store?.getItem(KEY + k); const v = s ? JSON.parse(s) : null; return v && typeof v === 'object' ? v : null; } catch { return null; }
  }
  private write(k: string, v: unknown) { try { this.store?.setItem(KEY + k, JSON.stringify(v)); } catch { /* storage blocked or full */ } }

  /** Keeps only fields whose type matches the defaults, so an old or broken save can't crash the game. */
  private merge<T extends object>(base: T, x: Record<string, unknown> | null): T {
    if (x) for (const k of Object.keys(base) as (keyof T & string)[]) {
      const d = base[k], v = x[k];
      if (Array.isArray(d) ? Array.isArray(v) : d === null || typeof d === typeof v && v !== null) if (v !== undefined) (base as Record<string, unknown>)[k] = v;
    }
    return base;
  }
  load() {
    const s = this.read('settings');
    this.settings = this.merge(defaultSettings(), s);
    this.settings.bindings = sanitizeBindings(s?.bindings);
    const rec = this.read('records'); this.records = this.merge(newRecords(), rec && migrateRecords(rec)); if (!known(this.records.furthest)) this.records.furthest = FIRST;
    this.records.cappsEver = this.perLevel(this.records.cappsEver);
    const r = this.read('run'); this.run = r ? this.merge(newRun(), migrateRun(r)) : null;
    if (this.run) {
      this.run.capps = this.perLevel(this.run.capps); const c = this.run.checkpoint;
      if (c && !(known(c.level) && typeof c.index === 'number' && Array.isArray(c.capps))) this.run.checkpoint = null;
      if (!(this.run.lives > 0 && known(this.run.unlocked))) this.run = null;
    }
  }
  /** One three-cup row per level, whatever the save had. */
  private perLevel(x: Record<string, boolean[]>) { return Object.fromEntries(ORDER.map(id => [id, [0, 1, 2].map(i => !!x?.[id]?.[i])])); }
  saveSettings() { this.write('settings', this.settings); }
  saveRecords() { this.write('records', this.records); }
  saveRun() { if (this.run) this.write('run', this.run); }
  deleteRun() { this.run = null; try { this.store?.removeItem(KEY + 'run'); } catch { /* blocked */ } }
  /** Preview for ?allcapps: the game as if beaten with every iced capp. Nothing from here on is written, so the real save stays as it was. */
  previewAll() { this.store = null; Object.assign(this.records, { beaten: true, furthest: ORDER[ORDER.length - 1], cappsEver: Object.fromEntries(ORDER.map(id => [id, [true, true, true]])) }); }
  get totalCapps() { return Object.values(this.records.cappsEver).flat().filter(Boolean).length; }
}

export function browserStore(): Store | null { try { const s = window.localStorage; s.getItem('x'); return s; } catch { return null; } }

// ---- Run rules (pure, unit tested) ----
export function addLife(run: Run): boolean { if (run.lives >= RULES.maxLives) return false; run.lives++; return true; }
/** Returns true when the hundredth roll earned a life. */
export function addRoll(run: Run, lifeAllowed = true): boolean {
  run.rolls++;
  if (run.rolls >= RULES.rollsPerLife) { run.rolls -= RULES.rollsPerLife; return lifeAllowed && addLife(run); }
  return false;
}
/** Out of hearts. Returns 'reset' when that was the last life (the caller then deletes the run). */
export function loseLife(run: Run, infinite: boolean): 'retry' | 'reset' {
  run.hose = null;
  if (infinite) return 'retry';
  run.lives--;
  return run.lives > 0 ? 'retry' : 'reset';
}
