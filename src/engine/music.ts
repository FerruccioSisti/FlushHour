// Original chiptune loops. Melodies are written by hand, one bar per '|', sixteen steps a bar.
// A token is a note (c5, f#4), '-' holds the previous note, '.' is silence. Tokens split the bar evenly.
export type ChipId = 'title' | 'map' | 'gym' | 'shore' | 'party' | 'pipes' | 'school' | 'woods' | 'server' | 'jackson' | 'boss' | 'final' | 'gold' | 'victory' | 'lair' | 'night' | 'lunch' | 'arena';
/** The $5 Club song comes as two finished recordings (expansion/audio), everything else is synthesized below. */
export type ClubId = 'club' | 'clubboss';
export type TrackId = ChipId | ClubId;
export interface Note { f: number; len: number }
export interface Channel { kind: 'lead' | 'arp' | 'bass' | 'saw' | 'drum'; vol: number; notes: (Note | null)[] }
export interface Track { bpm: number; channels: Channel[] }

const SEMI: Record<string, number> = { c: 0, 'c#': 1, d: 2, 'd#': 3, e: 4, f: 5, 'f#': 6, g: 7, 'g#': 8, a: 9, 'a#': 10, b: 11 };
const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);
function midi(n: string) { const m = /^([a-g]#?)(\d)$/.exec(n); if (!m) throw new Error('bad note ' + n); return SEMI[m[1]] + 12 * (+m[2] + 1); }

function melody(s: string): (Note | null)[] {
  const out: (Note | null)[] = []; let last: Note | null = null;
  for (const bar of s.trim().split('|')) {
    const tk = bar.trim().split(/\s+/); const len = 16 / tk.length;
    if (!Number.isInteger(len)) throw new Error('bar does not divide: ' + bar);
    for (const t of tk) {
      if (t === '-') { if (last) last.len += len; for (let i = 0; i < len; i++) out.push(null); continue; }
      last = t === '.' ? null : { f: hz(midi(t)), len };
      out.push(last); for (let i = 1; i < len; i++) out.push(null);
    }
  }
  return out;
}
const CH: Record<string, number[]> = { '': [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 10], m7: [0, 3, 10], s: [0, 5, 7], d: [0, 3, 6] };
function chord(c: string) { const m = /^([A-G]#?)(m7|m|7|s|d)?$/.exec(c); if (!m) throw new Error('bad chord ' + c); return { root: SEMI[m[1].toLowerCase()], iv: CH[m[2] ?? ''] }; }
/** Arpeggio: digits pick chord tones (3 = octave), '.' rests. Sixteen characters per bar. */
function arp(chords: string, pat: string, oct = 4): (Note | null)[] {
  return chords.trim().split(/\s+/).flatMap(c => { const { root, iv } = chord(c); return [...pat].map(p => p === '.' ? null : { f: hz(12 * (oct + 1) + root + (p === '3' ? 12 : iv[+p])), len: 1 }); });
}
/** Bass: r root, o octave, f fifth, '.' rest, '-' hold. */
function bass(chords: string, pat: string): (Note | null)[] {
  return chords.trim().split(/\s+/).flatMap(c => {
    const { root, iv } = chord(c); let last: Note | null = null;
    return [...pat].map(p => {
      if (p === '-') { if (last) last.len++; return null; }
      if (p === '.') return last = null;
      return last = { f: hz(36 + root + (p === 'o' ? 12 : p === 'f' ? iv[2] : 0)), len: 1 };
    });
  });
}
const drums = (...bars: string[]): (Note | null)[] => bars.flatMap(b => [...b].map(c => c === 'k' ? { f: 1, len: 1 } : c === 's' ? { f: 2, len: 1 } : c === 'h' ? { f: 3, len: 1 } : null));

interface Def { bpm: number; ch: string; lead: string; lead2?: string; arpPat: string; arpOct?: number; bassPat: string; drum: string[]; saw?: boolean; arpVol?: number }
function make(d: Def): Track {
  const channels: Channel[] = [
    { kind: d.saw ? 'saw' : 'lead', vol: 1, notes: melody(d.lead) },
    { kind: 'arp', vol: d.arpVol ?? 0.5, notes: arp(d.ch, d.arpPat, d.arpOct ?? 4) },
    { kind: 'bass', vol: 0.8, notes: bass(d.ch, d.bassPat) },
  ];
  if (d.lead2) channels.push({ kind: 'lead', vol: 0.5, notes: melody(d.lead2) });
  if (d.drum.length) channels.push({ kind: 'drum', vol: 0.6, notes: drums(...d.drum) });
  return { bpm: d.bpm, channels };
}

export const TRACKS: Record<ChipId, Track> = {
  title: make({ bpm: 104, ch: 'D Bm G A D Bm Em A G A F#m Bm Em A D D', arpPat: '0.1.2.1.3.1.2.1.', arpOct: 5, arpVol: 0.35, bassPat: 'r-----f-r---f---', drum: ['k...h...s...h...'],
    lead: 'f#5 - a5 f#5 | d5 - - e5 | g5 f#5 e5 d5 | e5 - - . | f#5 - a5 b5 | d6 - b5 a5 | g5 f#5 e5 g5 | a5 - - . | b5 - a5 g5 | a5 - g5 f#5 | a5 f#5 c#5 f#5 | d5 - - . | g5 - f#5 e5 | c#5 e5 a5 g5 | f#5 - e5 d5 | d5 - - .' }),
  map: make({ bpm: 112, ch: 'C Am F G C Am Dm G', arpPat: '0..1..2.0..1..2.', bassPat: 'r...f...r...f.o.', drum: ['k..hs..hk.khs..h'],
    lead: 'e5 . g5 . c6 . g5 . | a5 - g5 e5 - . c5 . | f5 . a5 . c6 . a5 . | g5 - - . d5 e5 f5 g5 | e5 . g5 . c6 . e6 . | d6 - c6 a5 - . g5 . | f5 . e5 . d5 . f5 . | g5 - b4 - d5 - . .' }),
  gym: make({ bpm: 138, ch: 'E E A A E E B A E E A A C#m B E E', arpPat: '0.2.0.2.1.2.1.2.', bassPat: 'r.r.o.r.r.r.o.f.', drum: ['k.h.s.h.k.k.s.h.', 'k.h.s.h.k.h.s.ss'],
    lead: 'e5 . e5 g#5 . b5 . g#5 | b5 - - . g#5 f#5 e5 . | a5 . a5 c#6 . a5 . e5 | f#5 - e5 - c#5 - . . | e5 . e5 g#5 . b5 . e6 | d#6 - b5 - g#5 - . . | f#5 . f#5 a5 . b5 . a5 | c#6 - b5 a5 - e5 . . | g#5 - b5 - e6 - b5 - | c#6 b5 g#5 e5 - - . . | a5 - c#6 - e6 - c#6 - | b5 a5 f#5 e5 - - . . | e5 g#5 c#6 - b5 g#5 e5 . | d#5 f#5 b5 - a5 f#5 d#5 . | e5 . b4 . e5 . g#5 . | e5 - - - . . . .' }),
  shore: make({ bpm: 126, ch: 'F A# C F Dm A# C C F A# C Am A# C F F', arpPat: '0.12.1.20.12.1.2', arpOct: 5, arpVol: 0.32, bassPat: 'r..r..f.r..r..o.', drum: ['k..hs.h.k.khs.hh'],
    lead: 'a5 - . c6 - . a5 . | f5 - g5 a#5 - g5 f5 . | e5 - . g5 - . c6 . | a5 - - - . . c5 d5 | f5 - . a5 - . d6 . | c#6 d6 c6 a#5 - g5 . . | g5 - e5 g5 - a5 g5 . | c6 - - - . . . . | a5 a5 . c6 . a5 f5 . | g5 - a#5 d6 - c6 a#5 . | c6 . a#5 . a5 . g5 . | a5 - e5 - c5 - . . | d5 f5 a#5 - a5 g5 f5 . | e5 g5 c6 - a#5 g5 e5 . | f5 . a5 . c6 . a5 . | f5 - - - . . . .' }),
  party: make({ bpm: 120, ch: 'Am7 Am7 Dm7 Dm7 F G Am7 E7 Am7 Am7 Dm7 Dm7 F G Am7 Am7', arpPat: '..2...1...2.1.2.', arpVol: 0.6, bassPat: 'r..o..r.r..or.o.', drum: ['k.h.k.hsk.h.k.hs', 'k.h.k.hsk.h.kshs'],
    lead: 'a5 . . a5 . g5 a5 . | c6 . a5 . g5 e5 . . | d5 . . f5 . a5 f5 . | d5 - c5 d5 - . . . | f5 . a5 . c6 . a5 . | g5 . b5 . d6 . b5 . | c6 b5 a5 g5 e5 - . . | g#5 - b5 - e5 - . . | e6 . . e6 . d6 c6 . | a5 . c6 . e6 - . . | f6 . . e6 . d6 a5 . | d6 - c6 a5 - . . . | f5 a5 c6 a5 f5 a5 c6 . | g5 b5 d6 b5 g5 b5 d6 . | c6 - a5 - e5 - g5 - | a5 - - . . . . .' }),
  pipes: make({ bpm: 108, ch: 'Gm Gm D# D# Cm Cm D7 D7 Gm Gm A# F D# Cm D7 Gm', arpPat: '0...2...1...2...', arpOct: 5, arpVol: 0.4, bassPat: 'r.r...f.r.r...o.', drum: ['k..h..s.k.k...s.', 'k..h..s.k..hh.s.'],
    lead: 'g4 . a#4 . d5 . . g4 | . a#4 . d5 - . . . | g4 . a#4 . d#5 . . d5 | . a#4 . g4 - . . . | c5 . d#5 . g5 . . f5 | . d#5 . c5 - . . . | f#5 - - d5 - - a4 - | c5 - a4 - f#4 - . . | g5 . d5 . a#4 . . g5 | . a5 . a#5 - . . . | f5 . d5 . a#4 . . f5 | . g5 . a5 - . . . | g5 - f5 d#5 - d5 a#4 . | c5 - d#5 g5 - f5 d#5 . | d5 - f#5 - a5 - c6 - | a#5 - g5 - g4 - . .' }),
  school: make({ bpm: 132, ch: 'G C G D G C D G Em C G D Em C D G', arpPat: '0.2.1.2.0.2.1.2.', bassPat: 'r...o...r.f.o...', drum: ['k...s..hk.k.s...', 'k...s..hk.k.s.s.'],
    lead: 'd5 - g5 . . b5 . . | c6 b5 a5 g5 - e5 . . | d5 - g5 . . b5 . . | a5 - - - . . . . | d5 - g5 . . b5 . d6 | e6 - d6 c6 - a5 . . | b5 . a5 . f#5 . d5 . | g5 - - - . . . . | e5 g5 . e5 g5 . b5 . | c6 - b5 g5 - e5 . . | d5 g5 . d5 g5 . b5 . | a5 - f#5 d5 - . . . | e5 g5 . e5 g5 . b5 . | e6 - d6 c6 - g5 . . | f#5 a5 c6 a5 f#5 a5 d5 . | g5 . d5 . g5 . . .' }),
  woods: make({ bpm: 96, ch: 'Em Em C C G D Em Bm Em Em C C Am Bm Em Em', arpPat: '0.1.2.3.2.1.0.2.', arpOct: 5, arpVol: 0.3, bassPat: 'r-------f---o---', drum: ['k.......s..h....', 'k..h....s.....h.'],
    lead: 'b5 - - g5 | e5 - - - | g5 - - a5 | b5 - - . | d6 - b5 g5 | a5 - f#5 d5 | g5 - - e5 | f#5 - - . | e5 g5 b5 e6 | d6 - b5 - | c6 - a5 g5 | e5 - - . | c5 e5 a5 c6 | b5 - f#5 - | g5 - f#5 e5 | e5 - - .' }),
  server: make({ bpm: 144, ch: 'Dm Dm Dm C A# A# C C Dm Dm F C A# Gm A A', arpPat: '0120312001203120', arpVol: 0.4, bassPat: 'r.rr.rr.r.rr.ro.', drum: ['k.hhs.hhk.hhs.hh', 'k.hhs.hhkkhhs.sh'],
    lead: 'd5 . . . a5 . . . | g5 . f5 . d5 . . . | d5 . . . a5 . c6 . | a#5 a5 g5 - e5 . . . | f5 . . . d6 . . . | c6 . a#5 . f5 . . . | e5 g5 c6 - g5 e5 . . | c5 - - - . . . . | d6 . a5 . f5 . a5 . | d6 . f6 . e6 . d6 . | c6 . a5 . f5 . a5 . | c6 - a#5 - g5 - . . | d5 f5 a#5 d6 - a#5 f5 . | g5 a#5 d6 g6 - d6 a#5 . | a5 - c#6 - e6 - c#6 - | a5 - - - . . . .' }),
  jackson: make({ bpm: 92, ch: 'Cm Cm G# G# Fm Fm G7 G7 Cm Cm G# A# Fm Dd G7 G7', arpPat: '0..1....2..1....', arpOct: 5, arpVol: 0.28, bassPat: 'r-----..r---f---', drum: ['k.......s.......', 'k.....k.s....h..'],
    lead: 'g5 - - d#5 | c5 - - . | g#5 - g5 d#5 | c5 - - . | f5 - g#5 c6 | b5 - g#5 f5 | g5 - f5 d5 | b4 - - . | c6 - g5 d#5 | d5 - d#5 c5 | c6 - d#6 c6 | d6 - a#5 f5 | g#5 - g5 f5 | d5 f5 g#5 b5 | c6 b5 g#5 g5 | g5 - - .' }),
  lair: make({ bpm: 134, ch: 'Fm Fm C# C# D# D# C C Fm Fm G#m G#m C# D# C C', arpPat: '0.0.1.0.2.0.1.0.', bassPat: 'r.r.r.o.r.r.r.f.', drum: ['k..hs..hk.k.s..h'],
    lead: 'f5 - . f5 g#5 - . c6 | a#5 g#5 g5 f5 - . . . | f5 - . f5 g#5 - . c#6 | c6 a#5 g#5 f5 - . . . | g5 - . g5 a#5 - . d#6 | c#6 c6 a#5 g5 - . . . | e5 - g5 - c6 - a#5 - | g5 - e5 - c5 - . . | f6 - c6 - g#5 - f5 - | g5 g#5 a#5 c6 - . . . | d#6 - b5 - g#5 - d#5 - | f#5 g#5 a#5 b5 - . . . | c#6 - g#5 - f5 - c#5 - | d#6 - a#5 - g5 - d#5 - | c5 e5 g5 a#5 c6 - g5 - | e6 - c6 - g5 - . .' }),
  boss: make({ bpm: 156, ch: 'Em Em C D Em Em C B7 Em G A C Em D C B7', arpPat: '0.2.3.2.0.2.3.2.', bassPat: 'r.rrr.rrr.rro.f.', drum: ['k.h.s.hkk.h.s.h.', 'k.h.s.hkk.s.s.ss'], saw: true,
    lead: 'e5 . e5 . g5 . e5 b4 | e5 g5 b5 a5 g5 f#5 e5 . | g5 . g5 . c6 . g5 e5 | f#5 a5 d6 c6 b5 a5 f#5 . | e5 . e5 . g5 . e5 b4 | e5 g5 b5 e6 d6 b5 g5 . | c6 - b5 - a5 - g5 - | f#5 - d#5 - b4 - . . | e6 - - b5 - - g5 - | d6 - - b5 - - g5 - | c#6 - - a5 - - e5 - | e6 - c6 - g5 - . . | e6 d6 b5 g5 e5 g5 b5 . | d6 c6 a5 f#5 d5 f#5 a5 . | c6 b5 g5 e5 c5 e5 g5 . | b5 a5 f#5 d#5 b4 d#5 f#5 .' }),
  final: make({ bpm: 168, ch: 'Am Am F G Am Am F E7 Dm Am Dm E7 F G G#d E7', arpPat: '0123012301230123', arpVol: 0.4, bassPat: 'r.rrr.rrr.rrr.of', drum: ['k.k.s.k.k.k.s.kh', 'k.k.s.k.k.k.s.ss'], saw: true,
    lead: 'a5 . a5 . c6 a5 . e6 | d6 . c6 . b5 . a5 . | f5 . f5 . a5 f5 . c6 | b5 . a5 . g5 . d5 . | a5 . a5 . c6 a5 . e6 | g6 . e6 . d6 . c6 . | a5 c6 f6 - e6 d6 c6 . | b5 - g#5 - e5 - . . | f6 - - e6 - - d6 - | e6 - - c6 - - a5 - | f6 - e6 - d6 - a5 - | g#5 b5 d6 e6 - . . . | c6 . a5 . f5 . a5 c6 | d6 . b5 . g5 . b5 d6 | d6 . b5 . g#5 . b5 d6 | e6 - - - g#5 - b5 -' }),
  night: make({ bpm: 100, ch: 'Fm7 Fm7 A#m7 A#m7 C#  D# Cm7 Fm7 Fm7 Fm7 A#m7 D#7 G#  C# Cm7 C7', arpPat: '..0.2...1.0.3...', arpOct: 5, arpVol: 0.34, bassPat: 'r--.r.o.--.r.f..', drum: ['k..h..s..k.h..s.', 'k..h..s..k.hs.sh'],
    lead: 'c5 . d#5 f5 - . g#5 . | g5 f5 d#5 c5 - . . . | c#5 . f5 g#5 - . a#5 . | g#5 f5 c#5 a#4 - . . . | f5 - g#5 - c6 - a#5 g#5 | g5 - a#5 - d#5 - . . | d#5 . g5 . a#5 . g5 d#5 | f5 - - - . . c5 d#5 | f5 . g#5 c6 - . a#5 . | g#5 g5 f5 d#5 - . f5 . | c#6 . a#5 . f5 . c#6 c6 | a#5 - g5 - d#5 - . . | c6 - g#5 - d#5 - g#5 c6 | c#6 - g#5 - f5 - . . | d#6 . c6 . a#5 . g5 . | e5 - g5 - a#5 - c6 .' }),
  lunch: make({ bpm: 152, ch: 'C C F F G G C G C Am F D7 G E7 F G', arpPat: '0.21.02.0.21.02.', arpVol: 0.42, bassPat: 'r...f...r...f.o.', drum: ['k.hhs.h.k.k.s.h.', 'k.hhs.h.k.hsshss'],
    lead: 'g5 e5 c5 e5 g5 . c6 . | b5 c6 b5 g5 e5 . . . | a5 f5 c5 f5 a5 . d6 . | c6 d6 c6 a5 f5 . . . | d6 b5 g5 b5 d6 . f6 . | e6 d6 b5 g5 a5 b5 . . | c6 . g5 . e5 . g5 . | b5 - d6 - g5 . . . | e6 . e6 d6 c6 . g5 . | a5 . c6 e6 - . c6 . | f6 . e6 . d6 . c6 a5 | f#5 a5 c6 d6 - . . . | b5 d6 g6 . f6 d6 b5 . | g#5 b5 e6 . d6 b5 g#5 . | a5 c6 f6 c6 a5 c6 f6 . | g6 f6 e6 d6 b5 g5 . .' }),
  arena: make({ bpm: 126, ch: 'Dm Dm A# C Dm Dm Gm A7 Dm F A# C Gm A# A7 A7', arpPat: '0.0.2.0.1.0.2.3.', arpVol: 0.45, bassPat: 'r.rr..r.r.rr.of.', drum: ['k...s...k.k.s...', 'k...s...k.k.s.ss'], saw: true,
    lead: 'd5 - . d5 f5 - . a5 | g5 f5 g5 a5 - . d5 . | a#5 - . a5 g5 - f5 . | g5 - e5 - c5 - . . | d5 - . d5 f5 - . a5 | d6 - c6 a5 - . f5 . | g5 a#5 d6 - c6 a#5 g5 . | a5 - c#6 - e6 - . . | f6 - - d6 - - a5 - | c6 - - a5 - - f5 - | d6 - - a#5 - - f5 - | e6 - - c6 - - g5 - | d6 c6 a#5 g5 d5 g5 a#5 . | f6 d6 a#5 f5 a#5 d6 f6 . | e6 . e6 . c#6 . a5 . | e6 g6 e6 c#6 a5 - . .' }),
  gold: make({ bpm: 176, ch: 'C F G C Am F G G', arpPat: '0213021302130213', arpOct: 5, bassPat: 'r.o.r.o.r.o.r.o.', drum: ['k.hhs.hhk.hhs.hh'],
    lead: 'e6 . c6 . g5 . c6 e6 | f6 . c6 . a5 . c6 f6 | g6 . d6 . b5 . d6 g6 | e6 d6 c6 g5 c6 - . . | e6 . c6 . a5 . c6 e6 | f6 e6 d6 c6 a5 c6 f6 . | g6 f6 e6 d6 b5 d6 g6 . | g5 a5 b5 c6 d6 e6 f6 g6' }),
  victory: make({ bpm: 128, ch: 'C G Am F C G F G Am Em F C Dm G C C', arpPat: '0.1.2.1.3.2.1.2.', bassPat: 'r...o.r.f...o.r.', drum: ['k..hs.h.k.khs.h.', 'k..hs.h.k.khs.ss'],
    lead: 'g5 - c6 - e6 - c6 - | d6 - b5 g5 - . . . | c6 - e6 - a6 - e6 - | f6 - e6 c6 - . . . | g5 - c6 - e6 - g6 - | f6 e6 d6 b5 - . . . | a5 c6 f6 - e6 d6 c6 . | d6 - - - . . g5 a5 | c6 - a5 - e6 - c6 - | b5 - g5 - e5 - . . | a5 - c6 f6 - c6 a5 . | g5 - c6 e6 - c6 . . | f6 - d6 - a5 - d6 f6 | g6 - f6 - d6 - b5 - | c6 . g5 . e5 . g5 . | c6 - - - . . . .' }),
};
