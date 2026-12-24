// A 5x7 bitmap font (plus one descender row). Each glyph is rows of '#' packed as numbers.
const G: Record<string, string> = {
  A: '.###. #...# #...# ##### #...# #...# #...#', B: '####. #...# #...# ####. #...# #...# ####.',
  C: '.###. #...# #.... #.... #.... #...# .###.', D: '####. #...# #...# #...# #...# #...# ####.',
  E: '##### #.... #.... ####. #.... #.... #####', F: '##### #.... #.... ####. #.... #.... #....',
  G: '.###. #...# #.... #.### #...# #...# .###.', H: '#...# #...# #...# ##### #...# #...# #...#',
  I: '### .#. .#. .#. .#. .#. ###', J: '..### ...#. ...#. ...#. ...#. #..#. .##..',
  K: '#...# #..#. #.#.. ##... #.#.. #..#. #...#', L: '#.... #.... #.... #.... #.... #.... #####',
  M: '#...# ##.## #.#.# #.#.# #...# #...# #...#', N: '#...# ##..# ##..# #.#.# #..## #..## #...#',
  O: '.###. #...# #...# #...# #...# #...# .###.', P: '####. #...# #...# ####. #.... #.... #....',
  Q: '.###. #...# #...# #...# #.#.# #..#. .##.#', R: '####. #...# #...# ####. #.#.. #..#. #...#',
  S: '.#### #.... #.... .###. ....# ....# ####.', T: '##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..',
  U: '#...# #...# #...# #...# #...# #...# .###.', V: '#...# #...# #...# #...# #...# .#.#. ..#..',
  W: '#...# #...# #...# #.#.# #.#.# ##.## #...#', X: '#...# #...# .#.#. ..#.. .#.#. #...# #...#',
  Y: '#...# #...# .#.#. ..#.. ..#.. ..#.. ..#..', Z: '##### ....# ...#. ..#.. .#... #.... #####',
  a: '..... ..... .###. ....# .#### #...# .####', b: '#.... #.... ####. #...# #...# #...# ####.',
  c: '.... .... .### #... #... #... .###', d: '....# ....# .#### #...# #...# #...# .####',
  e: '..... ..... .###. #...# ##### #.... .###.', f: '..## .#.. ###. .#.. .#.. .#.. .#..',
  g: '..... ..... .#### #...# #...# .#### ....# .###.', h: '#.... #.... ####. #...# #...# #...# #...#',
  i: '# . # # # # #', j: '..# ... ..# ..# ..# ..# #.# .#.', k: '#... #... #..# #.#. ##.. #.#. #..#',
  l: '#. #. #. #. #. #. .#', m: '..... ..... ##.#. #.#.# #.#.# #.#.# #.#.#',
  n: '..... ..... ####. #...# #...# #...# #...#', o: '..... ..... .###. #...# #...# #...# .###.',
  p: '..... ..... ####. #...# #...# ####. #.... #....', q: '..... ..... .#### #...# #...# .#### ....# ....#',
  r: '.... .... #.## ##.. #... #... #...', s: '.... .... .### #... .##. ...# ###.',
  t: '.#.. .#.. ###. .#.. .#.. .#.. ..##', u: '..... ..... #...# #...# #...# #...# .####',
  v: '..... ..... #...# #...# #...# .#.#. ..#..', w: '..... ..... #...# #.#.# #.#.# #.#.# .#.#.',
  x: '..... ..... #...# .#.#. ..#.. .#.#. #...#', y: '..... ..... #...# #...# #...# .#### ....# .###.',
  z: '..... ..... ##### ...#. ..#.. .#... #####',
  '0': '.###. #...# #..## #.#.# ##..# #...# .###.', '1': '..#.. .##.. ..#.. ..#.. ..#.. ..#.. .###.',
  '2': '.###. #...# ....# ..##. .#... #.... #####', '3': '####. ....# ....# .###. ....# ....# ####.',
  '4': '...#. ..##. .#.#. #..#. ##### ...#. ...#.', '5': '##### #.... ####. ....# ....# #...# .###.',
  '6': '.###. #.... #.... ####. #...# #...# .###.', '7': '##### ....# ...#. ..#.. ..#.. ..#.. ..#..',
  '8': '.###. #...# #...# .###. #...# #...# .###.', '9': '.###. #...# #...# .#### ....# ....# .###.',
  '.': '. . . . . . #', ',': '.. .. .. .. .. .# .# #.', '!': '# # # # # . #', '?': '.###. #...# ....# ..##. ..#.. ..... ..#..',
  "'": '# # . . . . .', '"': '#.# #.# ... ... ... ... ...', ':': '. . # . . # .', ';': '.. .. .# .. .. .# .# #.',
  '-': '... ... ... ### ... ... ...', '+': '..... ..#.. ..#.. ##### ..#.. ..#.. .....', '=': '.... .... #### .... #### .... ....',
  '/': '....# ....# ...#. ..#.. .#... #.... #....', '\\': '#.... #.... .#... ..#.. ...#. ....# ....#',
  '(': '.# #. #. #. #. #. .#', ')': '#. .# .# .# .# .# #.', '[': '## #. #. #. #. #. ##', ']': '## .# .# .# .# .# ##',
  '<': '...# ..#. .#.. #... .#.. ..#. ...#', '>': '#... .#.. ..#. ...# ..#. .#.. #...',
  '*': '..... #.#.# .###. ##### .###. #.#.# .....', '%': '##..# ##..# ...#. ..#.. .#... #..## #..##',
  '$': '..#.. .#### #.#.. .###. ..#.# ####. ..#..', '#': '.#.#. .#.#. ##### .#.#. ##### .#.#. .#.#.',
  '&': '.##.. #..#. #.#.. .#... #.#.# #..#. .##.#', '_': '..... ..... ..... ..... ..... ..... #####',
  '@': '.###. #...# #.### #.#.# #.### #.... .###.', '|': '# # # # # # #', '~': '..... ..... .#..# #.#.# #..#. ..... .....',
  // pictograms
  '\x01': '..... .#.#. ##### ##### .###. ..#.. .....', // heart
  '\x02': '..#.. .###. ##### ..#.. ..#.. ..#.. .....', // up
  '\x03': '..#.. ..#.. ..#.. ##### .###. ..#.. .....', // down
  '\x04': '..#.. .##.. ##### .##.. ..#.. ..... .....', // left
  '\x05': '..#.. ..##. ##### ..##. ..#.. ..... .....', // right
  '\x06': '....# ....# ...#. #..#. .##.. ..#.. .....', // tick
};

