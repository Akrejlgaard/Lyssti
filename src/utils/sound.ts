import { SparkKind } from '../types/game';

interface ChordVoice {
  major: [number, number, number];
  minor: [number, number, number];
  wave: OscillatorType;
}

// Five harmonious chords — each geometric shape/color has its own major chord
// on lanterns and its own lush minor chord on Resonance stones.
const CHORD_VOICES: Record<SparkKind, ChordVoice> = {
  rav: {
    // C major (C4-E4-G4) / C minor (C4-Eb4-G4)
    major: [261.63, 329.63, 392.0],
    minor: [261.63, 311.13, 392.0],
    wave: 'sine',
  },
  hav: {
    // F major (F4-A4-C5) / F minor (F4-Ab4-C5)
    major: [349.23, 440.0, 523.25],
    minor: [349.23, 415.3, 523.25],
    wave: 'triangle',
  },
  lov: {
    // G major (G4-B4-D5) / G minor (G4-Bb4-D5)
    major: [392.0, 493.88, 587.33],
    minor: [392.0, 466.16, 587.33],
    wave: 'sine',
  },
  koral: {
    // D major (D4-F#4-A4) / D minor (D4-F4-A4)
    major: [293.66, 369.99, 440.0],
    minor: [293.66, 349.23, 440.0],
    wave: 'triangle',
  },
  violet: {
    // A major (A4-C#5-E5) / A minor (A4-C5-E5)
    major: [440.0, 554.37, 659.25],
    minor: [440.0, 523.25, 659.25],
    wave: 'sine',
  },
};

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  public muted = false;

  private ensureContext(): { ctx: AudioContext; out: AudioNode } | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      // Gentle master compressor prevents clipping when multiple chords bloom simultaneously
      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-16, this.ctx.currentTime);
      compressor.knee.setValueAtTime(18, this.ctx.currentTime);
      compressor.ratio.setValueAtTime(4, this.ctx.currentTime);
      compressor.attack.setValueAtTime(0.005, this.ctx.currentTime);
      compressor.release.setValueAtTime(0.18, this.ctx.currentTime);

      const master = this.ctx.createGain();
      master.gain.setValueAtTime(0.85, this.ctx.currentTime);
      master.connect(compressor);
      compressor.connect(this.ctx.destination);
      this.masterGain = master;
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    if (!this.masterGain) return null;
    return { ctx: this.ctx, out: this.masterGain };
  }

  public unlock() {
    this.ensureContext();
  }

  /**
   * Plays a warm major chord matching the spark's color/shape.
   * Position subtly shifts inversion/shimmer so multiple lanterns of the same color still feel alive.
   */
  public playLanternChord(kind: SparkKind, x: number, y: number) {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;

    const voice = CHORD_VOICES[kind];
    const now = ctx.currentTime;
    const octaveShift = y <= 1 ? 1.0 : y >= 5 ? 0.5 : 1.0;
    const inversion = (x + y) % 3;

    const notes = voice.major.map((freq, idx) => {
      let f = freq * octaveShift;
      if (idx < inversion) f *= 2;
      // Keep pitches inside a warm musical register
      while (f > 920) f *= 0.5;
      while (f < 210) f *= 2;
      return f;
    });

    notes.forEach((freq, i) => {
      const start = now + i * 0.018;
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const gain = ctx.createGain();
      const overtoneGain = ctx.createGain();

      osc.type = voice.wave;
      osc.frequency.setValueAtTime(freq, start);

      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(freq * 2, start);

      overtoneGain.gain.setValueAtTime(0.035, start);
      overtoneGain.gain.exponentialRampToValueAtTime(0.0008, start + 0.32);

      gain.gain.setValueAtTime(0.0008, start);
      gain.gain.linearRampToValueAtTime(0.072, start + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.78);

      osc.connect(gain);
      overtone.connect(overtoneGain);
      overtoneGain.connect(gain);
      gain.connect(out);

      osc.start(start);
      overtone.start(start);
      osc.stop(start + 0.82);
      overtone.stop(start + 0.82);
    });
  }

  /**
   * Plays a lush, deeper minor chord (mol-akkord) when two sparks harmonize in a Resonance stone.
   */
  public playResonanceMinorChord(kind: SparkKind) {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;

    const voice = CHORD_VOICES[kind];
    const now = ctx.currentTime;
    const rootBass = voice.minor[0] * 0.5;
    const notes = [rootBass, ...voice.minor];

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.022;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, start);

      const peak = idx === 0 ? 0.065 : 0.055;
      gain.gain.setValueAtTime(0.0008, start);
      gain.gain.linearRampToValueAtTime(peak, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 1.05);

      osc.connect(gain);
      gain.connect(out);

      osc.start(start);
      osc.stop(start + 1.1);
    });
  }

  /** Soft chord preview when picking a color/shape in the palette */
  public playColorPreview(kind: SparkKind) {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;

    const voice = CHORD_VOICES[kind];
    const now = ctx.currentTime;

    voice.major.forEach((freq, idx) => {
      const start = now + idx * 0.015;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = voice.wave;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0008, start);
      gain.gain.linearRampToValueAtTime(0.045, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.36);
      osc.connect(gain);
      gain.connect(out);
      osc.start(start);
      osc.stop(start + 0.38);
    });
  }

  /** Gentle muted wooden knock when a spark hits a lantern expecting a different color/shape */
  public playMismatch() {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(92, now + 0.09);

    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  /** Warm ascending chime when a guided level is completed */
  public playLevelComplete() {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;

    const now = ctx.currentTime;
    const cadence = [392.0, 493.88, 587.33, 783.99];
    cadence.forEach((freq, idx) => {
      const start = now + idx * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.085, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.72);
      osc.connect(gain);
      gain.connect(out);
      osc.start(start);
      osc.stop(start + 0.75);
    });
  }

  public playToggle() {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(145, now + 0.045);
    gain.gain.setValueAtTime(0.032, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playPlace(rotate = false) {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(rotate ? 390 : 310, now);
    osc.frequency.exponentialRampToValueAtTime(rotate ? 460 : 250, now + 0.06);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.07);
  }
}

export const soundEngine = new SoundEngine();
