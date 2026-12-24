import { TILE, VIEW_H, VIEW_W, P, RULES } from '../config/tuning';
import { drawObj, drawTile, drawChar, THEMES, frame as spriteFrame, makeCanvas } from '../engine/sprites';
import { drawText, textWidth } from '../engine/font';
import { STORY } from '../config/story';
import { TI, type Ent } from './types';
import { place } from '../levels/order';
import type { World } from './world';
import { Bill, Bubble, Capp, Lamp, Rooch, drawBubble, pxDisc, rect } from './ents';
import { drawBackdrop } from './background';
import { drawTicket } from './gimmicks';

type C = CanvasRenderingContext2D;
const DARK = '#17121f';
export interface RenderOpts { shake: number; reducedFlash: boolean; label: (s: string) => string; hitboxes?: boolean; ghost?: { x: number; y: number; face: number } | null; sprite?: string }

export function renderWorld(c: C, w: World, o: RenderOpts) {
  const theme = w.def.theme; const g = 'ground_' + theme;
  let cx = Math.round(w.cam.x), cy = Math.round(w.cam.y);
  if (w.shakeT > 0 && o.shake) { const a = w.shakeA * (o.shake === 1 ? 0.4 : 1); cx += Math.round((Math.random() - 0.5) * 2 * a); cy += Math.round((Math.random() - 0.5) * 2 * a); }
  drawBackdrop(c, theme, w.cam.x, w.H * TILE - VIEW_H - w.cam.y);
  if (theme === 'moon') moonZones(c, w, cx, cy);
  if (theme === 'jackson') for (const e of w.ents) if (e instanceof Lamp && w.onScreen(e, 80)) { const x = e.cx - cx, y = e.y - cy + 10; c.globalAlpha = 0.12; pxDisc(c, '#ffd98a', x, y, 44); pxDisc(c, '#ffd98a', x, y, 30); pxDisc(c, '#ffe9b0', x, y, 17); c.globalAlpha = 1; }

  // tiles
  const x0 = Math.floor(cx / TILE), y0 = Math.floor(cy / TILE);
  const oldCam = w.cam; w.cam = { ...oldCam, x: cx, y: cy };
  for (const e of w.ents) if (e.z < 0 && w.onScreen(e, 90)) e.draw(w, c, Math.round(e.x) - cx, Math.round(e.y) - cy);
  for (let ty = y0; ty <= y0 + 14; ty++) for (let tx = x0; tx <= x0 + 24; tx++) {
    const t = w.tile(tx, ty); if (!t || t === TI.INVIS || t === TI.PIPE || t === TI.FAKE || t === TI.WATER) continue;
    if (tx < 0 || tx >= w.W || ty < 0 || ty >= w.H) continue;
    const X = tx * TILE - cx, Y = ty * TILE - cy;
    drawOne(c, w, t, tx, ty, X, Y, g);
  }
  if (PITS.has(theme)) pits(c, w, x0, cx, cy);
  if (w.def.dark) reflections(c, w, x0, y0, cx, cy);

  if (o.ghost) drawChar(c, o.sprite ?? 'hammoudi', 'run', w.time, o.ghost.x - cx, o.ghost.y - cy, { flip: o.ghost.face < 0, variant: 'ghost', alpha: 0.35 });
  let playerDrawn = false;
  const dp = () => { playerDrawn = true; w.player.draw(w, c, cx, cy); };
  // tips go behind the hero so they never hide what you're doing
  for (const e of w.ents) if (e instanceof Rooch && e.talk > 0 && !w.dialog && !w.cut) drawBubble(c, o.label(STORY.tips[e.tip] ?? e.tip), e.cx - cx, e.y - cy - 8, 190);
  for (const e of w.ents) { if (e.z < 0) continue; if (hiddenItem(w, e)) continue; if (e.z >= 2 && !playerDrawn) dp(); if (w.onScreen(e, 70)) e.draw(w, c, Math.round(e.x) - cx, Math.round(e.y) - cy); }
  if (!playerDrawn) dp();

  // fake walls: drawn over the player until found
  const seen = new Set(w.revealed);
  for (let ty = y0; ty <= y0 + 14; ty++) for (let tx = x0; tx <= x0 + 24; tx++) if (w.tile(tx, ty) === TI.FAKE) {
    const found = seen.has(ty * w.W + tx); if (found) c.globalAlpha = 0.22; groundTile(c, w, tx, ty, tx * TILE - cx, ty * TILE - cy, g); c.globalAlpha = 1;
  }
  water(c, w, cx, cy, x0, y0);
  for (const p of w.parts) { const s = p.life < p.max * 0.4 ? Math.max(1, p.s - 1) : p.s; c.fillStyle = p.c; c.fillRect(Math.round(p.x - cx), Math.round(p.y - cy), s, s); }
  weather(c, w, cx);
  for (const p of w.popups) drawText(c, p.text, Math.max(textWidth(p.text) / 2 + 4, Math.min(VIEW_W - 4 - textWidth(p.text) / 2, p.x - cx)), Math.max(28, p.y - cy), { align: 'center', color: p.color, outline: DARK });
  for (const e of w.ents) {
    if (e instanceof Bubble) drawBubble(c, o.label(e.tip), e.cx - cx, e.y - cy - 8, 170);
  }
  if (w.cut) { const l = w.cut.lines[w.cut.i], p = w.player; const who = l.at; drawBubble(c, l.text, (who ? who.cx : p.cx) - cx, (who ? who.y - 16 : p.y - 12) - cy, 170); drawText(c, o.label('{jump}: next'), 378, 205, { align: 'right', color: '#c9c1ea' }); }
  if (w.flash > 0 && !o.reducedFlash) { c.globalAlpha = 0.35; rect(c, '#ffffff', 0, 0, VIEW_W, VIEW_H); c.globalAlpha = 1; }
  if (o.hitboxes) { const b = (q: { x: number; y: number; w: number; h: number }, col: string) => { const X = q.x - cx, Y = q.y - cy; rect(c, col, X, Y, q.w, 1); rect(c, col, X, Y + q.h - 1, q.w, 1); rect(c, col, X, Y, 1, q.h); rect(c, col, X + q.w - 1, Y, 1, q.h); }; for (const e of w.ents) if (w.onScreen(e)) b(e.box, e.enemy ? '#ff0040' : '#00d0ff'); b(w.player, '#40ff40'); }
  w.cam = oldCam;
}

