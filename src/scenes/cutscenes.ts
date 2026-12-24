import type { App, Scene } from '../game/app';
import { BIT } from '../engine/input';
import { DT, VIEW_H, VIEW_W } from '../config/tuning';
import { drawChar, drawObj, drawTile } from '../engine/sprites';
import { drawText } from '../engine/font';
import { drawBubble, rect, pxDisc } from '../game/ents';
import { drawBackdrop } from '../game/background';
import { STORY } from '../config/story';
import type { SfxId } from '../engine/audio';
import type { TrackId } from '../engine/music';
import { CreditsScene } from './front';
import { PauseScene } from './play';

const FLOOR = 176;
class Actor { x = 0; y = FLOOR; tx: number | null = null; speed = 60; anim = 'idle'; face = 1; t = Math.random(); talk = ''; vy = 0; hidden = false; fps = 4; sit = 1; z = 0; float = 0;
  constructor(public id: string, public obj = false) {} }
type Script = (s: CutsceneScene) => Generator<void, void, void>;

/** Runs a small scripted scene. Any line can be advanced, and the whole thing can be skipped. */
export class CutsceneScene implements Scene {
  actors: Actor[] = []; theme = 'shore'; camX = 0; fade = 1; fadeTo = 0; t = 0; shake = 0; pressed = 0; prev = 0; gen: Generator<void, void, void>; cctv = false; caption = ''; ground = true; done = false; snow = false; dark = 0;
  constructor(public app: App, private script: Script, private after: (() => void) | null, private inline = false) { this.gen = script(this); }
  enter() { this.app.audio.unsilence(); }
  pause() { this.app.audio.sfx('back'); this.app.push(new PauseScene(this.app, this)); }
  skip() { if (this.done) return; this.done = true; if (this.after) this.after(); else this.app.go(new CreditsScene(this.app, true)); }
  update() {
    this.t += DT; const b = this.app.input.bits(); this.pressed = b & ~this.prev; this.prev = b; if (this.app.input.mouse.clicked) this.pressed |= BIT.jump;
    if (this.pressed & BIT.swap && this.t > 0.2) return this.skip();
    this.fade += Math.max(-0.05, Math.min(0.05, this.fadeTo - this.fade)); this.shake = Math.max(0, this.shake - DT);
    for (const a of this.actors) { a.t += DT; if (a.tx !== null) { const d = a.tx - a.x, s = a.speed * DT; if (Math.abs(d) <= s) { a.x = a.tx; a.tx = null; if (a.anim === 'run') a.anim = 'idle'; } else a.x += Math.sign(d) * s; } if (a.vy || a.y < FLOOR && !a.float) { a.vy += 850 * DT; a.y += a.vy * DT; if (a.y >= FLOOR) { a.y = FLOOR; a.vy = 0; } } }
    if (this.gen.next().done && !this.done) this.skip();
  }
  // ---- script helpers ----
  add(id: string, x: number, o: Partial<Actor> = {}, obj = false) { const a = new Actor(id, obj); a.x = x; Object.assign(a, o); this.actors.push(a); this.actors.sort((p, q) => p.z - q.z); return a; }
  *wait(s: number) { let t = 0; while (t < s) { t += DT; yield; } }
  *say(a: Actor, text: string) { a.talk = ''; let t = 0; this.app.audio.sfx('move'); const sh = a.anim; if (a.anim === 'idle') a.anim = 'cheer'; for (;;) { t += DT; a.talk = text.slice(0, Math.floor(t * 60)) || ' '; if (this.pressed & (BIT.jump | BIT.attack)) { if (t * 60 < text.length) t = 99; else break; } if (t < 90 && t * 60 > text.length + 200) break; if (t >= 99 && t > 103) break; yield; } a.talk = ''; if (a.anim === 'cheer' && sh === 'idle') a.anim = 'idle'; yield; }
  *walk(a: Actor, x: number, speed = 80) { a.tx = x; a.speed = speed; a.anim = 'run'; a.face = x < a.x ? -1 : 1; while (a.tx !== null) yield; }
  go(a: Actor, x: number, speed = 80, anim = 'run') { a.tx = x; a.speed = speed; a.anim = anim; }
  *fadeOut() { this.fadeTo = 1; while (this.fade < 0.99) yield; }
  *fadeIn() { this.fadeTo = 0; while (this.fade > 0.05) yield; }
  sfx(id: SfxId) { this.app.audio.sfx(id); }
  music(id: TrackId | null) { this.app.audio.music(id); }
  scene(theme: string, camX = 0) { this.actors = []; this.theme = theme; this.camX = camX; }

