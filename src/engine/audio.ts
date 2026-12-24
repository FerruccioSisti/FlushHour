import { VoiceRules, type VoiceId } from './voice';
import { TRACKS, type TrackId } from './music';
import shortUrl from '../../assets/audio/voice_short.mp3?inline';
import fullUrl from '../../assets/audio/voice_full.mp3?inline';

type Wave = OscillatorType | 'noise';
interface Tone { w: Wave; f: number; to?: number; d: number; v?: number; at?: number; seq?: number[]; lp?: number }

const T = (w: Wave, f: number, d: number, o: Partial<Tone> = {}): Tone => ({ w, f, d, ...o });
export const SFX = {
  jump: [T('square', 260, 0.16, { to: 560, v: 0.3 })],
  doublejump: [T('square', 380, 0.18, { to: 820, v: 0.3 }), T('noise', 2400, 0.2, { v: 0.25, to: 700 })],
  stomp: [T('square', 320, 0.12, { to: 90, v: 0.5 }), T('noise', 900, 0.08, { v: 0.35 })],
  hurt: [T('sawtooth', 420, 0.3, { to: 90, v: 0.45 })],
  roll: [T('square', 988, 0.06, { v: 0.22 }), T('square', 1319, 0.14, { at: 0.06, v: 0.22 })],
  block: [T('triangle', 180, 0.1, { to: 90, v: 0.8 })],
  item: [T('square', 440, 0.3, { seq: [523, 659, 784, 1047], v: 0.28 })],
  shot: [T('noise', 3200, 0.13, { to: 900, v: 0.4 }), T('sine', 700, 0.1, { to: 300, v: 0.3 })],
  splash: [T('noise', 1800, 0.3, { to: 400, v: 0.4 })],
  glide: [T('noise', 1300, 0.09, { v: 0.12 })],
  checkpoint: [T('triangle', 500, 0.5, { seq: [587, 740, 880, 1175], v: 0.6 })],
  pipe: [T('square', 300, 0.45, { seq: [330, 262, 208, 165, 131], v: 0.35 })],
  flush: [T('noise', 2600, 1.8, { to: 180, v: 0.7 }), T('triangle', 220, 1.6, { to: 55, v: 0.5 })],
  bosshit: [T('sawtooth', 200, 0.3, { to: 60, v: 0.6 }), T('noise', 1500, 0.2, { v: 0.5 }), T('square', 700, 0.2, { at: 0.08, to: 200, v: 0.3 })],
  bossdown: [T('noise', 2000, 1.2, { to: 100, v: 0.6 }), T('square', 600, 1.1, { seq: [600, 500, 400, 300, 200, 100], v: 0.4 })],
  move: [T('square', 520, 0.04, { v: 0.2 })],
  ok: [T('square', 660, 0.05, { v: 0.25 }), T('square', 990, 0.1, { at: 0.05, v: 0.25 })],
  back: [T('square', 500, 0.05, { v: 0.25 }), T('square', 330, 0.1, { at: 0.05, v: 0.25 })],
  deny: [T('square', 150, 0.15, { v: 0.3 })],
  chime: [T('triangle', 800, 0.35, { seq: [784, 988, 1175, 1568], v: 0.55 })],
  spring: [T('triangle', 160, 0.28, { to: 720, v: 0.8 })],
  creak: [T('sawtooth', 110, 0.68, { to: 430, v: 0.22, lp: 1400 })],
  snap: [T('noise', 2600, 0.07, { v: 0.6 }), T('square', 900, 0.1, { to: 140, v: 0.4 })],
  boing: [T('triangle', 240, 0.5, { seq: [240, 480, 220, 440, 200, 400], v: 0.7 })],
  tick: [T('square', 1200, 0.03, { v: 0.18 })],
  swap: [T('square', 700, 0.09, { seq: [600, 900], v: 0.25 })],
  thunder: [T('noise', 900, 0.8, { to: 80, v: 0.8 })],
  zap: [T('sawtooth', 1300, 0.12, { to: 300, v: 0.25 })],
  laser: [T('square', 90, 0.12, { v: 0.2 })],
  switch: [T('square', 300, 0.2, { seq: [300, 600], v: 0.35 })],
  gate: [T('noise', 400, 0.5, { v: 0.4 }), T('triangle', 80, 0.5, { v: 0.6 })],
  goldwarn: [T('square', 1400, 0.07, { v: 0.2 })],
  land: [T('noise', 500, 0.05, { v: 0.16 })],
  bat: [T('square', 1500, 0.18, { to: 700, v: 0.2 })],
  shade: [T('sawtooth', 130, 0.35, { to: 60, v: 0.25, lp: 700 })],
  // One distinct warning per boss attack
  w_slide: [T('square', 500, 0.45, { seq: [500, 750, 500, 750], v: 0.35 })],
  w_socks: [T('triangle', 900, 0.4, { seq: [900, 700, 500], v: 0.6 })],
  w_cat: [T('sawtooth', 700, 0.5, { seq: [700, 1050, 800], v: 0.28, lp: 2600 })],
  w_dog: [T('sawtooth', 150, 0.55, { seq: [150, 110, 150, 110], v: 0.45, lp: 900 })],
  w_throw: [T('square', 800, 0.4, { seq: [800, 800, 1200], v: 0.28 })],
  w_charge: [T('sawtooth', 90, 0.6, { to: 380, v: 0.45, lp: 1600 })],
  w_mic: [T('sine', 1700, 0.6, { to: 2300, v: 0.35 }), T('square', 1700, 0.6, { to: 2300, v: 0.06 })],
  w_slam: [T('triangle', 700, 0.6, { to: 140, v: 0.8 })],
  w_lightning: [T('square', 1600, 0.5, { seq: [1600, 0, 1600, 0, 1600], v: 0.14 })],
} satisfies Record<string, Tone[]>;
export type SfxId = keyof typeof SFX;

