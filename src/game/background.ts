import { VIEW_H, VIEW_W } from '../config/tuning';
import { THEMES, makeCanvas } from '../engine/sprites';
import { drawText } from '../engine/font';
import { pxDisc, pxLine, rect } from './ents';

type C = CanvasRenderingContext2D;
const LW = 512;
export interface Backdrop { sky: HTMLCanvasElement; layers: { c: HTMLCanvasElement; f: number }[] }
const cache = new Map<string, Backdrop>();

function rng(seed: number) { let s = seed; return () => (s = (s * 48271) % 2147483647) / 2147483647; }
const hex = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
/** Banded sky, no smooth gradients. */
function sky(top: string, bot: string, n = 9): HTMLCanvasElement {
  const [cv, c] = makeCanvas(VIEW_W, VIEW_H); const a = hex(top), b = hex(bot);
  for (let i = 0; i < n; i++) { const q = i / (n - 1); rect(c, `rgb(${a.map((v, k) => Math.round(v + (b[k] - v) * q)).join(',')})`, 0, Math.floor(i * VIEW_H / n), VIEW_W, Math.ceil(VIEW_H / n) + 1); }
  return cv;
}
/** Draws something and its wrapped copies so layers tile seamlessly. */
const wrap = (f: (dx: number) => void) => { for (const d of [-LW, 0, LW]) f(d); };
function cloud(c: C, x: number, y: number, s: number, col: string, hi: string) { wrap(d => { rect(c, col, x + d, y, 40 * s, 8 * s); rect(c, col, x + d + 8 * s, y - 6 * s, 22 * s, 8 * s); rect(c, hi, x + d + 10 * s, y - 6 * s, 14 * s, 2); rect(c, hi, x + d + 2, y, 8 * s, 2); }); }
function tree(c: C, x: number, base: number, h: number, r: number, trunk: string, leaf: string, hi: string) { wrap(d => { rect(c, trunk, x + d - 3, base - h, 6, h); pxDisc(c, leaf, x + d, base - h, r); if (hi !== leaf) pxDisc(c, hi, x + d - 3, base - h - Math.round(r * 0.35), Math.round(r * 0.55)); }); }
function pine(c: C, x: number, base: number, h: number, col: string) { wrap(d => { for (let i = 0; i < h; i += 2) { const w = 3 + ((i % 18) / 18) * 6 + (i / h) * h * 0.24; rect(c, col, x + d - w, base - h + i, w * 2, 2); } rect(c, col, x + d - 2, base - 4, 4, 60); }); }

