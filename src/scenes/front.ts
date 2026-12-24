import type { App, Scene } from '../game/app';
import { DT, VIEW_H, VIEW_W } from '../config/tuning';
import { STORY } from '../config/story';
import { THEMES, drawChar, drawObj, drawTile, makeCanvas } from '../engine/sprites';
import { drawText, textWidth, wrapText } from '../engine/font';
import { Snow, drawBackdrop } from '../game/background';
import { fmtTime } from '../game/render';
import { pxDisc, pxLine, rect } from '../game/ents';
import { newRun } from '../engine/save';
import { Menu, panel, type Item } from './menu';
import { SettingsScene } from './settings';
import { PlayScene, type Mode } from './play';
import { CutsceneScene, PHOTO, PHOTO_X, intro, jacksonIntro } from './cutscenes';
import { COUNT, FIRST, ORDER, idAt, place } from '../levels/order';

type C = CanvasRenderingContext2D;
const DARK = '#17121f';

/** The Christmas card, shown on every launch. */
export class CardScene implements Scene {
  t = 0; snow = new Snow(110);
  constructor(private app: App) {}
  enter() { this.app.audio.music('club'); }
  update() { this.t += DT; this.snow.step(DT); const i = this.app.input; if (this.t > 1 && (i.anyKey)) { this.app.audio.sfx('ok'); this.app.go(new TitleScene(this.app)); } }
  draw(c: C) {
    rect(c, '#14213d', 0, 0, VIEW_W, VIEW_H); this.snow.draw(c);
    rect(c, DARK, 44, 16, 296, 176); rect(c, '#b8263a', 45, 17, 294, 174); rect(c, '#d9485a', 45, 17, 294, 1); rect(c, '#f7f0e0', 51, 23, 282, 162);
    for (let x = 54; x < 330; x += 6) rect(c, x % 12 ? '#3f8f5a' : '#b8263a', x, 26, 3, 1); rect(c, '#dfe6f4', 51, 174, 282, 11); for (let x = 51; x < 333; x += 5) rect(c, '#dfe6f4', x, 173, 3, 1);
    drawText(c, STORY.cardHeading, 192, 36, { align: 'center', bold: true, scale: 2, color: '#b8263a', shadow: '#e8c8b8' });
    const [a, b] = STORY.card.split(/(?<=Club,) /); const lines = b ? [a, ...wrapText(b, 210)] : wrapText(STORY.card, 240); lines.forEach((l, i) => drawText(c, l, 192, 62 + i * 13, { align: 'center', color: '#3b2f44', shadow: null }));
    // two rows: the tall ones stand at the back on a snow bank
    const row = (cast: [string, number][], y: number) => { for (const [id, x] of cast) drawChar(c, id, Math.floor(this.t / 2 + x) % 3 === 0 ? 'cheer' : 'idle', this.t + x, x, y, {}, 3); };
    row([['eric', 84], ['adam', 134], ['arsh', 216], ['marko', 176], ['zein', 301], ['julian', 252]], 156); rect(c, '#dfe6f4', 51, 156, 282, 18); rect(c, '#c3cee4', 51, 157, 282, 1); for (let x = 51; x < 333; x += 7) rect(c, '#dfe6f4', x, 155, 4, 1);
    row([['moe', 104], ['rooch', 148], ['hammoudi', 184], ['violet', 212], ['youssef', 250]], 180);
    if (this.t > 1 && Math.floor(this.t * 1.6) % 2) drawText(c, 'Press any key', 192, 200, { align: 'center', color: '#c9d4f2' });
  }
}