class AudioEngine {
  ctx: AudioContext | null = null;
  private master!: GainNode; private musicG!: GainNode; private duckG!: GainNode; private sfxG!: GainNode; private voiceG!: GainNode;
  private noise!: AudioBuffer;
  private voices: Partial<Record<VoiceId, AudioBuffer>> = {};
  private voiceSrc: AudioBufferSourceNode | null = null;
  readonly rules = new VoiceRules({ short: 1, full: 6 });
  private vol = { master: 0.8, music: 0.6, sfx: 0.8, voice: 1 };
  private track: TrackId | null = null;
  private wanted: TrackId | null = null;
  private step = 0; private nextT = 0; private timer = 0;
  private lastSfx = new Map<string, number>();
  private muted = false;
  status = { voicesLoaded: 0, voicePlays: { short: 0, full: 0 } };

  /** Must run inside a user gesture. */
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    try {
      const ctx = this.ctx = new AudioContext();
      const g = (to: AudioNode) => { const n = ctx.createGain(); n.connect(to); return n; };
      const comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination);
      this.master = g(comp); this.duckG = g(this.master); this.musicG = g(this.duckG); this.sfxG = g(this.master); this.voiceG = g(this.master);
      this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = this.noise.getChannelData(0); let v = 0, r = 7;
      for (let i = 0; i < d.length; i++) { if (i % 3 === 0) { r = (r * 16807) % 2147483647; v = (r / 2147483647) * 2 - 1; } d[i] = v; }
      this.applyVolumes();
      for (const [id, url] of [['short', shortUrl], ['full', fullUrl]] as [VoiceId, string][]) {
        const bin = atob(url.slice(url.indexOf(',') + 1)); const buf = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
        ctx.decodeAudioData(buf.buffer).then(b => { this.voices[id] = b; this.rules.setLength(id, b.duration); this.status.voicesLoaded++; }, e => console.error('voice clip failed to decode', e));
      }
      this.timer = window.setInterval(() => this.pump(), 40);
      if (this.wanted) { const w = this.wanted; this.wanted = null; this.music(w); }
    } catch (e) { console.warn('audio unavailable', e); this.ctx = null; }
  }
  setVolumes(master: number, music: number, sfx: number, voice: number) { this.vol = { master: master / 10, music: music / 10, sfx: sfx / 10, voice: voice / 10 }; this.applyVolumes(); }
  private applyVolumes() {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.muted ? 0 : this.vol.master, t, 0.005); this.musicG.gain.setTargetAtTime(this.vol.music * 0.55, t, 0.02);
    this.sfxG.gain.setTargetAtTime(this.vol.sfx * 0.6, t, 0.02); this.voiceG.gain.setTargetAtTime(this.vol.voice * 1.2, t, 0.02);
  }
  /** Hard cut to silence, for the internet joke. */
  silence() { this.music(null); this.stopVoice(); this.muted = true; if (this.ctx) { this.master.gain.cancelScheduledValues(0); this.master.gain.setValueAtTime(0, this.ctx.currentTime); } }
  unsilence() { this.muted = false; this.applyVolumes(); }
  /** Freezes everything, voice line included, while the game is paused by losing focus. */
  suspend(on: boolean) { if (!this.ctx) return; if (on) void this.ctx.suspend(); else void this.ctx.resume(); }

  sfx(id: SfxId, vol = 1) {
    const ctx = this.ctx; if (!ctx || this.muted) return;
    const t = ctx.currentTime;
    if (t - (this.lastSfx.get(id) ?? -1) < 0.035) return;
    this.lastSfx.set(id, t);
    for (const n of SFX[id] as Tone[]) this.tone(n, t + (n.at ?? 0) + 0.002, this.sfxG, vol);
  }
  private tone(n: Tone, t: number, out: AudioNode, vol = 1) {
    const ctx = this.ctx!; const g = ctx.createGain(); const v = (n.v ?? 0.4) * vol;
    g.gain.setValueAtTime(v, t); g.gain.setValueAtTime(v, t + n.d * 0.55); g.gain.linearRampToValueAtTime(0.0001, t + n.d);
    g.connect(out);
    if (n.w === 'noise') {
      const s = ctx.createBufferSource(); s.buffer = this.noise; s.loop = true;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(n.f, t); if (n.to) f.frequency.exponentialRampToValueAtTime(n.to, t + n.d);
      s.connect(f); f.connect(g); s.start(t); s.stop(t + n.d); return;
    }
    const o = ctx.createOscillator(); o.type = n.w; o.frequency.setValueAtTime(n.f, t);
    if (n.seq) n.seq.forEach((f, i) => o.frequency.setValueAtTime(f, t + (i * n.d) / n.seq!.length));
    else if (n.to) o.frequency.exponentialRampToValueAtTime(n.to, t + n.d);
    if (n.lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = n.lp; o.connect(f); f.connect(g); } else o.connect(g);
    o.start(t); o.stop(t + n.d);
  }

  voice(id: VoiceId) {
    const ctx = this.ctx; if (!ctx || this.muted) return;
    const r = this.rules.request(id, ctx.currentTime);
    if (r === 'chime') { this.sfx('chime'); return; }
    if (r === 'none') return;
    const b = this.voices[id]; if (!b) { this.sfx('chime'); return; }
    if (this.voiceSrc) { this.voiceSrc.onended = null; try { this.voiceSrc.stop(); } catch { /* already done */ } }
    const s = this.voiceSrc = ctx.createBufferSource(); s.buffer = b; s.connect(this.voiceG); s.start();
    this.status.voicePlays[id]++;
    this.duckG.gain.setTargetAtTime(0.22, ctx.currentTime, 0.04);
    s.onended = () => { this.voiceSrc = null; this.duckG.gain.setTargetAtTime(1, ctx.currentTime, 0.15); };
  }
  private stopVoice() {
    if (this.voiceSrc) { this.voiceSrc.onended = null; try { this.voiceSrc.stop(); } catch { /* done */ } this.voiceSrc = null; }
    if (this.ctx) this.duckG.gain.setTargetAtTime(1, this.ctx.currentTime, 0.05);
    this.rules.stop();
  }

  music(id: TrackId | null) {
    if (!this.ctx) { this.wanted = id; return; }
    if (id === this.track) return;
    this.track = id; this.step = 0; this.nextT = this.ctx.currentTime + 0.06;
  }
  get currentTrack() { return this.ctx ? this.track : this.wanted; }
  private pump() {
    const ctx = this.ctx!; if (!this.track || ctx.state !== 'running') return;
    const tr = TRACKS[this.track];
    if (this.nextT < ctx.currentTime - 0.3) this.nextT = ctx.currentTime + 0.05;
    while (this.nextT < ctx.currentTime + 0.14) {
      const sd = 60 / tr.bpm / 4;
      for (const ch of tr.channels) {
        const n = ch.notes[this.step % ch.notes.length];
        if (n) this.note(ch.kind, n.f, n.len * sd, this.nextT, ch.vol);
      }
      this.step++; this.nextT += sd;
    }
  }
  private note(kind: string, f: number, d: number, t: number, vol: number) {
    if (kind === 'drum') {
      if (f === 1) this.tone({ w: 'triangle', f: 150, to: 42, d: 0.12, v: 1.1 }, t, this.musicG, vol);
      else if (f === 2) this.tone({ w: 'noise', f: 3800, to: 900, d: 0.11, v: 0.5 }, t, this.musicG, vol);
      else this.tone({ w: 'noise', f: 9000, d: 0.03, v: 0.22 }, t, this.musicG, vol);
      return;
    }
    const ctx = this.ctx!; const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = kind === 'bass' ? 'triangle' : kind === 'saw' ? 'sawtooth' : 'square'; o.frequency.value = f;
    const v = vol * (kind === 'bass' ? 0.75 : kind === 'saw' ? 0.13 : 0.17), len = Math.max(0.05, d * 0.92);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.006); g.gain.setTargetAtTime(v * 0.55, t + 0.02, 0.09);
    g.gain.setTargetAtTime(0.0001, t + len, 0.018); o.connect(g); g.connect(this.musicG); o.start(t); o.stop(t + len + 0.1);
  }
}
export const audio = new AudioEngine();
