import base from '../../assets/sprites/sprites.json';
import more from '../../expansion/sprites/sprites.json';

export interface Anim { from: number; count: number }
export interface CharMeta {
  file: string; frameWidth: number; frameHeight: number; feetY: number;
  anims: Record<string, Anim>; hitbox: { w: number; h: number };
  hitboxByAnim?: Record<string, { w: number; h: number }>; stretchArmAnchor?: { x: number; y: number };
}
export interface ObjMeta { file: string; frameWidth: number; frameHeight: number; frames: number }
export const CHARS = { ...base.characters, ...more.characters } as unknown as Record<string, CharMeta>;
export const OBJS = { ...base.objects, ...more.objects } as unknown as Record<string, ObjMeta>;
export const THEMES = [...base.themes, ...more.themes];

const urls = import.meta.glob(['../../assets/sprites/*.png', '../../expansion/sprites/*.png'], { eager: true, query: '?inline', import: 'default' }) as Record<string, string>;

type Variant = 'n' | 'white' | 'gold' | 'grey' | 'ghost' | 'dark';
const strips = new Map<string, HTMLImageElement>();
const cache = new Map<string, HTMLCanvasElement>();

export function loadSprites(): Promise<void> {
  const all = { ...CHARS, ...OBJS };
  return Promise.all(Object.entries(all).map(([name, m]) => new Promise<void>((res, rej) => {
    const url = urls['../../assets/sprites/' + m.file] ?? urls['../../expansion/sprites/' + m.file];
    if (!url) return rej(new Error('missing sprite ' + m.file));
    const img = new Image();
    img.onload = () => { strips.set(name, img); res(); };
    img.onerror = () => rej(new Error('could not decode ' + m.file));
    img.src = url;
  }))).then(() => undefined);
}

export function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d')!; x.imageSmoothingEnabled = false;
  return [c, x];
}

/** One frame, optionally flipped or tinted, cached. Tints never touch the source art. */
export function frame(name: string, index: number, flip = false, variant: Variant = 'n'): HTMLCanvasElement {
  const key = `${name}|${index}|${flip ? 1 : 0}|${variant}`;
  let c = cache.get(key);
  if (c) return c;
  const m = CHARS[name] ?? OBJS[name];
  const img = strips.get(name);
  let g: CanvasRenderingContext2D;
  [c, g] = makeCanvas(m.frameWidth, m.frameHeight);
  if (img) {
    if (flip) { g.translate(m.frameWidth, 0); g.scale(-1, 1); }
    g.drawImage(img, index * m.frameWidth, 0, m.frameWidth, m.frameHeight, 0, 0, m.frameWidth, m.frameHeight);
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (variant === 'grey') {
      const d = g.getImageData(0, 0, c.width, c.height);
      for (let i = 0; i < d.data.length; i += 4) { const v = (d.data[i] * 3 + d.data[i + 1] * 6 + d.data[i + 2]) / 10 * 0.8; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; }
      g.putImageData(d, 0, 0);
    } else if (variant !== 'n') {
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = variant === 'white' ? '#ffffff' : variant === 'gold' ? '#ffd84a' : variant === 'dark' ? '#17121f' : '#b8e6ff';
      g.fillRect(0, 0, c.width, c.height);
    }
  }
  cache.set(key, c);
  return c;
}

export interface DrawOpts { flip?: boolean; variant?: Variant; outline?: Variant; alpha?: number; sx?: number; sy?: number }

function put(ctx: CanvasRenderingContext2D, name: string, i: number, x: number, y: number, o: DrawOpts, footY: number) {
  const { flip = false, variant = 'n', outline, alpha = 1, sx = 1, sy = 1 } = o;
  const f = frame(name, i, flip, variant);
  const w = Math.round(f.width * sx), h = Math.round(f.height * sy);
  const dx = Math.round(x) - Math.round(w / 2), dy = Math.round(y) - Math.round(footY * sy);
  if (alpha !== 1) ctx.globalAlpha = alpha;
  if (outline) {
    const s = frame(name, i, flip, outline);
    for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.drawImage(s, dx + ox, dy + oy, w, h);
  }
  ctx.drawImage(f, dx, dy, w, h);
  if (alpha !== 1) ctx.globalAlpha = 1;
}

/** Draw a character so its feet (feetY in sprites.json) sit exactly at (x, y). */
export function drawChar(ctx: CanvasRenderingContext2D, name: string, anim: string, t: number, x: number, y: number, o: DrawOpts = {}, fps = 10) {
  const m = CHARS[name]; const a = m.anims[anim] ?? m.anims.idle;
  put(ctx, name, a.from + (Math.floor(t * fps) % a.count + a.count) % a.count, x, y, o, m.feetY);
}
/** Draw an object frame with its bottom-center at (x, y). */
export function drawObj(ctx: CanvasRenderingContext2D, name: string, i: number, x: number, y: number, o: DrawOpts = {}) {
  put(ctx, name, i, x, y, o, OBJS[name].frameHeight);
}
/** Draw an object frame with its top-left at (x, y). */
export function drawTile(ctx: CanvasRenderingContext2D, name: string, i: number, x: number, y: number) {
  ctx.drawImage(frame(name, i), Math.round(x), Math.round(y));
}
