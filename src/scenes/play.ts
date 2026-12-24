import type { App, Scene } from '../game/app';
import { World, type WorldOpts } from '../game/world';
import { BY_ID, LAST, COUNT, ORDER, after, idAt, place } from '../levels';
import { addLife, addRoll, loseLife, newRun, type Run } from '../engine/save';
import { maxHeartsFor } from '../game/player';
import { renderWorld, drawHud, drawDialog, fmtTime } from '../game/render';
import { DT, RULES, VIEW_H, VIEW_W } from '../config/tuning';
import { drawText, textWidth } from '../engine/font';
import { STORY } from '../config/story';
import { rect } from '../game/ents';
import { drawGrab } from '../game/bosses2';
import { Menu, panel } from './menu';
import { SettingsScene } from './settings';
import type { TrackId } from '../engine/music';
import { CutsceneScene, jacksonIntro, reunion, ending } from './cutscenes';
import { InternetScene, MapScene, TitleScene } from './front';

export type Mode = 'run' | 'practice';
export class PlayScene implements Scene {
  world!: World; run: Run; t = 0; fade = 0.3; dying = -1; deathsHere = 0; lastCp = -2; replay: boolean; seenSpeech = -1; slow = 0; billDropped = false; capps: boolean[]; leaving = false;
  ghost: number[] | null; rec: number[] = []; recOk: boolean; bills = 0;
  /** Scripted input for automated tests: one bitmask per simulation step. */
  script: number[] | null = null; scriptI = 0; extra: WorldOpts = {};
  constructor(public app: App, public level: string, public mode: Mode, cp = -1, time = 0, extra: WorldOpts = {}) {
    this.run = mode === 'run' ? app.save.run! : newRun(); this.extra = extra;
    this.replay = mode === 'practice' || !!this.run.cleared[level];
    this.capps = this.run.capps[level]; this.ghost = app.save.records.ghosts[level] ?? null; this.recOk = cp < 0;
    this.make(cp, time);
  }
  enter() { this.app.audio.unsilence(); this.levelMusic(); }
  private levelMusic() { this.app.audio.music(BY_ID[this.level].music as TrackId); }
  private make(cp: number, time: number, gift = false) {
    const s = this.app.save.settings, r = this.app.save.records;
    this.world = World.make(BY_ID[this.level], {
      sprite: r.playAsViolet && (r.beaten) ? 'violet' : 'hammoudi', hearts: maxHeartsFor(s.extraHearts), hose: this.run.hose, reserve: this.run.reserve, checkpoint: cp, capps: this.capps,
      billTaken: !!this.run.bills[this.level], noBills: this.replay, seenSpeech: this.seenSpeech >= Math.max(0, cp - 9), startBill: this.mode === 'run' && !this.replay && ['nightshift', 'mainevent'].includes(this.level) && !this.run.gifts[this.level], holdGrab: s.holdGrab, seenCut: this.deathsHere > 0, permaGold: r.goldToggle && this.app.save.totalCapps >= COUNT * 3, gift, time, god: this.app.god, seed: 1 + ((time * 1000) | 0) + place(this.level) * 77, ...this.extra,
    });
    if (this.world.opts.permaGold) this.world.player.gold = 10;
    this.world.billDropped = this.billDropped;
  }
  private saveCp(cp: number) { if (this.mode !== 'run') return; this.run.checkpoint = { level: this.level, index: cp, time: this.world.time, capps: this.capps }; this.syncHose(); this.app.save.saveRun(); }
  private syncHose() { this.run.hose = this.world.player.hose; this.run.reserve = this.world.player.reserve; }
  pause() { if (this.leaving) return; this.app.audio.sfx('back'); this.app.push(new PauseScene(this.app, this)); }