/** Items inside a fake wall stay invisible until the wall is found. */
function hiddenItem(w: World, e: Ent) { if (!(e instanceof Bill || e instanceof Capp)) return false; const i = Math.floor(e.cy / TILE) * w.W + Math.floor(e.cx / TILE); return w.tiles[i] === TI.FAKE && !w.revealed.includes(i); }
function groundTile(c: C, w: World, tx: number, ty: number, X: number, Y: number, g: string) {
  const up = w.tile(tx, ty - 1); const top = up !== TI.SOLID && up !== TI.FAKE && up !== TI.SLICK && up !== TI.INVIS && ty > 0;
  drawTile(c, g, top ? 0 : 1, X, Y);
  // dark outline on exposed sides, matching the sprite outlines
  const open = (t: number) => t !== TI.SOLID && t !== TI.FAKE && t !== TI.INVIS && t !== TI.SLICK && t !== TI.CONV_L && t !== TI.CONV_R;
  if (open(w.tile(tx - 1, ty))) rect(c, DARK, X, Y, 1, 16); if (open(w.tile(tx + 1, ty))) rect(c, DARK, X + 15, Y, 1, 16); if (ty + 1 < w.H && open(w.tile(tx, ty + 1))) rect(c, DARK, X, Y + 15, 16, 1);
}
function drawOne(c: C, w: World, t: number, tx: number, ty: number, X: number, Y: number, g: string) {
  const f = w.frame;
  switch (t) {
    case TI.SOLID: groundTile(c, w, tx, ty, X, Y, g); break;
    case TI.BRICK: drawTile(c, 'porcelain_brick', 0, X, Y); break;
    case TI.ONEWAY: drawTile(c, 'platform', 0, X, Y); break;
    case TI.SPIKES: drawTile(c, 'spikes', 0, X, Y); break;
    case TI.PRIZE: case TI.USED: {
      const pr = w.prizes[ty * w.W + tx]; const b = pr && pr.bump > 0 ? Math.round(Math.sin(pr.bump / 0.16 * Math.PI) * 5) : 0;
      if (t === TI.PRIZE) drawTile(c, 'prize_block', [0, 1, 2, 1][Math.floor(f / 10) % 4], X, Y - b); else { drawTile(c, 'used_block', 0, X, Y - b); if (pr?.state === 'out') { const q = Math.min(1, pr.t / 6); rect(c, '#5ec8ff', X + 2, Y + 14 - Math.round(q * 11), 1, Math.round(q * 11)); } } break;
    }
    case TI.SLICK: {
      const top = w.tile(tx, ty - 1) !== TI.SLICK; rect(c, DARK, X, Y, 16, 16); const on = (tx + ty + Math.floor(f / 30)) % 4; const col = [['#ff8fc4', '#c8508a'], ['#7fd0f0', '#3f8fc0'], ['#ffe45c', '#c8a02e'], ['#b48cf5', '#7a54c0']][on]; rect(c, top ? col[0] : '#6a2a48', X + 1, Y + (top ? 0 : 1), 14, 15); if (top) { rect(c, col[1], X + 1, Y + 9, 14, 6); rect(c, '#ffffff', X + 3, Y + 2, 5, 1); rect(c, '#ffffff', X + 3, Y + 3, 1, 3); } break;
    }
    case TI.BEAT_A: case TI.BEAT_B: {
      const on = w.beatSolid(t); const per = w.def.beat ?? 120, k = w.frame % per; const col = t === TI.BEAT_A ? ['#ff6fa8', '#ffd0e2'] : ['#5ec8ff', '#d6f3ff']; const soon = k > per - 30 && Math.floor(k / 5) % 2 === 0;
      if (on) { rect(c, DARK, X, Y, 16, 10); rect(c, soon ? '#ffffff' : col[0], X + 1, Y + 1, 14, 8); rect(c, col[1], X + 2, Y + 1, 12, 2); } else { const q = soon ? '#ffffff' : col[0]; for (let i = 0; i < 16; i += 4) { rect(c, q, X + i, Y, 2, 1); rect(c, q, X + i, Y + 9, 2, 1); } rect(c, q, X, Y + 3, 1, 3); rect(c, q, X + 15, Y + 3, 1, 3); } break;
    }
    case TI.CONV_R: case TI.CONV_L: {
      rect(c, DARK, X, Y, 16, 16); rect(c, '#3a4a66', X, Y + 1, 16, 14); rect(c, '#232f45', X, Y + 6, 16, 6); const s = t === TI.CONV_R ? f / 1 : -f / 1; const o = ((Math.floor(s) % 16) + 16) % 16; for (const q of [o, o - 16]) { const xs = Math.max(0, q), xe = Math.min(16, q + 6); if (xe > xs) rect(c, '#ffd84a', X + xs, Y + 1, xe - xs, 3); } drawText(c, t === TI.CONV_R ? '>' : '<', X + 6, Y + 6, { color: '#8fb6ff', shadow: null }); break;
    }
    case TI.GATE: rect(c, DARK, X + 1, Y, 14, 16); rect(c, '#8a90a6', X + 2, Y, 12, 16); rect(c, '#c5cad8', X + 3, Y, 3, 16); rect(c, '#e23b4e', X + 2, Y + 6, 12, 4); break;
    case TI.ROLL: drawObj(c, 'tp_roll', Math.floor(f / 8 + tx) % 4, X + 8, Y + 17); break;
  }
}
function water(c: C, w: World, cx: number, cy: number, x0: number, y0: number) {
  const f = w.frame;
  if (w.def.tide) { const y = Math.round(w.tideY - cy); if (y < VIEW_H) { c.globalAlpha = 0.42; rect(c, '#2f8fd0', 0, y, VIEW_W, VIEW_H - y); c.globalAlpha = 0.9; for (let x = 0; x < VIEW_W; x += 4) rect(c, '#d8f6ff', x, y + Math.round(Math.sin((x + cx) * 0.08 + f * 0.05) * 1.4), 4, 1); c.globalAlpha = 1; } }
  for (let ty = y0; ty <= y0 + 14; ty++) for (let tx = x0; tx <= x0 + 24; tx++) if (w.tile(tx, ty) === TI.WATER) { const X = tx * 16 - cx, Y = ty * 16 - cy; const top = w.tile(tx, ty - 1) !== TI.WATER; c.globalAlpha = 0.45; rect(c, '#2f8fd0', X, Y, 16, 16); c.globalAlpha = 1; if (top) for (let i = 0; i < 16; i += 4) rect(c, '#d8f6ff', X + i, Y + Math.round(Math.sin((tx * 16 + i) * 0.2 + f * 0.06)), 4, 1); }
}
/** Trees overhead mean normal gravity; open sky means moonlight and low gravity. */
function moonZones(c: C, w: World, cx: number, cy: number) {
  w.def.chunks.forEach((ch, i) => {
    const a = w.grid.chunkX[i] * 16 - cx, b = (i + 1 < w.grid.chunkX.length ? w.grid.chunkX[i + 1] : w.W) * 16 - cx; if (b < 0 || a > VIEW_W) return;
    if (ch.moon) { c.globalAlpha = 0.13; for (let x = Math.max(a, -20); x < b; x += 48) for (let y = 0; y < VIEW_H; y += 4) rect(c, '#dfe4ff', Math.max(a, x + 26 - y * 0.12), y, 18, 4); c.globalAlpha = 0.9; for (let k = 0; k < 14; k++) { const x = a + ((k * 53 + 11) % Math.max(1, b - a)), y = VIEW_H - ((w.frame * 0.3 + k * 37) % VIEW_H); rect(c, '#dfe4ff', x, y, 1, 2); } c.globalAlpha = 1; }
    else { const off = -Math.round(cy * 0.35); for (let x = a + 14; x < b - 4; x += 28) { rect(c, '#0b0d22', x - 3, 30 + off, 6, 220); } for (let x = a + 6; x < b; x += 13) { const h = 40 + ((x - a) * 7 % 11); pxDisc(c, '#0b0d22', x, h - 14 + off, 17); } rect(c, '#0b0d22', a, 0, b - a, Math.max(0, 34 + off)); for (let x = a + 8; x < b; x += 22) rect(c, '#1b2050', x, 34 + off + (x * 3 % 9), 5, 1); }
  });
}
/** Copying the canvas onto itself is slow (the browser clones all of it each time), so take one snapshot per frame. */
let mirror: C | null = null;
function reflections(c: C, w: World, x0: number, y0: number, cx: number, cy: number) {
  mirror ??= makeCanvas(VIEW_W, VIEW_H)[1]; mirror.drawImage(c.canvas, 0, 0); const src = mirror.canvas;
  c.save(); c.globalAlpha = 0.3;
  for (let tx = x0; tx <= x0 + 24; tx++) for (let ty = y0 + 1; ty <= y0 + 14; ty++) if (w.tile(tx, ty) === TI.SOLID && !w.solid(tx, ty - 1)) {
    const X = tx * 16 - cx, Y = ty * 16 - cy; for (let k = 0; k < 11; k++) { const sy = Y - 1 - k * 3; if (sy < 0 || Y + 4 + k >= VIEW_H) break; const j = Math.round(Math.sin(k * 0.9 + w.frame * 0.06)); c.drawImage(src, Math.max(0, X + j), sy, 16, 1, X, Y + 4 + k, 16, 1); } break;
  }
  c.restore();
}
/** Busy backdrops can make a gap look like floor, so gaps fade to black at the bottom. */
const PITS = new Set(['vault', 'vape', 'crash', 'firehouse', 'arena', 'chat']);
function pits(c: C, w: World, x0: number, cx: number, cy: number) {
  const from = Math.max(0, Math.floor((cy + VIEW_H - 72) / TILE)); c.fillStyle = '#07050b';
  for (let tx = Math.max(0, x0); tx <= x0 + 24 && tx < w.W; tx++) { let open = true; for (let ty = from; ty < w.H && open; ty++) if (w.solid(tx, ty)) open = false; if (!open) continue; for (let k = 0; k < 6; k++) { c.globalAlpha = 0.3 + k * 0.14; c.fillRect(tx * TILE - cx, VIEW_H - 48 + k * 8, TILE, 8); } }
  c.globalAlpha = 1;
}
function weather(c: C, w: World, cx: number) {
  const f = w.frame;
  if (w.def.storm) { c.globalAlpha = 0.5; for (let i = 0; i < 46; i++) { const x = ((i * 83 - f * 2.2 - cx * 0.8) % 400 + 800) % 400 - 8, y = (i * 47 + f * 6) % 230 - 8; rect(c, '#a8b4e8', x, y, 1, 6); } c.globalAlpha = 1; }
  if (w.def.dark) for (let i = 0; i < 16; i++) { const x = ((i * 71 - f * (0.4 + (i % 3) * 0.15) - cx * 0.7) % 400 + 800) % 400 - 8, y = (i * 53 + f * (0.35 + (i % 4) * 0.12)) % 220; rect(c, ['#c8742e', '#d9a03a', '#9a4a2a'][i % 3], x + Math.sin(f * 0.04 + i) * 5, y, 3, 2); }
}