  draw(c: CanvasRenderingContext2D) {
    const sx = this.shake > 0 && this.app.save.settings.shake ? Math.round((Math.random() - 0.5) * 4) : 0;
    drawBackdrop(c, this.theme, this.camX, 0);
    if (this.dark) { c.globalAlpha = this.dark; rect(c, '#05040a', 0, 0, VIEW_W, VIEW_H); c.globalAlpha = 1; }
    for (let x = 0; x < VIEW_W; x += 16) for (let y = 0; y < 3; y++) drawTile(c, 'ground_' + this.theme, y ? 1 : 0, x + sx, FLOOR + y * 16);
    for (const a of this.actors) { if (a.hidden) continue; if (a.id === 'lamp_post') { c.globalAlpha = 0.12; pxDisc(c, '#ffd98a', a.x, a.y - 50, 42); pxDisc(c, '#ffd98a', a.x, a.y - 50, 26); c.globalAlpha = 1; } if (a.obj) drawObj(c, a.id, 0, a.x + sx, a.y, { flip: a.face < 0 }); else if (a.id === 'shade_crawler' || a.id === 'shade_brute') drawObj(c, a.id, Math.floor(a.t * 6) % 2, a.x + sx, a.y, { flip: a.face < 0 }); else drawChar(c, a.id, a.anim, a.t, a.x + sx, a.y, { flip: a.face < 0, sy: a.sit }, a.anim === 'run' ? 11 : a.fps); }
    for (const a of this.actors) if (a.talk) drawBubble(c, a.talk, a.x, a.y - (a.id === 'zein' ? 72 : a.id === 'moe' ? 36 : a.id === 'adam' ? 52 : 46), 180);
    if (this.cctv) { const col = '#c8e0c8'; for (const [x, y, dx, dy] of [[14, 14, 1, 1], [369, 14, -1, 1], [14, 201, 1, -1], [369, 201, -1, -1]]) { rect(c, col, dx > 0 ? x : x - 17, y, 18, 1); rect(c, col, x, dy > 0 ? y : y - 11, 1, 12); } drawText(c, 'CAM 09  JACKSON PARK', 22, 20, { color: col }); if (Math.floor(this.t * 2) % 2) { pxDisc(c, '#ff3b4e', 350, 24, 3); } drawText(c, 'REC', 342, 20, { color: col, align: 'right' }); c.globalAlpha = 0.12; for (let y = 0; y < VIEW_H; y += 3) rect(c, '#000', 0, y, VIEW_W, 1); c.globalAlpha = 1; }
    if (this.caption) drawText(c, this.caption, 192, 36, { align: 'center', bold: true, color: '#ffe08a', outline: '#17121f' });
    if (this.fade > 0.02) { const h = Math.round(this.fade * VIEW_H / 2); rect(c, '#000', 0, 0, VIEW_W, h); rect(c, '#000', 0, VIEW_H - h, VIEW_W, h); }
    drawText(c, this.app.label('{jump}: next   {swap}: skip'), 378, 205, { align: 'right', color: '#c9c1ea' }); void this.inline;
  }
}

export const intro: Script = function* (s) {
  const T = STORY.intro; s.music('title'); s.scene('shore', 60);
  const bench = s.add('park_bench', 150, { z: -1 }, true); void bench;
  const h = s.add('hammoudi', 128, { face: 1 }), v = s.add('violet', 172, { face: -1 });
  yield* s.fadeIn(); yield* s.wait(0.4); yield* s.say(v, T.sit[0]); yield* s.say(h, T.sit[1]);
  s.sfx('w_slam'); s.music('lair'); s.shake = 0.6; const z = s.add('zein', 420, { face: -1 }); yield* s.walk(z, 272, 110); h.face = 1; v.face = 1;
  yield* s.say(z, T.zeinArrives); yield* s.say(v, T.violetNo); yield* s.say(z, T.zeinGrab);
  z.anim = 'attack'; yield* s.walk(z, 206, 160); s.sfx('snap'); s.shake = 0.5; h.anim = 'hurt'; h.vy = -170; s.go(h, 70, 90, 'hurt');
  const cage = s.add('cage', 172, { z: 2, y: 60, float: 1 }, true); s.sfx('w_slam'); while (cage.y < FLOOR) { cage.y += 5; yield; } cage.y = FLOOR; s.sfx('gate'); s.shake = 0.5; v.anim = 'help'; v.fps = 6; yield* s.wait(0.5);
  yield* s.say(v, T.help); z.face = 1; s.go(z, 470, 110); s.go(v, 436, 110, 'help'); s.go(cage, 436, 110); yield* s.wait(1.6); h.anim = 'idle'; h.face = 1; yield* s.walk(h, 150, 80); yield* s.wait(0.4);
  const r = s.add('rooch', -20); yield* s.walk(r, 96, 110); h.face = -1; yield* s.say(r, T.rooch[0]); yield* s.say(r, T.rooch[1]);
  const kit = ['hose_heart', 'hose_jet', 'hose_blast', 'hose_hover'].map((id, i) => s.add(id, 190 + i * 26, { y: 150, float: 1 }, true)); s.sfx('item'); yield* s.wait(0.9); yield* s.say(h, T.hammoudi); void kit;
  h.face = 1; s.go(h, 440, 130); s.go(r, 420, 120); yield* s.wait(1.6); yield* s.fadeOut();
};

