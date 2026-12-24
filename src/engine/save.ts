import { defaultBindings, sanitizeBindings, type Bindings } from './input';
import { RULES } from '../config/tuning';

export interface Settings {
  bindings: Bindings; master: number; music: number; sfx: number; voice: number;
  shake: 0 | 1 | 2; reducedFlash: boolean; fullscreen: boolean; showTimer: boolean; alwaysRun: boolean;
  infiniteLives: boolean; extraHearts: boolean; speed: number; infiniteJumps: boolean;
}
export const defaultSettings = (): Settings => ({
  bindings: defaultBindings(), master: 8, music: 6, sfx: 8, voice: 10, shake: 2, reducedFlash: false, fullscreen: false, showTimer: true,
  alwaysRun: false, infiniteLives: false, extraHearts: false, speed: 100, infiniteJumps: false,
});

export type HoseId = 'jet' | 'blast' | 'hover';
export interface CheckpointState { level: number; index: number; time: number; capps: boolean[] }
export interface Run {
  lives: number; rolls: number; unlocked: number; hose: HoseId | null; reserve: HoseId | null;
  capps: boolean[][]; bills: boolean[]; checkpoint: CheckpointState | null; seenIntro: boolean;
}
export const newRun = (): Run => ({
  lives: RULES.startLives, rolls: 0, unlocked: 1, hose: null, reserve: null,
  capps: Array.from({ length: 10 }, () => [false, false, false]), bills: Array(10).fill(false),
  checkpoint: null, seenIntro: false,
});

export interface Records {
  furthest: number; best: (number | null)[]; cappsEver: boolean[][]; beaten: boolean;
  playAsViolet: boolean; goldToggle: boolean; ghosts: (number[] | null)[];
}
export const newRecords = (): Records => ({
  furthest: 1, best: Array(10).fill(null), cappsEver: Array.from({ length: 10 }, () => [false, false, false]), beaten: false,
  playAsViolet: false, goldToggle: false, ghosts: Array(10).fill(null),
});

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
      if (Array.isArray(d) ? Array.isArray(v) && v.length === d.length : d === null || typeof d === typeof v && v !== null) if (v !== undefined) (base as Record<string, unknown>)[k] = v;
    }
    return base;
  }
  load() {
    const s = this.read('settings');
    this.settings = this.merge(defaultSettings(), s);
    this.settings.bindings = sanitizeBindings(s?.bindings);
    this.records = this.merge(newRecords(), this.read('records'));
    const r = this.read('run');
    this.run = r ? this.merge(newRun(), r) : null;
    if (this.run && !(this.run.lives > 0 && this.run.unlocked >= 1 && this.run.unlocked <= 10)) this.run = null;
  }
  saveSettings() { this.write('settings', this.settings); }
  saveRecords() { this.write('records', this.records); }
  saveRun() { if (this.run) this.write('run', this.run); }
  deleteRun() { this.run = null; try { this.store?.removeItem(KEY + 'run'); } catch { /* blocked */ } }
  get totalCapps() { return this.records.cappsEver.flat().filter(Boolean).length; }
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