export const fmtTime = (t: number) => { const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s < 10 ? '0' : ''}${s.toFixed(2)}`; };

export interface HudState { lives: number; rolls: number; showTimer: boolean; infinite: boolean }
export function drawHeart(c: C, x: number, y: number, on: boolean, temp = false) { drawText(c, '\x01', x, y, { color: on ? (temp ? '#ffd84a' : '#ff5d6c') : '#5a5568', outline: DARK }); }
export function drawHud(c: C, w: World, h: HudState) {
  const p = w.player; const n = Math.max(p.maxHearts, p.hearts); let x = 6;
  for (let i = 0; i < n; i++) { drawHeart(c, x, 7, i < p.hearts, i >= p.maxHearts); x += n > 4 ? 8 : 10; }
  x += 2; drawObj(c, 'extra_life', 0, x + 11, 18); drawText(c, h.infinite ? 'xINF' : 'x' + h.lives, x + 24, 7, { outline: DARK }); x += h.infinite ? 48 : 40;
  drawObj(c, 'tp_roll', 0, x + 8, 18); drawText(c, 'x' + h.rolls, x + 18, 7, { outline: DARK }); x += 40;
  if (p.hose) drawObj(c, 'hose_' + p.hose, 0, x + 11, 25); else { c.globalAlpha = 0.35; rect(c, DARK, x + 3, 5, 14, 14); c.globalAlpha = 1; }
  if (p.reserve) { const f = spriteFrame('hose_' + p.reserve, 0); c.drawImage(f, 0, 0, 22, 22, x + 22, 8, 11, 11); }
  x += 36; for (let i = 0; i < 3; i++) { drawObj(c, 'iced_capp', 0, x + 7 + i * 15, 23, { variant: w.capps[i] ? 'n' : 'grey', alpha: w.capps[i] ? 1 : 0.65 }); }
  x += 50; const nm = `${place(w.def.id)}  ${STORY.levelNames[w.def.id]}`; const right = h.showTimer ? 330 : 378; drawText(c, nm, Math.min(x + 4, right - textWidth(nm) - 2), 7, { outline: DARK });
  if (h.showTimer) drawText(c, fmtTime(w.time), VIEW_W - 5, 7, { align: 'right', color: '#ffe08a', outline: DARK });
  let gy = 28;
  if (p.gold > 0) { const q = Math.min(1, p.gold / P.goldTime); const bl = p.gold < P.goldWarn && Math.floor(p.gold * 8) % 2; rect(c, DARK, 6, gy, 74, 7); rect(c, bl ? '#ffffff' : '#ffd84a', 7, gy + 1, 72 * q, 5); gy += 10; }
  if (p.hose === 'hover' && p.hoverLeft < P.hoverTime) { rect(c, DARK, 6, gy, 38, 5); rect(c, '#6fe07a', 7, gy + 1, 36 * Math.max(0, p.hoverLeft / P.hoverTime), 3); gy += 8; }
  if (w.def.tide) { const t = w.tidePhase(); rect(c, DARK, 358, 26, 20, 34); rect(c, '#d8f3fb', 359, 27, 18, 32); const hh = Math.round(4 + t.v * 24); rect(c, '#2f8fd0', 359, 59 - hh, 18, hh); drawText(c, t.next > 0 ? String(Math.ceil(t.next)) : t.rising ? '\x02' : '\x03', 368, 39, { align: 'center', outline: DARK, color: t.next > 0 && t.next < 3 ? '#ffe45c' : '#ffffff' }); }
  if (w.def.crowd) { rect(c, DARK, 296, 24, 82, 16); rect(c, '#3a3348', 297, 25, 80, 14); drawText(c, 'CROWD', 337, 26, { align: 'center', shadow: null, color: '#ffe08a' }); for (let i = 0; i < RULES.crowdFull; i++) rect(c, w.crowd > i ? '#ff5d9a' : '#17121f', 300 + i * 12.5, 34, 11, 4); }
  drawTicket(c, w);
  if (w.boss) { drawText(c, w.boss.name, VIEW_W / 2, 189, { align: 'center', outline: DARK }); rect(c, DARK, 91, 200, 202, 9); rect(c, '#3a3348', 93, 202, 198, 5); rect(c, w.boss.color, 93, 202, Math.max(0, 198 * w.boss.hp / w.boss.max), 5); for (let i = 1; i < w.boss.max && w.boss.max < 12; i++) rect(c, DARK, 92 + Math.round(198 * i / w.boss.max), 202, 1, 5); }
}
export function drawDialog(c: C, w: World, label: (s: string) => string) {
  const d = w.dialog; if (!d) return; const l = d.lines[Math.min(d.i, d.lines.length - 1)]; dialogBox(c, l.who, l.text, d.t, label('{jump}: next   {swap}: skip'), w.def.id === 'catdog');
}
export function dialogBox(c: C, who: string, text: string, t: number, hint: string, low = false) {
  const y = low ? 161 : 28; // Adam stands high up, so his box goes below him
  rect(c, DARK, 18, y, 348, 54); rect(c, '#fbf6ea', 20, y + 2, 344, 50); rect(c, '#d9cfb8', 20, y + 50, 344, 2);
  rect(c, DARK, 24, y + 6, 40, 42); rect(c, '#3b3654', 25, y + 7, 38, 40);
  const nm = STORY.names[who]; if (who !== 'shade' && nm) { c.save(); c.beginPath(); c.rect(25, y + 7, 38, 40); c.clip(); drawChar(c, who, Math.floor(t * 6) % 2 && t * 60 < text.length ? 'cheer' : 'idle', 0, 44, y + (who === 'zein' ? 84 : who === 'moe' ? 48 : who === 'adam' ? 62 : who === 'arsh' ? 74 : who === 'eric' ? 62 : 54)); c.restore(); }
  drawText(c, nm ?? '', 70, y + 6, { color: '#a8203a', shadow: null, bold: true });
  const shown = text.slice(0, Math.floor(t * 60)); // letters appear at 60 per second
  wrapFixed(text, 288).forEach((ln, i) => { const upto = shown.length - ln.start; if (upto > 0) drawText(c, ln.s.slice(0, upto), 70, y + 18 + i * 10, { color: DARK, shadow: null }); });
  drawText(c, hint, 360, low ? y - 10 : y + 58, { align: 'right', color: '#e8e2f5' });
}
function wrapFixed(s: string, maxW: number) { const out: { s: string; start: number }[] = []; let line = '', start = 0, pos = 0; for (const word of s.split(' ')) { const next = line ? line + ' ' + word : word; if (line && textWidth(next) > maxW) { out.push({ s: line, start }); start = pos; line = word; } else line = next; pos += word.length + 1; } out.push({ s: line, start }); return out; }
export { THEMES };