  update() {
    const app = this.app, s = app.save.settings, w = this.world; this.t += DT; this.fade = Math.max(0, this.fade - DT);
    if (app.debug) this.debugKeys();
    if (this.dying >= 0) { this.dying += DT; if (this.dying > 0.42) this.respawn(); return; }
    w.opts.infiniteJumps = s.infiniteJumps; w.opts.holdGrab = s.holdGrab; w.opts.god = app.god || !!this.extra.god;
    let n = this.script ? app.fast : 1;
    if (!this.script) { this.slow += s.speed / 100; if (this.slow < 1) return; this.slow -= 1; }
    let bits = app.input.bits(); if (w.dialog && app.input.mouse.clicked) { w.prevBits = 0; bits |= 8; }
    while (n-- > 0 && this.app.top === this && this.dying < 0) {
      if (this.world.dialog) this.seenSpeech = Math.max(0, this.world.checkpoint - 9);
      if (this.script) { if (this.scriptI >= this.script.length) { bits = 0; } else bits = this.script[this.scriptI++]; }
      this.world.step(bits); this.handle();
      if (this.recOk && this.world.time * 10 > this.rec.length / 2 && this.rec.length < 12000) this.rec.push(Math.round(this.world.player.cx), Math.round(this.world.player.feet));
    }
  }
  private life() { if (this.replay) { this.app.audio.sfx('chime'); return; } if (addLife(this.run)) this.world.popup('1UP', this.world.player.cx, this.world.player.y - 14, '#8fe08a'); }
  private handle() {
    const w = this.world, app = this.app; const evs = w.events; w.events = [];
    for (const e of evs) switch (e.t) {
      case 'sfx': app.audio.sfx(e.id, e.vol); break;
      case 'voice': app.audio.voice(e.id); break;
      case 'music': if (e.id === 'none') app.audio.music(null); else if (e.id) app.audio.music(e.id as TrackId); else if (w.completeT < 0) { if (w.boss) app.audio.music(w.bossMusic as TrackId); else this.levelMusic(); } break;
      case 'roll': if (addRoll(this.run, !this.replay)) { w.popup('1UP', w.player.cx, w.player.y - 14, '#8fe08a'); app.audio.voice('short'); } break;
      case 'bill': if (e.gift) { this.run.gifts[this.level] = true; if (this.mode === 'run') app.save.saveRun(); } else if (e.hidden) this.run.bills[this.level] = true; else this.billDropped = true; this.bills++; this.life(); break;
      case 'steal': e.by.loot = Math.min(e.by.loot, this.run.rolls); this.run.rolls -= e.by.loot; break;
      case 'rollback': for (let i = 0; i < e.n; i++) if (addRoll(this.run, !this.replay)) w.popup('1UP', w.player.cx, w.player.y - 14, '#8fe08a'); break;
      case 'freed': this.run.freed[e.i] = true; if (this.mode === 'run') app.save.saveRun(); break;
      case 'capp': this.capps[e.i] = true; app.save.records.cappsEver[this.level][e.i] = true; app.save.saveRecords(); break;
      case 'checkpoint': this.saveCp(e.i); break;
      case 'died': this.dying = 0; this.billDropped = w.billDropped; app.audio.music(app.audio.currentTrack === 'gold' ? null : app.audio.currentTrack); break;
      case 'bossdown': if (this.level !== LAST) this.levelMusic(); break;
      case 'complete': this.finish(e.bonus); return;
      case 'reunion': app.push(new CutsceneScene(app, reunion, () => { app.pop(); this.levelMusic(); }, true)); break;
      case 'final': this.finishGame(); return;
    }
  }
  private respawn() {
    const w = this.world; this.dying = -1; const cp = w.checkpoint; const inf = this.app.save.settings.infiniteLives || this.mode === 'practice' || !!this.extra.god;
    const r = loseLife(this.run, inf);
    if (r === 'reset') { this.app.save.deleteRun(); this.app.go(new InternetScene(this.app)); return; }
    if (cp === this.lastCp) this.deathsHere++; else { this.lastCp = cp; this.deathsHere = 1; }
    this.run.reserve = w.player.reserve;
    if (this.mode === 'run') { if (this.run.checkpoint?.level === this.level) this.run.checkpoint.time = w.time; this.app.save.saveRun(); }
    const gift = this.deathsHere >= 2; this.make(cp, w.time, gift); this.fade = 0.25; if (this.app.audio.currentTrack !== (BY_ID[this.level].music as TrackId)) this.levelMusic();
  }
  private best(): boolean {
    const r = this.app.save.records, i = this.level, t = this.world.time; r.furthest = idAt(Math.max(place(r.furthest), place(after(this.level))));
    const isBest = r.best[i] === undefined || t < r.best[i]; if (isBest) { r.best[i] = t; if (this.recOk) r.ghosts[i] = this.rec; }
    this.app.save.saveRecords(); return isBest;
  }
  private finish(bonus: number) {
    this.leaving = true; const isBest = this.best(); this.syncHose(); let up = false;
    for (let i = 0; i < bonus; i++) if (addRoll(this.run, !this.replay)) up = true;
    if (this.mode === 'run') { this.run.cleared[this.level] = true; this.run.unlocked = idAt(Math.max(place(this.run.unlocked), place(after(this.level)))); this.run.checkpoint = null; this.app.save.saveRun(); }
    this.app.push(new ClearScene(this.app, this, bonus, isBest, up));
  }
  private finishGame() {
    this.leaving = true; this.best(); const r = this.app.save.records; const freed = this.run.freed; r.beaten = true; r.furthest = LAST; this.app.save.saveRecords(); if (this.mode === 'run') this.app.save.deleteRun();
    this.app.go(new CutsceneScene(this.app, ending(freed), null));
  }
  leave() { const a = this.app; if (this.mode === 'run') { this.syncHose(); a.save.saveRun(); } a.go(new MapScene(a, this.mode, this.level)); }
  retryLevel() { this.app.go(new PlayScene(this.app, this.level, this.mode, -1, 0)); }

