import { RULES } from '../config/tuning';
export type VoiceId = 'short' | 'full';
/** Decides what the voice line does. Pure logic so the priority rules can be tested. */
export class VoiceRules {
  private playing: VoiceId | null = null;
  private endsAt = -1;
  private lastShort = -999;
  private lastFull = -999;
  constructor(private lengths: Record<VoiceId, number>) {}
  setLength(id: VoiceId, s: number) { this.lengths[id] = s; }
  current(now: number): VoiceId | null { return this.playing && now < this.endsAt ? this.playing : null; }
  /** 'play' = start it (stop anything current), 'chime' = play a normal chime instead, 'none' = do nothing. */
  request(id: VoiceId, now: number): 'play' | 'chime' | 'none' {
    const cur = this.current(now);
    if (id === 'full') {
      // A boss win followed by the level clear counts as one celebration.
      if (cur === 'full' || now - this.lastFull < this.lengths.full + 6) return 'none';
      this.lastFull = now;
    } else {
      if (cur || now - this.lastShort < RULES.voiceCooldown) return 'chime';
      this.lastShort = now;
    }
    this.playing = id; this.endsAt = now + this.lengths[id];
    return 'play';
  }
  stop() { this.playing = null; this.endsAt = -1; }
}
