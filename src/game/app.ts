import { Input, type Action, ACTIONS } from '../engine/input';
import { audio } from '../engine/audio';
import { Save, browserStore } from '../engine/save';
import { VIEW_H, VIEW_W } from '../config/tuning';

export interface Scene {
  /** One 60 Hz step. Only the top scene updates. */
  update(): void;
  draw(c: CanvasRenderingContext2D): void;
  /** Draw the scene underneath first. */
  overlay?: boolean;
  /** Called when the window loses focus or Pause is pressed. */
  pause?(): void;
  enter?(): void;
}

export class App {
  input = new Input();
  save = new Save(browserStore());
  audio = audio;
  scenes: Scene[] = [];
  debug = new URLSearchParams(location.search).has('debug');
  hitboxes = false; god = false; fast = 1; frames = 0;
  constructor(public canvas: HTMLCanvasElement) { this.applySettings(); }
  get top() { return this.scenes[this.scenes.length - 1]; }
  go(s: Scene) { this.scenes = [s]; s.enter?.(); }
  push(s: Scene) { this.scenes.push(s); s.enter?.(); }
  pop() { this.scenes.pop(); }

  applySettings() {
    const s = this.save.settings; this.input.bindings = s.bindings; this.input.alwaysRun = s.alwaysRun;
    audio.setVolumes(s.master, s.music, s.sfx, s.voice);
  }
  saveSettings() { this.applySettings(); this.save.saveSettings(); }
  setFullscreen(on: boolean) {
    this.save.settings.fullscreen = on; this.saveSettings();
    try { if (on && !document.fullscreenElement) void document.documentElement.requestFullscreen().catch(() => {}); else if (!on && document.fullscreenElement) void document.exitFullscreen().catch(() => {}); } catch { /* not supported */ }
  }
  /** Replaces {jump} and friends with the player's current keys. */
  label = (s: string) => s.replace(/\{(\w+)\}/g, (m, a) => (ACTIONS as readonly string[]).includes(a) ? this.input.label(a as Action) : m);

  step() {
    this.input.begin(); this.frames++;
    const t = this.top; if (t) { if (t.pause && this.input.pausePressed()) t.pause(); else t.update(); }
    this.input.end();
  }
  draw(c: CanvasRenderingContext2D) {
    let i = this.scenes.length - 1; while (i > 0 && this.scenes[i].overlay) i--;
    c.fillStyle = '#000'; c.fillRect(0, 0, VIEW_W, VIEW_H);
    for (; i >= 0 && i < this.scenes.length; i++) this.scenes[i].draw(c);
  }
}