function logo(c: C, y: number, t: number) {
  const s = STORY.title; const b = Math.round(Math.sin(t * 1.6) * 1.5);
  drawText(c, s, 192, y + b, { align: 'center', bold: true, scale: 4, color: '#5ec8ff', outline: DARK }); 
  drawText(c, s, 192, y + b - 2, { align: 'center', bold: true, scale: 4, color: '#ffffff', shadow: null });
  rect(c, DARK, 118, y + 36 + b, 148, 15); rect(c, '#c8386a', 119, y + 37 + b, 146, 13); drawText(c, STORY.subtitle, 192, y + 40 + b, { align: 'center', bold: true, color: '#ffe08a' });
}
export class TitleScene implements Scene {
  t = 0; snow = new Snow(80); menu!: Menu; confirm: Menu | null = null;
  constructor(private app: App) { this.build(); }
  enter() { this.app.audio.unsilence(); this.app.audio.suspend(false); this.app.audio.music('club'); }
  private build() {
    const a = this.app, sv = a.save; const items: Item[] = [];
    if (sv.run) items.push({ label: 'Continue', ok: () => a.go(new MapScene(a, 'run', sv.run!.checkpoint?.level ?? sv.run!.unlocked)) });
    items.push({ label: 'New run', ok: () => { if (sv.run) this.confirm = new Menu([{ label: 'Start over', ok: () => this.fresh() }, { label: 'Keep my run', ok: () => { this.confirm = null; } }], 132, 120, 120, 2, 14); else this.fresh(); } });
    if (sv.records.beaten) items.push({ label: 'Practice Mode', ok: () => a.go(new MapScene(a, 'practice', FIRST)) }, { label: 'Extras', ok: () => a.push(new ExtrasScene(a)) });
    items.push({ label: 'Settings', ok: () => a.push(new SettingsScene(a)) }, { label: 'Christmas card', ok: () => a.go(new CardScene(a)) });
    this.menu = new Menu(items, 132, 178 - items.length * 13, 120, 7, 13);
  }
  private fresh() { const a = this.app; a.save.run = newRun(); a.save.saveRun(); a.go(new CutsceneScene(a, intro, () => { a.save.run!.seenIntro = true; a.save.saveRun(); a.go(new MapScene(a, 'run', FIRST)); })); }
  update() { this.t += DT; this.snow.step(DT); if (this.confirm) { if (this.app.input.menu('back')) this.confirm = null; else this.confirm.update(this.app); return; } this.menu.update(this.app); }
  draw(c: C) {
    drawBackdrop(c, 'moon', this.t * 12, 0); for (let x = -(Math.floor(this.t * 24) % 16); x < VIEW_W; x += 16) { drawTile(c, 'ground_moon', 0, x, 190); drawTile(c, 'ground_moon', 1, x, 206); rect(c, '#eef2ff', x, 188, 16, 3); rect(c, '#ffffff', x + 3, 187, 9, 1); }
    drawChar(c, this.app.save.records.playAsViolet ? 'violet' : 'hammoudi', 'run', this.t, 70, 189, {}, 11); drawChar(c, 'rooch', 'run', this.t + 0.3, 36, 189, {}, 11); drawChar(c, 'zein', 'run', this.t, 330, 189, {}, 11);
    logo(c, 22, this.t); this.snow.draw(c);
    const m = this.menu; panel(c, m.x - 8, m.y - 7, m.w + 16, m.items.length * m.rowH + 14); m.draw(c, true);
    drawText(c, `Furthest level: ${place(this.app.save.records.furthest)}`, 6, 204, { color: '#c9c1ea' }); drawText(c, STORY.finalLine, 378, 204, { align: 'right', color: '#c9c1ea' });
    if (this.confirm) { c.globalAlpha = 0.6; rect(c, '#0d0a14', 0, 0, VIEW_W, VIEW_H); c.globalAlpha = 1; panel(c, 72, 82, 240, 76, '#3a2d50'); drawText(c, 'Your current run will be replaced.', 192, 98, { align: 'center' }); this.confirm.draw(c, true); }
  }
}