export const jacksonIntro: Script = function* (s) {
  const T = STORY.jackson; s.music('jackson'); s.scene('jackson', 200); s.cctv = true;
  s.add('lamp_post', 60, { z: -2 }, true); s.add('jackson_gate', 280, { z: -1 }, true); s.add('park_bench', 120, { z: -2 }, true);
  const y = s.add('youssef', 150, { anim: 'hurt', face: -1 }), a = s.add('shade_crawler', 182, { face: 1 }), b = s.add('shade_brute', 126, { face: 1 });
  yield* s.fadeIn(); s.sfx('shade'); s.go(y, 296, 34, 'hurt'); s.go(a, 330, 34); s.go(b, 262, 34); yield* s.wait(0.8); yield* s.say(y, T.help); yield* s.wait(0.4); s.sfx('shade'); yield* s.say(y, T.help2);
  s.go(y, 440, 90, 'hurt'); s.go(a, 470, 90); s.go(b, 410, 90); yield* s.wait(1.6); yield* s.fadeOut();
  s.cctv = false; s.scene('jackson', 200); s.add('lamp_post', 60, { z: -2 }, true); s.add('jackson_gate', 280, { z: -1 }, true); s.add('hose_gold', 200, { y: 160, float: 1 }, true);
  const h = s.add('hammoudi', -20), r = s.add('rooch', -60); yield* s.fadeIn(); s.go(r, 88, 120); yield* s.walk(h, 130, 120); yield* s.wait(0.3); yield* s.say(r, T.rooch); h.anim = 'cheer'; yield* s.wait(0.5); s.go(h, 430, 160); yield* s.wait(1.2); yield* s.fadeOut();
};

export const reunion: Script = function* (s) {
  s.music('victory'); s.scene('jackson', 300); s.add('jackson_gate', 192, { z: -2 }, true); s.add('lamp_post', 70, { z: -2 }, true); s.add('lamp_post', 320, { z: -2 }, true);
  const y = s.add('youssef', 215, { face: -1 }), h = s.add('hammoudi', 60); yield* s.fadeIn(); yield* s.walk(h, 172, 120); y.anim = 'cheer'; h.anim = 'cheer'; yield* s.wait(0.9); y.anim = 'idle'; h.anim = 'idle';
  for (const l of STORY.reunion) yield* s.say(l.who === 'youssef' ? y : h, l.text); s.go(y, 430, 130); yield* s.wait(1.2); yield* s.fadeOut();
};

export const ending: Script = function* (s) {
  const T = STORY.ending; s.music('victory'); s.scene('lair', 90);
  const cage = s.add('cage', 250, { z: 2 }, true), v = s.add('violet', 250, { anim: 'help', face: -1, fps: 6 }), h = s.add('hammoudi', 60), z = s.add('zein', 345, { face: -1, anim: 'hurt', sit: 0.78 });
  yield* s.fadeIn(); yield* s.walk(h, 186, 110); h.anim = 'attack'; s.sfx('switch'); yield* s.wait(0.3); s.sfx('gate'); cage.float = 1; while (cage.y > -10) { cage.y -= 3; yield; } h.anim = 'idle'; v.anim = 'idle'; yield* s.walk(v, 212, 70);
  h.anim = 'cheer'; v.anim = 'cheer'; yield* s.wait(1); h.anim = 'idle'; v.anim = 'idle'; v.face = -1;
  yield* s.say(v, T.violet1); yield* s.say(h, T.hammoudi1); yield* s.say(v, T.violet2); yield* s.say(z, T.zein); v.face = 1; yield* s.say(v, T.violet3); yield* s.fadeOut();
  s.scene('shore', 60); const ids = ['hammoudi', 'violet', 'rooch', 'youssef', 'moe', 'marko', 'julian', 'adam', 'zein']; const xs = [150, 186, 110, 226, 70, 34, 264, 304, 350];
  const m = Object.fromEntries(ids.map((id, i) => [id, s.add(id, xs[i], { face: xs[i] > 190 ? -1 : 1 })])); yield* s.fadeIn();
  yield* s.say(m.rooch, T.rooch); yield* s.say(m.youssef, T.youssef); yield* s.say(m.moe, T.moe); for (const id of ids) { m[id].anim = 'cheer'; m[id].fps = 5; } s.caption = T.all; s.sfx('chime'); yield* s.wait(3); yield* s.fadeOut();
};