interface Glyph { w: number; px: number[] }
const glyphs = new Map<string, Glyph>();
for (const [ch, def] of Object.entries(G)) {
  const rows = def.split(' ');
  const px: number[] = [];
  rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] === '#') px.push(x, y); });
  glyphs.set(ch, { w: Math.max(...rows.map(r => r.length)), px });
}
const FALLBACK = glyphs.get('?')!;
const SPACE = 4;
export const LINE = 10;

export interface TextOpts {
  color?: string; shadow?: string | null; outline?: string | null; align?: 'left' | 'center' | 'right'; bold?: boolean; scale?: number;
}

export function textWidth(s: string, bold = false, scale = 1): number {
  let w = 0;
  for (const c of s) w += (c === ' ' ? SPACE : (glyphs.get(c) ?? FALLBACK).w + 1 + (bold ? 1 : 0));
  return Math.max(0, w - 1) * scale;
}

function blit(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, bold: boolean, scale: number) {
  let cx = x;
  for (const c of s) {
    if (c === ' ') { cx += SPACE * scale; continue; }
    const g = glyphs.get(c) ?? FALLBACK;
    for (let i = 0; i < g.px.length; i += 2) ctx.fillRect(cx + g.px[i] * scale, y + g.px[i + 1] * scale, scale + (bold ? scale : 0), scale);
    cx += (g.w + 1 + (bold ? 1 : 0)) * scale;
  }
}

const cache = new Map<string, HTMLCanvasElement>();
export function drawText(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, o: TextOpts = {}) {
  if (!s) return;
  const { color = '#ffffff', shadow = '#17121f', outline = null, align = 'left', bold = false, scale = 1 } = o;
  const w = textWidth(s, bold, scale);
  const px = Math.round(align === 'center' ? x - w / 2 : align === 'right' ? x - w : x);
  const key = `${s}|${color}|${outline ?? ''}|${shadow ?? ''}|${bold ? 1 : 0}|${scale}`;
  let cv = cache.get(key);
  if (!cv) {
    if (cache.size > 500) for (const k of [...cache.keys()].slice(0, 250)) cache.delete(k);
    cv = document.createElement('canvas'); cv.width = w + 4 * scale + 4; cv.height = 10 * scale + 4;
    const c = cv.getContext('2d')!; const X = scale, Y = scale;
    if (outline) { c.fillStyle = outline; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) blit(c, s, X + dx * scale, Y + dy * scale, bold, scale); }
    else if (shadow) { c.fillStyle = shadow; blit(c, s, X + scale, Y + scale, bold, scale); }
    c.fillStyle = color; blit(c, s, X, Y, bold, scale);
    cache.set(key, cv);
  }
  ctx.drawImage(cv, px - scale, Math.round(y) - scale);
}

/** Word wrap to a pixel width. Newlines in the text are kept. */
export function wrapText(s: string, maxW: number, bold = false): string[] {
  const out: string[] = [];
  for (const para of s.split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      const next = line ? line + ' ' + word : word;
      if (line && textWidth(next, bold) > maxW) { out.push(line); line = word; } else line = next;
    }
    out.push(line);
  }
  return out;
}
export const hasGlyph = (c: string) => c === ' ' || c === '\n' || glyphs.has(c);