const NODES: [number, number][] = [[28, 134], [80, 142], [132, 134], [184, 142], [236, 134], [290, 142], [348, 128], [312, 90], [258, 94], [204, 86], [150, 94], [96, 86], [40, 82], [112, 42], [262, 44]];
const LAND: Record<string, string> = { legday: '#c5cad8', splash: '#e6d3a4', sockhop: '#7d2743', depths: '#2b5d6b', stretch: '#b7b0a0', nightshift: '#3b2a68', catdog: '#5fa85a', fender: '#7c8496', lunch: '#c4503a', woods: '#2b2f66', mainevent: '#4a2a4e', lagspike: '#22344f', jackson: '#3a3644', groupchat: '#3b3f58', tower: '#6b4a18' };
let mapBg: HTMLCanvasElement | null = null;
/** One small landmark per level, drawn around its number. */
const MARK: Record<string, (c: C, x: number, y: number) => void> = {
  legday: (c, x, y) => { rect(c, DARK, x - 9, y - 15, 18, 3); rect(c, '#e23b4e', x - 11, y - 19, 4, 11); rect(c, '#e23b4e', x + 7, y - 19, 4, 11); },
  splash: (c, x, y) => { rect(c, '#2f8fd0', x - 14, y + 12, 28, 5); rect(c, '#d8f6ff', x - 12, y + 12, 9, 1); rect(c, '#8a6a4a', x + 10, y - 18, 2, 14); rect(c, '#ff6fa8', x + 3, y - 20, 16, 4); },
  sockhop: (c, x, y) => { pxDisc(c, '#c5bfe4', x - 3, y - 15, 6); rect(c, '#ffffff', x - 5, y - 18, 2, 2); rect(c, '#ff8fc4', x - 1, y - 14, 2, 2); },
  depths: (c, x, y) => { rect(c, '#e8ecf5', x + 8, y - 19, 9, 13); rect(c, '#b0b8cc', x + 6, y - 22, 13, 4); },
  stretch: (c, x, y) => { rect(c, '#23202c', x - 11, y - 22, 22, 13); rect(c, '#ffe45c', x - 8, y - 18, 4, 4); rect(c, '#ff8fc4', x, y - 18, 4, 4); },
  nightshift: (c, x, y) => { for (const [o, h] of [[-14, 14], [-7, 20], [8, 16]]) { rect(c, '#17102c', x + o, y - 8 - h + 6, 6, h); rect(c, '#ffd84a', x + o + 2, y - h + 2, 1, 1); } pxDisc(c, '#c9b6fa', x + 3, y - 17, 4); pxDisc(c, '#c9b6fa', x + 7, y - 20, 3); },
  catdog: (c, x, y) => { for (const d of [-15, 13]) { rect(c, '#4a3a2a', x + d, y - 8, 2, 9); pxDisc(c, '#2f6f4a', x + d + 1, y - 12, 6); } },
  fender: (c, x, y) => { rect(c, DARK, x - 9, y - 21, 12, 5); rect(c, DARK, x - 14, y - 17, 24, 7); rect(c, '#e23b4e', x - 13, y - 16, 22, 4); pxDisc(c, DARK, x - 8, y - 11, 2); pxDisc(c, DARK, x + 5, y - 11, 2); rect(c, '#ff7a3a', x + 14, y - 14, 4, 5); },
  lunch: (c, x, y) => { rect(c, '#e0a860', x - 10, y - 21, 20, 5); rect(c, '#6fcf5a', x - 11, y - 16, 22, 2); rect(c, '#c8323e', x - 10, y - 14, 20, 2); rect(c, '#e0a860', x - 10, y - 12, 20, 3); },
  woods: (c, x, y) => { pxDisc(c, '#eef0ff', x + 12, y - 15, 5); for (const d of [-16, -8]) for (let k = 0; k < 12; k++) rect(c, '#151839', x + d - k / 3, y - 18 + k, k * 0.66 + 1, 1); },
  mainevent: (c, x, y) => { for (const d of [-14, 11]) rect(c, '#e8e8f2', x + d, y - 22, 3, 14); for (const [o, col] of [[-20, '#e23b4e'], [-16, '#ffffff'], [-12, '#3f72d8']] as [number, string][]) rect(c, col, x - 11, y + o, 22, 1); },
  lagspike: (c, x, y) => { for (const d of [-16, 8]) { rect(c, '#0c1424', x + d, y - 21, 9, 15); for (let k = 0; k < 3; k++) rect(c, ['#5df0c4', '#ff5d6c'][k % 2], x + d + 2, y - 18 + k * 4, 5, 1); } },
  jackson: (c, x, y) => { rect(c, '#8a8276', x - 17, y - 17, 5, 13); rect(c, '#8a8276', x + 12, y - 17, 5, 13); for (let k = -14; k < 14; k++) rect(c, '#17121f', x + k, y - 17 - Math.round(Math.sqrt(196 - k * k) / 3), 1, 2); },
  groupchat: (c, x, y) => { for (const [ox, oy, w, col] of [[-15, -21, 18, '#8f9bff'], [-4, -13, 20, '#e8ecff']] as [number, number, number, string][]) { rect(c, DARK, x + ox - 1, y + oy - 1, w + 2, 8); rect(c, col, x + ox, y + oy, w, 6); rect(c, DARK, x + ox + 3, y + oy + 2, w - 8, 1); } },
  tower: (c, x, y) => { rect(c, DARK, x + 14, y - 27, 17, 36); rect(c, '#ffd84a', x + 15, y - 26, 15, 34); rect(c, '#c8942a', x + 25, y - 26, 5, 34); for (let k = 0; k < 5; k++) { rect(c, DARK, x + 17, y - 22 + k * 6, 3, 3); rect(c, DARK, x + 22, y - 22 + k * 6, 3, 3); } rect(c, '#ff5d6c', x + 21, y - 29, 2, 3); },
};
function paintMap(): HTMLCanvasElement {
  const [cv, c] = makeCanvas(VIEW_W, VIEW_H); rect(c, '#2f8fd0', 0, 0, VIEW_W, VIEW_H); for (let i = 0; i < 130; i++) rect(c, '#5eb4e6', (i * 83) % VIEW_W, (i * 47) % VIEW_H, 7, 1);
  for (const [x, y] of NODES) pxDisc(c, '#1f6fa8', x, y + 5, 28); for (const [x, y] of NODES) pxDisc(c, '#f4e6c0', x, y + 3, 25); NODES.forEach(([x, y], i) => pxDisc(c, LAND[idAt(i + 1)], x, y + 1, 22));
  NODES.forEach(([x, y], i) => { if (!i) return; const a = NODES[i - 1]; const n = Math.hypot(x - a[0], y - a[1]); for (let k = 0; k < n; k += 7) { const px = a[0] + (x - a[0]) * k / n, py = a[1] + (y - a[1]) * k / n; rect(c, DARK, px - 2, py - 1, 5, 4); rect(c, '#fff6d8', px - 1, py, 3, 2); } });
  NODES.forEach(([x, y], i) => MARK[idAt(i + 1)]?.(c, x, y)); return cv;
}
export class MapScene implements Scene {
  sel: number; hx: number; hy: number; t = 0; rt = 0; face = 1; back = false;
  constructor(private app: App, private mode: Mode, start: string = FIRST, advance = false) { this.sel = Math.max(1, Math.min(this.max, place(start))); const f = NODES[(advance ? Math.max(1, this.sel - 1) : this.sel) - 1]; this.hx = f[0]; this.hy = f[1]; }
  get max() { return this.mode === 'practice' ? COUNT : place(this.app.save.run?.unlocked ?? FIRST); }
  enter() { this.app.audio.unsilence(); this.app.audio.suspend(false); this.app.audio.music('map'); }
  private play() {
    const a = this.app, r = a.save.run, l = idAt(this.sel); a.audio.sfx('ok'); const cp = this.mode === 'run' && r?.checkpoint?.level === l ? r.checkpoint : null;
    const start = () => a.go(new PlayScene(a, l, this.mode, cp ? cp.index : -1, cp ? cp.time : 0)); if (l === 'jackson' && !cp) a.go(new CutsceneScene(a, jacksonIntro, start)); else start();
  }
  update() {
    this.t += DT; this.rt += DT; const i = this.app.input; const [tx, ty] = NODES[this.sel - 1]; const dx = tx - this.hx, dy = ty - this.hy, d = Math.hypot(dx, dy); if (d > 2) { this.hx += dx / d * 2.4; this.hy += dy / d * 2.4; if (dx) this.face = dx < 0 ? -1 : 1; } else { this.hx = tx; this.hy = ty; }
    let n = this.sel; if (i.menu('right') || i.menu('up')) n++; if (i.menu('left') || i.menu('down')) n--;
    const m = i.mouse; const hit = NODES.findIndex(([x, y]) => Math.hypot(m.x - x, m.y - y) < 15) + 1; if (m.clicked && hit) { if (hit === this.sel) return this.play(); n = hit; } if (m.clicked && !hit && m.y > 184) return this.play();
    if (n !== this.sel) { if (n >= 1 && n <= this.max) { this.sel = n; this.rt = 0; this.app.audio.sfx('move'); } else this.app.audio.sfx('deny'); }
    if (i.menu('ok')) return this.play(); if (i.menu('back') || i.menu('pause')) { this.app.audio.sfx('back'); this.app.go(new TitleScene(this.app)); }
  }
  draw(c: C) {
    mapBg ??= paintMap(); c.drawImage(mapBg, 0, 0); const sv = this.app.save, run = sv.run;
    NODES.forEach(([x, y], k) => { const l = k + 1, open = l <= this.max, done = this.mode === 'practice' || !!run?.cleared[idAt(l)]; rect(c, DARK, x - 9, y - 7, 19, 15); rect(c, !open ? '#6a6480' : done ? '#6fe07a' : '#ffd84a', x - 8, y - 6, 17, 13); rect(c, !open ? '#57516c' : done ? '#3fa85a' : '#c8942a', x - 8, y + 3, 17, 4); drawText(c, String(l), x + 1, y - 3, { align: 'center', color: open ? '#ffffff' : '#a89fc8', outline: open ? DARK : null }); });
    drawChar(c, sv.records.playAsViolet && sv.records.beaten ? 'violet' : 'hammoudi', this.hx === NODES[this.sel - 1][0] ? 'idle' : 'run', this.t, this.hx, this.hy - 5, { flip: this.face < 0 }, this.hx === NODES[this.sel - 1][0] ? 3 : 11);
    rect(c, DARK, 0, 0, VIEW_W, 15); drawText(c, this.mode === 'practice' ? 'PRACTICE MODE' : 'WORLD MAP', 6, 4, { color: '#ffd84a', bold: true }); if (run && this.mode === 'run') { drawObj(c, 'extra_life', 0, 262, 15); drawText(c, 'x' + run.lives, 275, 4); drawObj(c, 'tp_roll', 0, 304, 15); drawText(c, 'x' + run.rolls, 313, 4); } drawObj(c, 'iced_capp', 0, 344, 18); drawText(c, `${sv.totalCapps}/${COUNT * 3}`, 354, 4);
    rect(c, DARK, 0, 163, VIEW_W, 13); rect(c, '#2a2440', 0, 164, VIEW_W, 11); { const s = STORY.radio[idAt(this.sel)], tw = textWidth(s) + 90, q = Math.max(0, this.rt - 1.2) * 34 % tw; for (const o of [0, tw]) drawText(c, s, 52 + o - q, 166, { color: '#ffe08a', shadow: null }); rect(c, '#a8203a', 0, 164, 46, 11); drawText(c, 'RADIO', 23, 166, { align: 'center', shadow: null, bold: true }); }
    panel(c, 0, 176, VIEW_W, 40); const l = this.sel, k = idAt(l); drawText(c, `${l}  ${STORY.levelNames[k]}`, 10, 183, { bold: true, color: '#ffe08a' }); const best = sv.records.best[k]; drawText(c, best === undefined ? 'Best: --' : `Best: ${fmtTime(best)}`, 10, 197, { color: '#c9c1ea' });
    const capps = this.mode === 'run' ? run?.capps[k] : sv.records.cappsEver[k]; for (let i = 0; i < 3; i++) drawObj(c, 'iced_capp', 0, 150 + i * 16, 209, { variant: capps?.[i] ? 'n' : 'grey', alpha: capps?.[i] ? 1 : 0.6 }); if (this.mode === 'run' && run?.checkpoint?.level === k) drawText(c, 'From checkpoint', 205, 197, { color: '#6fe07a' });
    else if (this.mode === 'run' && run?.cleared[k]) drawText(c, 'Cleared (replay)', 205, 197, { color: '#6fe07a' }); drawText(c, 'Enter: play   Esc: title', 376, 184, { align: 'right' });
  }
}