  draw(c: CanvasRenderingContext2D) {
    const w = this.world, s = this.app.save.settings; const gi = Math.floor(w.time * 10) * 2; const g = this.ghost;
    renderWorld(c, w, { shake: this.app.top === this ? s.shake : 0, reducedFlash: s.reducedFlash, label: this.app.label, hitboxes: this.app.hitboxes, sprite: w.player.sprite, ghost: g && s.showTimer && gi > 0 && gi + 3 < g.length ? { x: g[gi], y: g[gi + 1], face: g[gi + 2] < g[gi] ? -1 : 1 } : null });
    drawHud(c, w, { lives: this.run.lives, rolls: this.run.rolls, showTimer: s.showTimer, infinite: s.infiniteLives || this.mode === 'practice' });
    if (this.t < 2.2 && w.checkpoint < 0 && !w.dialog) { const x = this.t < 0.25 ? (this.t / 0.25 - 1) * 384 : this.t > 1.9 ? (this.t - 1.9) / 0.3 * 384 : 0; rect(c, '#17121f', x, 84, 384, 40); rect(c, '#c8386a', x, 86, 384, 36); drawText(c, `LEVEL ${place(this.level)}`, 192 + x, 91, { align: 'center', color: '#ffe08a' }); drawText(c, STORY.levelNames[this.level], 192 + x, 103, { align: 'center', bold: true, scale: 1 }); }
    drawGrab(c, w, this.app.label); drawDialog(c, w, this.app.label);
    if (this.app.god) drawText(c, 'GOD', 6, 204, { color: '#6fe07a' });
    const f = this.dying >= 0 ? Math.min(1, this.dying / 0.36) : this.fade / 0.3; if (f > 0) iris(c, f, w.player.cx - w.cam.x, w.player.cy - w.cam.y);
  }
  private debugKeys() {
    const a = this.app, t = (k: string) => (a.input as unknown as { tapped: Set<string> }).tapped.has(k);
    if (t('KeyG')) a.god = !a.god; if (t('KeyH')) a.hitboxes = !a.hitboxes;
    // 1-9 and 0 jump to levels 1-10, with Shift held to levels 11 and up
    const hi = !!(a.input.bits() & 16); for (let i = 0; i < 10; i++) if (t('Digit' + i) && (i || 10) + (hi ? 10 : 0) <= ORDER.length) a.go(new PlayScene(a, idAt((i || 10) + (hi ? 10 : 0)), 'practice'));
    if (t('KeyN')) a.go(new PlayScene(a, this.level, 'practice', Math.min(this.world.checkpoint + 1, this.level === LAST ? 12 : 7)));
  }
}
/** Closing circle, drawn as pixel rows. */
export function iris(c: CanvasRenderingContext2D, f: number, x: number, y: number) {
  const r = Math.round((1 - f) * 260); c.fillStyle = '#000'; for (let yy = 0; yy < VIEW_H; yy += 2) { const d = yy - y; const w = Math.abs(d) < r ? Math.floor(Math.sqrt(r * r - d * d) / 2) * 2 : 0; if (!w) { c.fillRect(0, yy, VIEW_W, 2); continue; } c.fillRect(0, yy, Math.max(0, Math.round(x - w)), 2); c.fillRect(Math.round(x + w), yy, VIEW_W, 2); }
}