type Paint = (c: C, r: () => number) => void;
const L: Record<string, [Paint, Paint, Paint]> = {
  gym: [
    (c) => { rect(c, '#d5dae6', 0, 118, LW, 100); for (let x = 0; x < LW; x += 64) { rect(c, '#b9c1d2', x + 8, 44, 48, 40); rect(c, '#cfe3f5', x + 10, 46, 44, 36); rect(c, '#b9c1d2', x + 31, 46, 2, 36); rect(c, '#e8f3fc', x + 14, 50, 6, 20); } },
    (c) => { for (let x = 0; x < LW; x += 128) { rect(c, '#dc3348', x + 10, 20, 9, 200); rect(c, '#f07a2c', x + 20, 20, 15, 200); rect(c, '#ff9a4c', x + 21, 20, 3, 200); rect(c, '#3560c4', x + 20, 50, 15, 5); rect(c, '#3560c4', x + 20, 110, 15, 5); rect(c, '#a8203a', x + 17, 20, 2, 200); } for (let x = 64; x < LW; x += 256) { rect(c, '#17121f', x - 6, 61, 70, 26); rect(c, '#3560c4', x - 4, 63, 66, 22); drawText(c, 'NO SKIPPING', x + 29, 66, { align: 'center', shadow: null }); drawText(c, 'LEG DAY', x + 29, 75, { align: 'center', shadow: null, color: '#ffd84a' }); } },
    (c) => { for (let x = 0; x < LW; x += 64) { const y = 146; rect(c, '#9aa3b8', x + 12, y - 2, 30, 3); for (const [o, h] of [[8, 20], [12, 14], [38, 14], [43, 20]]) rect(c, '#7f889e', x + o, y - h / 2, 4, h); rect(c, '#aeb6c8', x + 24, y + 1, 4, 40); } rect(c, '#aab2c5', 0, 172, LW, 60); rect(c, '#99a2b8', 0, 172, LW, 2); },
  ],
  shore: [
    (c) => { pxDisc(c, '#fff4c2', 380, 44, 18); pxDisc(c, '#ffffff', 380, 44, 13); for (const [x, y, s] of [[30, 50, 1], [190, 34, 1.2], [300, 74, 0.8], [440, 90, 1]]) cloud(c, x, y, s, '#eefaff', '#ffffff'); rect(c, '#4fb3d9', 0, 122, LW, 100); rect(c, '#7ccdea', 0, 122, LW, 2); for (let i = 0; i < 60; i++) rect(c, '#8fdcf2', (i * 97) % LW, 128 + (i * 13) % 60, 10, 1); },
    (c, r) => { for (let i = 0; i < 7; i++) { const x = i * 74 + r() * 20, h = 26 + r() * 40; wrap(d => { for (let k = 0; k < h; k += 3) { const w = 14 + k * 0.7; rect(c, '#7d8fa0', x + d - w / 2, 168 - h + k, w, 3); rect(c, '#9db0bd', x + d - w / 2, 168 - h + k, 5, 3); } }); } wrap(d => { rect(c, '#f2f2f2', 236 + d, 74, 16, 60); for (let k = 0; k < 60; k += 20) rect(c, '#e2574c', 236 + d, 84 + k, 16, 9); rect(c, '#40506a', 233 + d, 70, 22, 5); rect(c, '#ffe98a', 238 + d, 60, 12, 10); rect(c, '#e2574c', 236 + d, 55, 16, 5); }); },
    (c, r) => { rect(c, '#3a94bd', 0, 172, LW, 60); rect(c, '#8fdcf2', 0, 172, LW, 1); for (const x of [40, 210, 390]) { rect(c, '#e6d3a4', x, 170, 42, 5); rect(c, '#f4e6c0', x + 3, 169, 36, 2); } for (const [x, col] of [[60, '#ff6fa8'], [230, '#ffd84a'], [410, '#4aa8ff']] as [number, string][]) { rect(c, '#8a6a4a', x, 142, 2, 30); for (let k = 0; k < 9; k++) rect(c, k % 2 ? '#ffffff' : col, x - 17 + k * 4, 142 - Math.round(Math.sin((k + 0.5) / 9 * 3.14) * 9), 4, 4 + Math.round(Math.sin((k + 0.5) / 9 * 3.14) * 8)); } for (let i = 0; i < 30; i++) rect(c, '#5fb8da', r() * LW, 178 + r() * 40, 9, 1); },
  ],
  party: [
    (c, r) => { for (let x = 0; x < LW; x += 4) { rect(c, ['#c98f2e', '#e8b64a', '#8a4a2a', '#ffd97a'][Math.floor(r() * 4)], x, 16, 1, 200); if (x % 12 === 0) rect(c, '#5a1c3a', x + 2, 16, 1, 200); } },
    (c) => { for (let x = 0; x < LW; x += 256) { rect(c, '#d8d4ea', x + 128, 0, 1, 34); pxDisc(c, '#8f86b8', x + 128, 50, 17); pxDisc(c, '#c5bfe4', x + 128, 50, 15); for (let j = -3; j < 4; j++) for (let i = -3; i < 4; i++) if (i * i + j * j < 13) rect(c, ['#ff9ad0', '#8fb6ff', '#ffffff', '#e4defa'][(i * 3 + j * 5 + 40) % 4], x + 127 + i * 4, 49 + j * 4, 3, 3); } for (let x = 0; x < LW; x += 16) { const y = 26 + Math.round(Math.sin(x / 32 * 1.57) * 6); rect(c, '#2a0f24', x, y - 2, 16, 1); rect(c, ['#ff5d6c', '#ffd84a', '#6fe07a', '#5ec8ff'][(x / 16) % 4], x + 6, y - 1, 3, 4); } },
    (c, r) => { for (let x = 0; x < LW; x += 128) { rect(c, '#2a1022', x + 14, 118, 26, 60); rect(c, '#47203a', x + 16, 120, 22, 56); pxDisc(c, '#1a0a16', x + 27, 134, 7); pxDisc(c, '#6a3354', x + 27, 134, 3); pxDisc(c, '#1a0a16', x + 27, 158, 9); pxDisc(c, '#6a3354', x + 27, 158, 4); rect(c, '#3a1630', x + 60, 150, 54, 26); rect(c, '#57264a', x + 58, 148, 58, 4); for (let i = 0; i < 5; i++) rect(c, ['#ff5d6c', '#5ec8ff', '#6fe07a'][Math.floor(r() * 3)], x + 63 + i * 10, 140, 5, 8); } },
  ],
  pipes: [
    (c) => { for (let y = 0; y < VIEW_H; y += 12) for (let x = 0; x < LW; x += 16) { rect(c, (x / 16 + y / 12) % 7 === 0 ? '#2c6373' : '#235060', x + 1, y + 1, 14, 10); rect(c, '#2f6676', x + 1, y + 1, 14, 1); } },
    (c) => { for (const [x, w] of [[40, 26], [170, 18], [300, 30], [430, 20]]) { rect(c, '#12303c', x - 1, 0, w + 2, VIEW_H); rect(c, '#3f7f8f', x, 0, w, VIEW_H); rect(c, '#6fb0bd', x + 3, 0, 4, VIEW_H); rect(c, '#2f6472', x + w - 5, 0, 5, VIEW_H); for (let y = 20; y < 216; y += 70) { rect(c, '#12303c', x - 4, y, w + 8, 10); rect(c, '#5a9aa8', x - 3, y + 1, w + 6, 8); rect(c, '#8fccd6', x, y + 1, 4, 8); } } for (const y of [70, 150]) { rect(c, '#12303c', 0, y, LW, 12); rect(c, '#356f7e', 0, y + 1, LW, 10); rect(c, '#5a9aa8', 0, y + 2, LW, 2); } },
    (c) => { for (const x of [100, 350]) { rect(c, '#0f2a35', x, 40, 34, 34); pxDisc(c, '#c5d8dc', x + 17, 57, 14); pxDisc(c, '#eef8f8', x + 17, 57, 11); pxLine(c, '#e23b4e', x + 17, 57, x + 24, 50, 2); } for (const x of [230, 470]) { rect(c, '#153744', x, 126, 24, 100); rect(c, '#234f5e', x + 3, 126, 4, 100); } },
  ],
  blacktop: [
    (c) => { for (const [x, y, s] of [[20, 30, 1], [150, 46, 0.8], [270, 24, 1.1], [420, 40, 1]]) cloud(c, x, y, s, '#ffffff', '#ffffff'); for (let x = 0; x < LW; x += 90) { rect(c, '#a9d4ec', x + 10, 100, 60, 80); rect(c, '#94c4e0', x + 10, 100, 60, 3); for (let i = 0; i < 4; i++) rect(c, '#cdeafa', x + 16 + i * 13, 110, 7, 9); } },
    (c, r) => { for (const x of [30, 286]) { rect(c, '#8f6a42', x, 36, 200, 82); rect(c, '#b98c5a', x + 1, 36, 198, 2); rect(c, '#23202c', x + 4, 40, 192, 74); drawText(c, x < 100 ? 'STAY FLEXIBLE' : 'BE NICE TODAY', x + 100, 52, { align: 'center', bold: true, scale: 2, color: '#c89cf5', shadow: '#3a2d50' }); for (let j = 0; j < 2; j++) for (let i = 0; i < 14; i++) { const X = x + 9 + i * 13, Y = 84 + j * 13; rect(c, ['#ffe45c', '#ff8fc4', '#7fd0f0'][Math.floor(r() * 3)], X, Y, 9, 8); rect(c, '#23202c', X + 2, Y + 2, 5, 1); rect(c, '#23202c', X + 2, Y + 4, 4, 1); } } },
    (c) => { rect(c, '#b3ac9c', 0, 134, LW, 4); rect(c, '#dcd5c4', 0, 138, LW, 90); for (let x = 0; x < LW; x += 32) rect(c, '#cfc7b4', x, 138, 1, 80); for (const x of [150, 420]) { rect(c, '#8a90a6', x, 110, 3, 70); rect(c, '#ffffff', x - 10, 104, 24, 15); rect(c, '#e2574c', x - 4, 109, 11, 7); rect(c, '#ffffff', x - 2, 111, 7, 5); } },
  ],
  park: [
    (c, r) => { for (let i = 0; i < 9; i++) cloud(c, i * 60, 20 + r() * 40, 1.6, '#474f8c', '#565fa0'); for (let x = 0; x < LW; x++) rect(c, '#5a5299', x, 140 - Math.round(Math.sin(x / LW * 6.283 * 2) * 12 + Math.sin(x / LW * 6.283 * 5) * 5), 1, 90); },
    (c) => { for (let x = 24; x < LW; x += 51) tree(c, x, 196, 74 + (x % 3) * 8, 25, '#33293f', '#2f5f56', '#3f7d66'); },
    (c, r) => { for (let i = 0; i < 14; i++) { const x = i * 37 + r() * 10; wrap(d => pxDisc(c, '#264a48', x + d, 182, 13 + Math.floor(r() * 5))); } rect(c, '#264a48', 0, 182, LW, 40); for (const x of [90, 340]) { rect(c, '#4a3a4e', x, 150, 3, 34); rect(c, '#6a5470', x - 11, 142, 26, 12); drawText(c, 'DOGS', x + 2, 144, { align: 'center', shadow: null }); } },
  ],
  moon: [
    (c, r) => { for (let i = 0; i < 90; i++) rect(c, r() < 0.2 ? '#ffffff' : '#7f86c8', r() * LW, r() * 130, 1, 1); pxDisc(c, '#3a3f7a', 330, 52, 34); pxDisc(c, '#c9cef0', 330, 52, 26); pxDisc(c, '#eef0ff', 327, 49, 22); pxDisc(c, '#c9cef0', 320, 44, 5); pxDisc(c, '#c9cef0', 336, 58, 4); pxDisc(c, '#c9cef0', 334, 40, 2); },
    (c, r) => { for (let i = 0; i < 16; i++) pine(c, i * 32 + r() * 12, 190, 60 + r() * 40, '#1f2352'); rect(c, '#1f2352', 0, 176, LW, 50); },
    (c, r) => { for (let i = 0; i < 9; i++) pine(c, i * 57 + r() * 16, 206, 84 + r() * 46, '#151839'); rect(c, '#151839', 0, 198, LW, 30); },
  ],
  server: [
    (c, r) => { for (let x = 0; x < LW; x += 32) { rect(c, '#111a2c', x + 2, 20, 28, 200); for (let y = 26; y < 210; y += 9) { rect(c, '#18253e', x + 4, y, 24, 7); for (let i = 0; i < 5; i++) if (r() < 0.45) rect(c, ['#3fd6a8', '#4aa8ff', '#ff5d6c'][Math.floor(r() * 3)], x + 6 + i * 4, y + 3, 1, 1); } } },
    (c, r) => { for (let x = 0; x < LW; x += 128) { rect(c, '#0c1424', x + 20, 30, 52, 190); rect(c, '#22344f', x + 22, 32, 48, 186); for (let y = 36; y < 210; y += 14) { rect(c, '#182740', x + 25, y, 42, 11); rect(c, '#2e4668', x + 25, y, 42, 1); for (let i = 0; i < 8; i++) if (r() < 0.6) rect(c, ['#5df0c4', '#5ec8ff', '#ffd84a'][Math.floor(r() * 3)], x + 28 + i * 4, y + 5, 2, 2); } } for (let k = 0; k < 6; k++) for (let x = 0; x < LW; x += 2) rect(c, ['#2f5f7a', '#3fd6a8', '#7a3f6a'][k % 3], x, 8 + k * 3 + Math.round(Math.sin(x / LW * 6.283 * 2 + k) * 5), 2, 1); },
    (c) => { for (const x of [100, 356]) { rect(c, '#0a101c', x, 78, 62, 38); rect(c, '#123a3a', x + 2, 80, 58, 34); drawText(c, 'PING', x + 31, 84, { align: 'center', color: '#5df0c4', shadow: null }); drawText(c, '999 ms', x + 31, 97, { align: 'center', color: '#ff5d6c', shadow: null }); } },
  ],
  jackson: [
    (c, r) => { for (let i = 0; i < 9; i++) { const x = i * 58 + r() * 10; wrap(d => pxDisc(c, '#1d1b27', x + d, 92, 34 + (i % 3) * 5)); } rect(c, '#1d1b27', 0, 96, LW, 130); for (let i = 0; i < 26; i++) rect(c, '#262433', r() * LW, 60 + r() * 60, 2, 1); },
    (c, r) => { for (let i = 0; i < 10; i++) { const x = i * 52 + r() * 18; rect(c, '#14121c', x, 96, 6, 120); rect(c, '#1a1824', x + 1, 96, 1, 120); } for (let i = 0; i < 70; i++) rect(c, ['#7a4a22', '#8f6a2a', '#5a3a2a'][Math.floor(r() * 3)], r() * LW, 60 + r() * 100, 1, 1); for (let i = 0; i < 12; i++) wrap(d => pxDisc(c, '#14121c', i * 43 + d, 74 + (i % 2) * 8, 24)); },
    (c) => { for (let x = 0; x < LW; x += 8) { rect(c, '#100e17', x + 3, 158, 2, 40); rect(c, '#100e17', x + 2, 155, 4, 3); } rect(c, '#100e17', 0, 164, LW, 2); rect(c, '#100e17', 0, 186, LW, 40); },
  ],
  lair: [
    (c, r) => { for (let y = 14; y < 216; y += 22) for (let x = 0; x < LW; x += 32) { rect(c, '#220e28', x + 2, y, 28, 18); for (let i = 0; i < 6; i++) if (r() < 0.5) rect(c, ['#ff5d6c', '#8a5cf0', '#3fd6a8', '#5ec8ff'][Math.floor(r() * 4)], x + 5 + i * 4, y + 8, 1, 1); } },
    (c) => { for (const x of [110, 366]) { rect(c, '#0d0612', x - 2, 28, 126, 74); rect(c, '#1b2d6b', x, 30, 122, 70); drawText(c, 'CONNECTION', x + 61, 46, { align: 'center', color: '#ff5d6c', bold: true }); drawText(c, 'LOST', x + 61, 58, { align: 'center', color: '#ff5d6c', bold: true }); rect(c, '#e8ebf5', x + 54, 76, 14, 7); rect(c, '#e8ebf5', x + 52, 79, 4, 7); rect(c, '#e8ebf5', x + 66, 79, 4, 7); rect(c, '#1b2d6b', x + 57, 78, 3, 1); } },
    (c) => { for (let x = 0; x < LW; x += 128) { rect(c, '#12061a', x + 6, 0, 12, 216); rect(c, '#3a1644', x + 8, 0, 3, 216); rect(c, '#12061a', x, 150, 24, 8); for (let k = 0; k < 3; k++) rect(c, '#3d5a4c', x + 60 + k * 14, 178 - k % 2 * 4, 12, 8 + k % 2 * 4), rect(c, '#24382f', x + 65 + k * 14, 180, 2, 3); } rect(c, '#1a0a22', 0, 186, LW, 40); },
  ],
};