/** Out of lives. No explanation, on purpose. */
export class InternetScene implements Scene {
  t = 0; constructor(private app: App) {}
  enter() { this.app.audio.silence(); }
  update() { this.t += DT; if (this.t > 3.5 || this.t > 1 && this.app.input.anyKey) this.app.go(new TitleScene(this.app)); }
  draw(c: C) { rect(c, '#000000', 0, 0, VIEW_W, VIEW_H); if (this.t >= 0.5) drawText(c, STORY.outOfLives, 192, 104, { align: 'center', color: '#ffffff', shadow: null }); }
}

export class CreditsScene implements Scene {
  t = 0; y = 0; end = 0; constructor(private app: App, private won = false) {}
  enter() { this.app.audio.music('clubboss'); }
  static CAST = ['hammoudi', 'violet', 'rooch', 'youssef', 'moe', 'marko', 'julian', 'eric', 'adam', 'arsh', 'zein'];
  update() { this.t += DT; const i = this.app.input; const fast = i.bits() & 8 || i.mouse.down; const last = this.len(); if (this.y < last) this.y += fast ? 2.2 : 0.55; else { this.end += DT; if (this.end > 2 && i.anyKey) this.app.go(new TitleScene(this.app)); } if (i.menu('back')) this.y = last; }
  pause?: undefined;
  private len() { return 216 + CreditsScene.CAST.length * 76 + 400; }
  draw(c: C) {
    drawBackdrop(c, 'party', this.t * 8, 0); c.globalAlpha = 0.62; rect(c, '#120a1a', 60, 0, 264, VIEW_H); c.globalAlpha = 1; let y = 216 - this.y;
    if (y > -60) { drawText(c, STORY.title, 192, y, { align: 'center', bold: true, scale: 2, color: '#5ec8ff' }); drawText(c, STORY.subtitle, 192, y + 20, { align: 'center', bold: true, color: '#ffe08a' }); } y += 60;
    CreditsScene.CAST.forEach((id, i) => { const Y = y + i * 76; if (Y < -90 || Y > 230) return; const l = i % 2 === 0; const x = l ? 118 : 266; drawChar(c, id, 'cheer', this.t + i * 0.2, x, Y + 62, { flip: !l }, 5); drawChar(c, id, 'cheer', this.t + i * 0.2 + 0.2, l ? 30 : 354, Y + 62, { flip: l, alpha: 1 }, 5); const tx = l ? 160 : 224; drawText(c, STORY.names[id], tx, Y + 34, { align: l ? 'left' : 'right', bold: false, color: '#ffe08a' }); drawText(c, STORY.creditsRoles[id], tx, Y + 47, { align: l ? 'left' : 'right' }); }); y += CreditsScene.CAST.length * 76 + 10;
    if (y < 240) { drawText(c, 'ALSO DANCING', 192, y, { align: 'center', color: '#ffe08a' }); const b = Math.floor(this.t * 5) % 2; const f = Math.floor(this.t * 5) % 2; drawObj(c, 'floatmingo', f, 100, y + 56 - b * 4); drawObj(c, 'plunger_snapper', f, 140, y + 56 - (1 - b) * 4); drawObj(c, 'headset_bat', f, 178, y + 44 - b * 5); drawObj(c, 'shade_crawler', f, 222, y + 56 - (1 - b) * 3, { flip: true }); drawObj(c, 'shade_brute', f, 278, y + 58 - b * 3, { flip: true }); drawObj(c, 'cat_paw', 0, 106, y + 116 - b * 6); drawObj(c, 'dog_paw', 0, 276, y + 116 - (1 - b) * 6); drawObj(c, 'cloud_goblin', f, 96, y + 160 - b * 4); drawObj(c, 'raccoon', f, 142, y + 162 - (1 - b) * 4); drawChar(c, 'shoplifter', 'cheer', this.t, 188, y + 162, {}, 5); drawObj(c, 'flying_pickle', f, 230, y + 152 - b * 6); drawObj(c, 'meatball', Math.floor(this.t * 6) % 4, 274, y + 162); } y += 190;
    STORY.creditsLines.forEach((l, i) => drawText(c, l, 192, y + i * 16, { align: 'center' })); 
    if (this.y >= this.len()) { const a = Math.min(1, this.end); if (a > 0.1) { rect(c, DARK, 60, 80, 264, 50); drawText(c, STORY.finalLine, 192, 97, { align: 'center', bold: true, scale: 2, color: '#ffffff' }); } PHOTO.forEach((id, i) => drawChar(c, id, 'cheer', this.t + i * 0.13, PHOTO_X[i], 212, { flip: i > 5 }, 5)); if (this.end > 2 && this.won) drawText(c, 'Unlocked: Practice Mode and play as Violet', 192, 60, { align: 'center', color: '#6fe07a' }); }
  }
}