export class PauseScene implements Scene {
  overlay = true; menu: Menu;
  constructor(private app: App, private below: PlayScene | CutsceneScene) {
    const items = [{ label: 'Resume', ok: () => this.close() }, { label: 'Settings', ok: () => app.push(new SettingsScene(app)) }];
    if (below instanceof PlayScene) items.push({ label: 'Restart level', ok: () => below.retryLevel() }, { label: 'Leave to map', ok: () => below.leave() });
    else items.push({ label: 'Skip scene', ok: () => { this.close(); below.skip(); } });
    items.push({ label: 'Quit to title', ok: () => { if (below instanceof PlayScene && below.mode === 'run') app.save.saveRun(); app.go(new TitleScene(app)); } });
    this.menu = new Menu(items, 122, 88, 140, 6, 15);
  }
  private close() { this.app.pop(); this.app.audio.suspend(false); }
  update() { const i = this.app.input; if (i.menu('back') || i.menu('pause')) { this.app.audio.sfx('back'); this.close(); return; } this.menu.update(this.app); }
  draw(c: CanvasRenderingContext2D) { c.globalAlpha = 0.6; rect(c, '#0d0a14', 0, 0, VIEW_W, VIEW_H); c.globalAlpha = 1; panel(c, 112, 60, 160, 114); drawText(c, 'PAUSED', 192, 69, { align: 'center', bold: true, color: '#ffd84a' }); this.menu.draw(c, true); if (this.below instanceof PlayScene) drawText(c, 'Progress is saved at checkpoints', 192, 180, { align: 'center', color: '#c9c1ea' }); }
}

export class ClearScene implements Scene {
  overlay = true; menu: Menu; t = 0; copied = '';
  constructor(private app: App, private play: PlayScene, private bonus: number, private isBest: boolean, private up: boolean) {
    const next = () => app.go(new MapScene(app, play.mode, after(play.level), !play.replay));
    this.menu = new Menu([{ label: 'Continue', ok: next }, { label: 'Play again', ok: () => play.retryLevel() }, { label: 'Copy results', ok: () => this.copy() }], 122, 146, 140, 3, 14);
  }
  text() { const p = this.play; const n = p.capps.filter(Boolean).length; return `Flush Hour, level ${place(p.level)}: ${STORY.levelNames[p.level]}\nTime ${fmtTime(p.world.time)}${this.isBest ? ' (new best!)' : ''}\nIced capps ${n}/3, lives ${p.run.lives}, hearts left ${p.world.player.hearts}`; }
  private copy() {
    const s = this.text(); const ok = () => { this.copied = 'Copied! Paste it in Discord.'; };
    const fallback = () => { const a = document.createElement('textarea'); a.value = s; a.style.position = 'fixed'; a.style.opacity = '0'; document.body.appendChild(a); a.select(); let r = false; try { r = document.execCommand('copy'); } catch { /* blocked */ } a.remove(); if (r) ok(); else this.copied = 'The browser blocked the clipboard.'; };
    try { navigator.clipboard.writeText(s).then(ok, fallback); } catch { fallback(); }
  }
  update() { this.t += DT; this.play.world.step(0); this.play.world.events = []; if (this.t > 0.3) this.menu.update(this.app); }
  draw(c: CanvasRenderingContext2D) {
    const p = this.play; panel(c, 82, 34, 220, 162); drawText(c, 'LEVEL CLEAR!', 192, 42, { align: 'center', bold: true, color: '#ffd84a' }); drawText(c, STORY.levelNames[p.level], 192, 55, { align: 'center' });
    const row = (l: string, v: string, y: number, col = '#ffffff') => { drawText(c, l, 104, y, { color: '#c9c1ea' }); drawText(c, v, 280, y, { align: 'right', color: col }); };
    row('Time', fmtTime(p.world.time), 72); if (this.isBest) drawText(c, 'NEW BEST', 280 - textWidth(fmtTime(p.world.time)) - 8, 72, { align: 'right', color: '#6fe07a' });
    row('Iced capps', `${p.capps.filter(Boolean).length} / 3`, 85); row('Flush bonus', `+${this.bonus} rolls`, 98); row('Lives', `${p.run.lives}`, 111); if (this.up) drawText(c, '1UP!', 250, 111, { align: 'right', color: '#8fe08a' });
    drawText(c, this.copied || (p.replay ? 'Replays do not give extra lives' : ''), 192, 126, { align: 'center', color: '#ffe08a' }); this.menu.draw(c, true);
  }
}
void RULES;