export function backdrop(theme: string): Backdrop {
  let b = cache.get(theme); if (b) return b;
  const t = THEMES.find(x => x.id === theme) ?? THEMES[0]; const p = L[theme] ?? L.gym;
  b = { sky: sky(t.skyTop, t.skyBottom), layers: p.map((f, i) => { const [cv, c] = makeCanvas(LW, 260); f(c, rng(17 + i * 101)); return { c: cv, f: [0.12, 0.3, 0.52][i] }; }) };
  cache.set(theme, b); return b;
}
/** below: how far the camera sits above the bottom of the level, in pixels. */
export function drawBackdrop(c: C, theme: string, camX: number, below: number) {
  const b = backdrop(theme); c.drawImage(b.sky, 0, 0);
  for (const l of b.layers) { const x = -Math.round((camX * l.f) % LW); const y = Math.round(Math.min(44, below * l.f * 0.5)); c.drawImage(l.c, x, y); if (x + LW < VIEW_W) c.drawImage(l.c, x + LW, y); if (y > 0 && theme === 'party') void 0; }
}

// ---- snow, shared by the card and title ----
export class Snow {
  f: { x: number; y: number; s: number; p: number }[] = []; private t = 0;
  constructor(n = 90) { for (let i = 0; i < n; i++) this.f.push({ x: Math.random() * VIEW_W, y: Math.random() * VIEW_H, s: 10 + Math.random() * 26, p: Math.random() * 6 }); }
  step(dt: number) { this.t += dt; for (const q of this.f) { q.y += q.s * dt; q.x += Math.sin(this.t + q.p) * 8 * dt; if (q.y > VIEW_H) { q.y = -2; q.x = Math.random() * VIEW_W; } } }
  draw(c: C) { c.fillStyle = '#ffffff'; for (const q of this.f) { const s = q.s > 28 ? 2 : 1; c.fillRect(Math.round(q.x), Math.round(q.y), s, s); } }
}