export class ExtrasScene implements Scene {
  overlay = true; menu: Menu;
  constructor(private app: App) {
    const r = app.save.records, all = app.save.totalCapps >= COUNT * 3; const sv = () => app.save.saveRecords();
    this.menu = new Menu([{ label: 'Play as Violet', value: () => r.playAsViolet ? 'ON' : 'OFF', side: () => { r.playAsViolet = !r.playAsViolet; sv(); }, hint: 'Unlocked by beating the game' },
      { label: 'Permanent Golden Hose', value: () => !all ? 'LOCKED' : r.goldToggle ? 'ON' : 'OFF', side: () => { if (all) { r.goldToggle = !r.goldToggle; sv(); } }, off: !all }, { label: all ? 'Secret screen' : `Secret screen (${app.save.totalCapps}/${COUNT * 3} iced capps)`, off: !all, ok: () => app.go(new SecretScene(app)) },
      { label: 'Credits', ok: () => app.go(new CreditsScene(app)) }, { label: 'Back', ok: () => app.pop() }], 82, 74, 220, 6, 15);
  }
  update() { if (this.app.input.menu('back')) { this.app.audio.sfx('back'); this.app.pop(); return; } this.menu.update(this.app); }
  draw(c: C) { c.globalAlpha = 0.7; rect(c, '#0d0a14', 0, 0, VIEW_W, VIEW_H); c.globalAlpha = 1; panel(c, 72, 46, 240, 118); drawText(c, 'EXTRAS', 192, 55, { align: 'center', bold: true, color: '#ffd84a' }); this.menu.draw(c); }
}
export class SecretScene implements Scene {
  t = 0; snow = new Snow(60); constructor(private app: App) {}
  enter() { this.app.audio.music('gold'); }
  update() { this.t += DT; this.snow.step(DT); if (this.t > 1 && this.app.input.anyKey) this.app.go(new TitleScene(this.app)); }
  draw(c: C) { drawBackdrop(c, 'shore', 60, 0); this.snow.draw(c); for (let i = 0; i < 45; i++) drawObj(c, 'iced_capp', 0, 20 + (i % 15) * 24.6, 24 + Math.floor(i / 15) * 20 + Math.round(Math.sin(this.t * 4 + i) * 2)); panel(c, 52, 68, 280, 78); drawText(c, STORY.secretTitle, 192, 76, { align: 'center', bold: true, color: '#ffd84a' }); wrapText(STORY.secret, 256).forEach((l, i) => drawText(c, l, 192, 91 + i * 11, { align: 'center' })); for (let x = 0; x < VIEW_W; x += 16) { drawTile(c, 'ground_shore', 0, x, 200); } PHOTO.forEach((id, i) => drawChar(c, id, 'cheer', this.t + i * 0.1, PHOTO_X[i], 200, {}, 5)); }
}
void THEMES; void pxLine; void ORDER;
