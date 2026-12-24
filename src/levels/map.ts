/** Turns a drawn block of text into map rows. Rows are bottom-aligned, so tall empty skies can be left out. */
export const M = (s: string): string[] => s.split('\n').map(l => l.trim()).filter(Boolean);
/** Raises a chunk: its bottom row repeats n times, so a level can climb. */
export const up = (n: number, s: string): string[] => { const r = M(s); return [...r, ...new Array<string>(n).fill(r[r.length - 1])]; };
/*
 * MAP SYMBOLS
 *  #  ground            B  brick             =  drop-through platform     ^  spikes
 *  o  roll              ?  prize: 5 rolls    h  prize: Chrome Hose        J F V G  prize: Jet, Blaster, Hover, Golden
 *  ~  water             %  fake wall         D  slippery dance floor      1 2  tiles solid on alternate beats
 *  > <  conveyor        |  switch gate       I  invisible wall
 *  S  start             K  checkpoint        X  goal                      c  iced capp     $  hidden $5 bill
 *  m  Moe    k  Marko   b  Headset Bat       f  Floatmingo                x  shade crawler Y  shade brute
 *  p  pipe with Plunger P  plain pipe        T  trampoline                t  barbell       R  rope
 *  r  Rooch (says the chunk's `tip`)         l  lamp    n  bench          g  Golden Hose stand
 *  z  lightning spot    j  water jet         w  fire    s  switch         L  laser
 * Any other symbol is defined next to the chunk or level in `defs`.
 */
