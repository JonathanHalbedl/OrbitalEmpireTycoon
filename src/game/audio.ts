/**
 * Procedural Web Audio engine for Orbital Tycoon.
 * Features:
 * - Separate Music & SFX buses routed through a gentle master DynamicsCompressor
 * - Procedural stereo Space Reverb (ConvolverNode) & warm ambient feedback delay
 * - Endless, non-repetitive relaxing deep-space ambient soundtrack (evolving pad
 *   chords, sub-bass drone, filtered nebula breeze, and sparse glass-bell arpeggios)
 * - Upgraded, silky, stereo-panned tactile sound effects with cooldown throttling
 *   and subtle music ducking on major impacts/events
 * - Zero external audio files — initializes lazily on the first user gesture
 */

interface ChordVoicing {
  root: number;
  notes: number[];
  melody: number[];
}

// Four calm, floating ambient chord progressions in Hz (subtle mood shift per Galaxy)
const GALAXY_PROGRESSIONS: ChordVoicing[][] = [
  // Mood 0: Deep Orbital Calm (Dm9 → Fmaj7 → Cmaj9 → Am9)
  [
    { root: 73.42, notes: [146.83, 220.0, 261.63, 329.63], melody: [523.25, 587.33, 659.25, 783.99, 880.0] },
    { root: 87.31, notes: [174.61, 220.0, 261.63, 329.63], melody: [523.25, 659.25, 783.99, 880.0, 1046.5] },
    { root: 65.41, notes: [130.81, 196.0, 246.94, 293.66], melody: [493.88, 587.33, 659.25, 783.99, 987.77] },
    { root: 55.0, notes: [164.81, 196.0, 246.94, 293.66], melody: [440.0, 523.25, 587.33, 659.25, 783.99] },
  ],
  // Mood 1: Nebula Drift (Am11 → Fmaj9 → G6 → Em9)
  [
    { root: 55.0, notes: [164.81, 220.0, 246.94, 293.66], melody: [493.88, 523.25, 659.25, 783.99, 880.0] },
    { root: 87.31, notes: [174.61, 220.0, 261.63, 392.0], melody: [523.25, 659.25, 783.99, 987.77, 1046.5] },
    { root: 98.0, notes: [196.0, 246.94, 293.66, 329.63], melody: [587.33, 659.25, 783.99, 987.77, 1174.66] },
    { root: 82.41, notes: [164.81, 196.0, 246.94, 293.66], melody: [493.88, 587.33, 659.25, 739.99, 987.77] },
  ],
  // Mood 2: Cryo Horizon (Cmaj9 → Am9 → Fmaj7#11 → G6sus4)
  [
    { root: 65.41, notes: [130.81, 196.0, 246.94, 293.66], melody: [587.33, 659.25, 783.99, 987.77, 1046.5] },
    { root: 55.0, notes: [164.81, 220.0, 261.63, 329.63], melody: [523.25, 659.25, 783.99, 880.0, 987.77] },
    { root: 87.31, notes: [174.61, 220.0, 246.94, 329.63], melody: [523.25, 659.25, 739.99, 880.0, 987.77] },
    { root: 98.0, notes: [196.0, 261.63, 293.66, 329.63], melody: [523.25, 587.33, 659.25, 783.99, 1046.5] },
  ],
  // Mood 3: Void Serenity (Em9 → Cmaj7 → D6sus2 → Bm11)
  [
    { root: 82.41, notes: [164.81, 196.0, 246.94, 369.99], melody: [493.88, 587.33, 659.25, 739.99, 987.77] },
    { root: 65.41, notes: [130.81, 196.0, 246.94, 329.63], melody: [493.88, 587.33, 659.25, 783.99, 987.77] },
    { root: 73.42, notes: [146.83, 220.0, 246.94, 329.63], melody: [493.88, 587.33, 659.25, 739.99, 880.0] },
    { root: 61.74, notes: [185.0, 220.0, 246.94, 329.63], melody: [493.88, 587.33, 659.25, 739.99, 987.77] },
  ],
];

const ORE_PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66];

class OrbitalAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private musicDuck: GainNode | null = null;
  private reverbSend: GainNode | null = null;
  private delaySend: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private pinkBuffer: AudioBuffer | null = null;
  private breezeSrc: AudioBufferSourceNode | null = null;
  private breezeGain: GainNode | null = null;

  private muted = false;
  private musicMuted = false;
  private pageHidden = false;
  private unlocked = false;

  // Ambient soundtrack scheduler state
  private musicRunning = false;
  private chordTimer: number | null = null;
  private melodyTimer: number | null = null;
  private chordIndex = 0;
  private galaxy = 1;
  private isBoss = false;

  // Per-effect cooldown timestamps (ms via performance.now())
  private lastAt: Record<string, number> = {};

  private static readonly MASTER_GAIN = 0.7;
  private static readonly SFX_GAIN = 0.92;
  private static readonly MUSIC_GAIN = 0.42;

  constructor() {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.handleVisibilityChange);
    }
  }

  private handleVisibilityChange = () => {
    this.pageHidden = document.visibilityState === 'hidden';
    this.updateBusGains(this.pageHidden ? 0.25 : 0.9);
    if (this.pageHidden) {
      this.stopMusicTimers();
    } else if (this.unlocked && !this.muted && !this.musicMuted) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.startAmbientMusic();
    }
  };

  setMuted(muted: boolean) {
    this.muted = muted;
    this.updateBusGains(0.08);
    if (muted) {
      this.stopMusicTimers();
    } else if (this.unlocked && !this.musicMuted && !this.pageHidden) {
      const ctx = this.ensureContext(true);
      if (ctx) this.startAmbientMusic();
    }
  }

  setMusicMuted(musicMuted: boolean) {
    this.musicMuted = musicMuted;
    this.updateBusGains(0.35);
    if (musicMuted) {
      this.stopMusicTimers();
    } else if (this.unlocked && !this.muted && !this.pageHidden) {
      const ctx = this.ensureContext(true);
      if (ctx) this.startAmbientMusic();
    }
  }

  setSceneContext(galaxy: number, isBoss: boolean) {
    this.galaxy = Math.max(1, galaxy);
    this.isBoss = isBoss;
  }

  private updateBusGains(tau = 0.25) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const masterTarget = this.muted || this.pageHidden ? 0 : OrbitalAudio.MASTER_GAIN;
    const musicTarget =
      this.muted || this.musicMuted || this.pageHidden ? 0 : OrbitalAudio.MUSIC_GAIN;
    if (this.master) {
      this.master.gain.setTargetAtTime(masterTarget, t, Math.max(0.02, tau * 0.35));
    }
    if (this.musicBus) {
      this.musicBus.gain.setTargetAtTime(musicTarget, t, tau);
    }
    if (this.breezeGain) {
      this.breezeGain.gain.setTargetAtTime(
        this.muted || this.musicMuted || this.pageHidden ? 0 : 0.042,
        t,
        Math.max(0.4, tau),
      );
    }
  }

  /** Softly ducks music briefly so big explosions / level clears cut cleanly */
  private duckMusic(depth = 0.72, holdSec = 0.22, releaseSec = 0.9) {
    if (!this.ctx || !this.musicDuck || this.muted || this.musicMuted) return;
    const t = this.ctx.currentTime;
    this.musicDuck.gain.cancelScheduledValues(t);
    this.musicDuck.gain.setTargetAtTime(depth, t, 0.04);
    this.musicDuck.gain.setTargetAtTime(1.0, t + holdSec, releaseSec);
  }

  /** Call inside a pointer/click/key gesture so mobile Safari & Chrome unlock audio cleanly */
  unlock() {
    this.unlocked = true;
    const ctx = this.ensureContext(true);
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx
        .resume()
        .then(() => {
          this.updateBusGains(0.6);
          if (!this.muted && !this.musicMuted && !this.pageHidden) {
            this.startAmbientMusic();
          }
        })
        .catch(() => {});
    } else if (!this.muted && !this.musicMuted && !this.pageHidden) {
      this.startAmbientMusic();
    }
  }

  private canTrigger(key: string, minIntervalMs: number): boolean {
    const now = performance.now();
    const prev = this.lastAt[key] ?? 0;
    if (now - prev < minIntervalMs) return false;
    this.lastAt[key] = now;
    return true;
  }

  private ensureContext(allowCreate = false): AudioContext | null {
    if (typeof window === 'undefined' || this.pageHidden) return null;
    if (!this.ctx) {
      if (!allowCreate && !this.unlocked) return null;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        const ctx = new AudioCtx();

        // Warm master compressor keeps layered sounds balanced & ear-friendly
        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.setValueAtTime(-14, ctx.currentTime);
        compressor.knee.setValueAtTime(20, ctx.currentTime);
        compressor.ratio.setValueAtTime(3.5, ctx.currentTime);
        compressor.attack.setValueAtTime(0.008, ctx.currentTime);
        compressor.release.setValueAtTime(0.18, ctx.currentTime);

        const master = ctx.createGain();
        master.gain.setValueAtTime(
          this.muted ? 0 : OrbitalAudio.MASTER_GAIN,
          ctx.currentTime,
        );
        master.connect(compressor).connect(ctx.destination);

        // Separate SFX bus
        const sfxBus = ctx.createGain();
        sfxBus.gain.setValueAtTime(OrbitalAudio.SFX_GAIN, ctx.currentTime);
        sfxBus.connect(master);

        // Separate Music bus with soft ducking stage
        const musicBus = ctx.createGain();
        musicBus.gain.setValueAtTime(
          this.muted || this.musicMuted ? 0 : OrbitalAudio.MUSIC_GAIN,
          ctx.currentTime,
        );
        const musicDuck = ctx.createGain();
        musicDuck.gain.setValueAtTime(1.0, ctx.currentTime);
        musicBus.connect(musicDuck).connect(master);

        // Procedural stereo Space Reverb (2.8s silky decaying impulse)
        const reverbSend = ctx.createGain();
        reverbSend.gain.setValueAtTime(1.0, ctx.currentTime);
        const convolver = ctx.createConvolver();
        convolver.buffer = this.createSpaceImpulse(ctx, 2.8, 2.4);
        const reverbLp = ctx.createBiquadFilter();
        reverbLp.type = 'lowpass';
        reverbLp.frequency.setValueAtTime(3600, ctx.currentTime);
        const reverbReturn = ctx.createGain();
        reverbReturn.gain.setValueAtTime(0.55, ctx.currentTime);
        reverbSend.connect(convolver).connect(reverbLp).connect(reverbReturn).connect(master);

        // Warm ambient stereo delay (drifting echoes for glass-bell notes & chimes)
        const delaySend = ctx.createGain();
        delaySend.gain.setValueAtTime(1.0, ctx.currentTime);
        const delayNode = ctx.createDelay(1.2);
        delayNode.delayTime.setValueAtTime(0.46, ctx.currentTime);
        const delayLp = ctx.createBiquadFilter();
        delayLp.type = 'lowpass';
        delayLp.frequency.setValueAtTime(1850, ctx.currentTime);
        const delayFb = ctx.createGain();
        delayFb.gain.setValueAtTime(0.38, ctx.currentTime);
        const delayReturn = ctx.createGain();
        delayReturn.gain.setValueAtTime(0.34, ctx.currentTime);
        delaySend.connect(delayNode);
        delayNode.connect(delayLp);
        delayLp.connect(delayFb);
        delayFb.connect(delayNode);
        delayLp.connect(delayReturn).connect(master);
        delayReturn.connect(reverbSend);

        this.ctx = ctx;
        this.master = master;
        this.sfxBus = sfxBus;
        this.musicBus = musicBus;
        this.musicDuck = musicDuck;
        this.reverbSend = reverbSend;
        this.delaySend = delaySend;
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      if (this.unlocked) {
        this.ctx.resume().catch(() => {});
      }
      return null;
    }
    return this.ctx;
  }

  /** Synthesizes a smooth stereo decaying space-hall impulse response */
  private createSpaceImpulse(ctx: AudioContext, durationSec: number, decay: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const progress = i / length;
        // Soft fade-in over first 2% prevents metallic click on transients
        const attack = Math.min(1, progress * 48);
        const env = attack * Math.pow(1 - progress, decay);
        const white = Math.random() * 2 - 1;
        // One-pole lowpass softens highs for a warm celestial hall
        lp = lp * 0.62 + white * 0.38;
        data[i] = lp * env;
      }
    }
    return impulse;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 0.7);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  /** Seamless 4-second looping pink-noise texture for gentle cosmic nebula breeze */
  private getPinkBuffer(ctx: AudioContext): AudioBuffer {
    if (this.pinkBuffer && this.pinkBuffer.sampleRate === ctx.sampleRate) {
      return this.pinkBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 4.0);
    const buffer = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        const sample = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
        b6 = white * 0.115926;
        data[i] = sample;
      }
      // Crossfade ends gently so loop seam is completely inaudible
      const fadeLen = Math.floor(ctx.sampleRate * 0.15);
      for (let i = 0; i < fadeLen; i++) {
        const w = i / fadeLen;
        data[i] = data[i] * w + data[len - fadeLen + i] * (1 - w);
      }
    }
    this.pinkBuffer = buffer;
    return buffer;
  }

  private ensureNebulaBreeze(ctx: AudioContext) {
    if (this.breezeSrc || !this.musicBus) return;
    try {
      const src = ctx.createBufferSource();
      src.buffer = this.getPinkBuffer(ctx);
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(280, ctx.currentTime);
      filter.Q.setValueAtTime(0.65, ctx.currentTime);

      // Slow breathing filter sweep across deep space
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(0.045, ctx.currentTime);
      lfoGain.gain.setValueAtTime(115, ctx.currentTime);
      lfo.connect(lfoGain).connect(filter.frequency);
      lfo.start();

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.setTargetAtTime(
        this.muted || this.musicMuted ? 0 : 0.042,
        ctx.currentTime,
        1.8,
      );

      src.connect(filter).connect(gain).connect(this.musicBus);
      src.start();

      this.breezeSrc = src;
      this.breezeGain = gain;
    } catch {
      // Non-critical ambient layer
    }
  }

  private stopMusicTimers() {
    this.musicRunning = false;
    if (this.chordTimer !== null) {
      window.clearTimeout(this.chordTimer);
      this.chordTimer = null;
    }
    if (this.melodyTimer !== null) {
      window.clearTimeout(this.melodyTimer);
      this.melodyTimer = null;
    }
  }

  /** Starts the endless relaxing deep-space ambient soundtrack */
  private startAmbientMusic() {
    if (this.musicRunning || this.muted || this.musicMuted || this.pageHidden) return;
    const ctx = this.ctx;
    if (!ctx || !this.musicBus || ctx.state !== 'running') return;

    this.musicRunning = true;
    this.ensureNebulaBreeze(ctx);

    const scheduleChord = () => {
      if (!this.musicRunning || !this.ctx || !this.musicBus || this.muted || this.musicMuted) {
        this.musicRunning = false;
        return;
      }
      const prog = GALAXY_PROGRESSIONS[(this.galaxy - 1) % GALAXY_PROGRESSIONS.length];
      const chord = prog[this.chordIndex % prog.length];
      this.chordIndex += 1;

      const chordDur = 14 + Math.random() * 4;
      this.playPadChord(this.ctx, chord, chordDur);

      this.chordTimer = window.setTimeout(scheduleChord, (chordDur - 3.6) * 1000);
    };

    const scheduleMelody = () => {
      if (!this.musicRunning || !this.ctx || !this.musicBus || this.muted || this.musicMuted) {
        return;
      }
      const prog = GALAXY_PROGRESSIONS[(this.galaxy - 1) % GALAXY_PROGRESSIONS.length];
      const activeChord = prog[(Math.max(0, this.chordIndex - 1)) % prog.length];
      this.playAmbientBell(this.ctx, activeChord);

      // Gentle breathing pauses between floating notes (never busy or repetitive)
      const nextDelay = this.isBoss ? 2200 + Math.random() * 2400 : 3100 + Math.random() * 3400;
      this.melodyTimer = window.setTimeout(scheduleMelody, nextDelay);
    };

    scheduleChord();
    this.melodyTimer = window.setTimeout(scheduleMelody, 2400);
  }

  /** Lush crossfaded ambient pad chord + velvety sub-bass root */
  private playPadChord(ctx: AudioContext, chord: ChordVoicing, duration: number) {
    if (!this.musicBus) return;
    const t = ctx.currentTime;
    const fadeIn = 3.8;
    const fadeOut = 4.6;
    const total = duration + fadeOut;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(this.isBoss ? 520 : 410, t);
    filter.frequency.linearRampToValueAtTime(this.isBoss ? 920 : 720, t + duration * 0.45);
    filter.frequency.linearRampToValueAtTime(340, t + total);
    filter.Q.setValueAtTime(0.9, t);

    const chordGain = ctx.createGain();
    chordGain.gain.setValueAtTime(0.0001, t);
    chordGain.gain.exponentialRampToValueAtTime(0.24, t + fadeIn);
    chordGain.gain.setValueAtTime(0.24, t + duration);
    chordGain.gain.exponentialRampToValueAtTime(0.0001, t + total);

    filter.connect(chordGain);
    chordGain.connect(this.musicBus);
    if (this.reverbSend) {
      const send = ctx.createGain();
      send.gain.setValueAtTime(0.45, t);
      chordGain.connect(send).connect(this.reverbSend);
    }

    // Velvety sub-bass anchor following the chord root
    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(chord.root, t);
    subG.gain.setValueAtTime(0.0001, t);
    subG.gain.exponentialRampToValueAtTime(0.2, t + fadeIn);
    subG.gain.setValueAtTime(0.2, t + duration);
    subG.gain.exponentialRampToValueAtTime(0.0001, t + total);
    sub.connect(subG).connect(this.musicBus);
    sub.start(t);
    sub.stop(t + total + 0.1);

    // Detuned stereo voice pairs for warm analog space pad shimmer
    chord.notes.forEach((freq, idx) => {
      const panner =
        typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
      if (panner) {
        const spread = chord.notes.length > 1 ? (idx / (chord.notes.length - 1)) * 2 - 1 : 0;
        panner.pan.setValueAtTime(spread * 0.55, t);
        panner.connect(filter);
      }
      const target = panner ?? filter;

      [-4.5, 4.5].forEach((cents, vIdx) => {
        const osc = ctx.createOscillator();
        const vg = ctx.createGain();
        osc.type = vIdx === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        osc.detune.setValueAtTime(cents + (Math.random() - 0.5) * 2, t);
        vg.gain.setValueAtTime(vIdx === 0 ? 0.14 : 0.065, t);
        osc.connect(vg).connect(target);
        osc.start(t);
        osc.stop(t + total + 0.1);
      });
    });
  }

  /** Delicate celestial glass-bell note sent through space reverb & warm echo */
  private playAmbientBell(ctx: AudioContext, chord: ChordVoicing) {
    if (!this.musicBus) return;
    const t = ctx.currentTime;
    const playSingle = (offset: number, gainScale: number) => {
      const base = chord.melody[Math.floor(Math.random() * chord.melody.length)];
      const octave = Math.random() < 0.28 ? 0.5 : 1;
      const freq = base * octave;
      const dur = 2.8 + Math.random() * 1.4;

      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const g = ctx.createGain();
      const og = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + offset);
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(freq * 2.002, t + offset);

      og.gain.setValueAtTime(0.16, t + offset);
      g.gain.setValueAtTime(0.0001, t + offset);
      g.gain.linearRampToValueAtTime(0.068 * gainScale, t + offset + 0.045);
      g.gain.exponentialRampToValueAtTime(0.0001, t + offset + dur);

      osc.connect(g);
      overtone.connect(og).connect(g);

      const dest =
        typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
      if (dest) {
        dest.pan.setValueAtTime((Math.random() * 2 - 1) * 0.72, t + offset);
        g.connect(dest);
        dest.connect(this.musicBus!);
        if (this.reverbSend) {
          const rs = ctx.createGain();
          rs.gain.setValueAtTime(0.62, t + offset);
          dest.connect(rs).connect(this.reverbSend);
        }
        if (this.delaySend) {
          const ds = ctx.createGain();
          ds.gain.setValueAtTime(0.38, t + offset);
          dest.connect(ds).connect(this.delaySend);
        }
      } else {
        g.connect(this.musicBus!);
      }

      osc.start(t + offset);
      overtone.start(t + offset);
      osc.stop(t + offset + dur + 0.05);
      overtone.stop(t + offset + dur + 0.05);
    };

    playSingle(0, 1.0);
    // Occasional gentle echoing grace note
    if (Math.random() < 0.36) {
      playSingle(0.65 + Math.random() * 0.55, 0.58);
    }
  }

  private createOutputNode(
    ctx: AudioContext,
    panSpread = 0,
    reverbMix = 0,
  ): AudioNode {
    const bus = this.sfxBus ?? this.master ?? ctx.destination;
    if (panSpread > 0 && typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime((Math.random() * 2 - 1) * panSpread, ctx.currentTime);
      panner.connect(bus);
      if (reverbMix > 0 && this.reverbSend) {
        const send = ctx.createGain();
        send.gain.setValueAtTime(reverbMix, ctx.currentTime);
        panner.connect(send).connect(this.reverbSend);
      }
      return panner;
    }
    if (reverbMix > 0 && this.reverbSend) {
      const tap = ctx.createGain();
      tap.gain.setValueAtTime(1.0, ctx.currentTime);
      tap.connect(bus);
      const send = ctx.createGain();
      send.gain.setValueAtTime(reverbMix, ctx.currentTime);
      tap.connect(send).connect(this.reverbSend);
      return tap;
    }
    return bus;
  }

  private playNoiseBurst(
    ctx: AudioContext,
    out: AudioNode,
    t: number,
    duration: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    q: number,
    peakGain: number,
  ) {
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freqStart, t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t + duration);
    filter.Q.setValueAtTime(q, t);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(Math.max(0.0001, peakGain), t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    src.connect(filter).connect(gain).connect(out);
    src.start(t, Math.random() * 0.25, duration + 0.02);
    src.stop(t + duration + 0.03);
  }

  // === TACTILE SOUND EFFECTS ===

  /** Ultra-soft UI click for audio / menu toggles */
  playUiTick() {
    if (this.muted) return;
    this.unlocked = true;
    const ctx = this.ensureContext(true);
    if (!ctx) return;
    const t = ctx.currentTime;
    const out = this.createOutputNode(ctx, 0, 0.1);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, t);
    osc.frequency.exponentialRampToValueAtTime(920, t + 0.035);
    g.gain.setValueAtTime(0.035, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
    osc.connect(g).connect(out);
    osc.start(t);
    osc.stop(t + 0.05);
  }

  /** Manual tap / focus-boost drill laser */
  playTap(isCrit = false) {
    this.unlocked = true;
    if (this.muted || !this.canTrigger('tap', 48)) return;
    const ctx = this.ensureContext(true);
    if (!ctx) return;
    const t = ctx.currentTime;
    const out = this.createOutputNode(ctx, 0.22, isCrit ? 0.24 : 0.1);
    const jitter = 0.94 + Math.random() * 0.12;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isCrit ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime((isCrit ? 640 : 410) * jitter, t);
    osc.frequency.exponentialRampToValueAtTime((isCrit ? 180 : 120) * jitter, t + 0.085);
    gain.gain.setValueAtTime(isCrit ? 0.095 : 0.058, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    osc.connect(gain).connect(out);
    osc.start(t);
    osc.stop(t + 0.095);

    if (isCrit) {
      const ring = ctx.createOscillator();
      const rg = ctx.createGain();
      ring.type = 'sine';
      ring.frequency.setValueAtTime(1080 * jitter, t);
      ring.frequency.exponentialRampToValueAtTime(760 * jitter, t + 0.12);
      rg.gain.setValueAtTime(0.032, t);
      rg.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
      ring.connect(rg).connect(out);
      ring.start(t);
      ring.stop(t + 0.14);
    }

    // Subtle rock-spark sizzle on impact
    this.playNoiseBurst(
      ctx,
      out,
      t,
      isCrit ? 0.08 : 0.042,
      'bandpass',
      isCrit ? 3000 : 2100,
      900,
      1.6,
      isCrit ? 0.048 : 0.022,
    );
  }

  /** Automated Bohrlanze impact pulse */
  playDrillHit() {
    if (this.muted || !this.canTrigger('drill', 270)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const out = this.createOutputNode(ctx, 0.2, 0.08);
    const jitter = 0.92 + Math.random() * 0.16;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(205 * jitter, t);
    osc.frequency.exponentialRampToValueAtTime(80 * jitter, t + 0.075);
    gain.gain.setValueAtTime(0.026, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    osc.connect(gain).connect(out);
    osc.start(t);
    osc.stop(t + 0.085);

    this.playNoiseBurst(ctx, out, t, 0.045, 'bandpass', 2200 * jitter, 980, 2.0, 0.013);
  }

  /** Twin-beam Bergbaulaser hit with silky sci-fi sweep, shimmer, and soft hall tail */
  playLaserHit() {
    if (this.muted || !this.canTrigger('laser', 210)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const out = this.createOutputNode(ctx, 0.36, 0.18);
    const base = 880 + Math.random() * 140;

    const osc1 = ctx.createOscillator();
    const g1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(base, t);
    osc1.frequency.exponentialRampToValueAtTime(base * 0.36, t + 0.12);
    g1.gain.setValueAtTime(0.032, t);
    g1.gain.exponentialRampToValueAtTime(0.0001, t + 0.125);
    osc1.connect(g1).connect(out);
    osc1.start(t);
    osc1.stop(t + 0.13);

    const osc2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(base * 1.498, t);
    osc2.frequency.exponentialRampToValueAtTime(base * 0.56, t + 0.085);
    g2.gain.setValueAtTime(0.013, t);
    g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    osc2.connect(g2).connect(out);
    osc2.start(t);
    osc2.stop(t + 0.095);

    this.playNoiseBurst(ctx, out, t + 0.01, 0.075, 'bandpass', 3200, 1600, 1.5, 0.012);
  }

  /** Orbit-Sägen smooth filtered metallic hum */
  playSawGrind() {
    if (this.muted || !this.canTrigger('saw', 280)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const out = this.createOutputNode(ctx, 0.45, 0.08);
    const jitter = 0.9 + Math.random() * 0.2;

    this.playNoiseBurst(ctx, out, t, 0.09, 'bandpass', 2400 * jitter, 1320 * jitter, 3.2, 0.019);

    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140 * jitter, t);
    osc.frequency.linearRampToValueAtTime(112 * jitter, t + 0.085);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(680, t);
    gain.gain.setValueAtTime(0.014, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    osc.connect(lp).connect(gain).connect(out);
    osc.start(t);
    osc.stop(t + 0.095);
  }

  /** Kettenblitz crisp electric arc with ethereal tail */
  playChainLightning() {
    if (this.muted || !this.canTrigger('chain', 250)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const out = this.createOutputNode(ctx, 0.48, 0.22);

    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1420 + Math.random() * 340, t);
    osc.frequency.setValueAtTime(640 + Math.random() * 180, t + 0.028);
    osc.frequency.setValueAtTime(1780 + Math.random() * 280, t + 0.055);
    osc.frequency.exponentialRampToValueAtTime(260, t + 0.13);
    lp.type = 'bandpass';
    lp.frequency.setValueAtTime(2400, t);
    lp.Q.setValueAtTime(1.1, t);
    gain.gain.setValueAtTime(0.032, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.135);
    osc.connect(lp).connect(gain).connect(out);
    osc.start(t);
    osc.stop(t + 0.14);

    this.playNoiseBurst(ctx, out, t, 0.095, 'highpass', 4200, 2400, 2.0, 0.022);
  }

  /** Satelliten-Geschütz deep cinematic orbital lance */
  playSatelliteLance() {
    if (this.muted || !this.canTrigger('satellite', 380)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const out = this.createOutputNode(ctx, 0.35, 0.32);

    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(190, t);
    sub.frequency.exponentialRampToValueAtTime(62, t + 0.28);
    subG.gain.setValueAtTime(0.072, t);
    subG.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    sub.connect(subG).connect(out);
    sub.start(t);
    sub.stop(t + 0.31);

    const ping = ctx.createOscillator();
    const pingG = ctx.createGain();
    ping.type = 'triangle';
    ping.frequency.setValueAtTime(1120, t);
    ping.frequency.exponentialRampToValueAtTime(440, t + 0.22);
    pingG.gain.setValueAtTime(0.028, t);
    pingG.gain.exponentialRampToValueAtTime(0.0001, t + 0.23);
    ping.connect(pingG).connect(out);
    ping.start(t);
    ping.stop(t + 0.24);

    this.playNoiseBurst(ctx, out, t, 0.16, 'bandpass', 2000, 620, 1.4, 0.024);
  }

  /** Soft pressurized mortar tube launch */
  playMortarLaunch() {
    if (this.muted || !this.canTrigger('mortarLaunch', 290)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const out = this.createOutputNode(ctx, 0.25, 0.12);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(210, t);
    osc.frequency.exponentialRampToValueAtTime(68, t + 0.12);
    gain.gain.setValueAtTime(0.045, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
    osc.connect(gain).connect(out);
    osc.start(t);
    osc.stop(t + 0.14);

    this.playNoiseBurst(ctx, out, t, 0.085, 'lowpass', 880, 240, 1.2, 0.022);
  }

  /** Nimble stereo-panned micro-laser fired by an autonomous mining drone */
  playDroneLaser() {
    if (this.muted || !this.canTrigger('droneLaser', 175)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const out = this.createOutputNode(ctx, 0.65, 0.16);
    const freq = 1280 + Math.random() * 480;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.45, t + 0.055);
    gain.gain.setValueAtTime(0.017, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.062);
    osc.connect(gain).connect(out);
    osc.start(t);
    osc.stop(t + 0.068);
  }

  /** Soft harmonic docking chirp when a drone returns to unload ore */
  playDroneReturn() {
    if (this.muted || !this.canTrigger('droneReturn', 680)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const out = this.createOutputNode(ctx, 0.55, 0.25);
    const base = 720 + Math.random() * 120;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.setValueAtTime(base * 1.25, t + 0.05);
    gain.gain.setValueAtTime(0.012, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    osc.connect(gain).connect(out);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  /** Space wind-chime sparkle when a carved shard gets collected */
  playOreCollect(isDrone = false) {
    if (this.muted || !this.canTrigger(isDrone ? 'oreDrone' : 'oreShip', isDrone ? 260 : 220)) {
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const out = this.createOutputNode(ctx, isDrone ? 0.62 : 0.28, 0.28);
    const note = ORE_PENTATONIC[Math.floor(Math.random() * ORE_PENTATONIC.length)];
    const freq = isDrone ? note * 1.5 : note;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.12, t + 0.07);
    gain.gain.setValueAtTime(isDrone ? 0.01 : 0.014, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    osc.connect(gain).connect(out);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  /** Crisp rock pop or crystalline harmonic chime on crit breaks */
  playBlockBreak(isCrystal = false) {
    if (this.muted || !this.canTrigger('break', 65)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const out = this.createOutputNode(ctx, 0.35, isCrystal ? 0.35 : 0.12);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    if (isCrystal) {
      const note = ORE_PENTATONIC[Math.floor(Math.random() * ORE_PENTATONIC.length)];
      osc.type = 'sine';
      osc.frequency.setValueAtTime(note * 1.5, t);
      osc.frequency.exponentialRampToValueAtTime(note * 2.0, t + 0.16);
      gain.gain.setValueAtTime(0.042, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      osc.connect(gain).connect(out);
      osc.start(t);
      osc.stop(t + 0.19);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(190 + Math.random() * 40, t);
      osc.frequency.exponentialRampToValueAtTime(64, t + 0.085);
      gain.gain.setValueAtTime(0.036, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      osc.connect(gain).connect(out);
      osc.start(t);
      osc.stop(t + 0.095);
    }
  }

  /** Warm layered plasma mortar / asteroid impact boom with hall tail & subtle music duck */
  playExplosion() {
    if (this.muted || !this.canTrigger('explosion', 180)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const out = this.createOutputNode(ctx, 0.3, 0.34);
    this.duckMusic(0.76, 0.18, 0.85);

    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(132, t);
    osc.frequency.exponentialRampToValueAtTime(30, t + 0.34);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420, t);
    gain.gain.setValueAtTime(0.115, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
    osc.connect(lp).connect(gain).connect(out);
    osc.start(t);
    osc.stop(t + 0.37);

    this.playNoiseBurst(ctx, out, t, 0.36, 'lowpass', 1250, 145, 0.85, 0.085);
  }

  /** Warm ascending chime when buying an upgrade or skill */
  playUpgrade() {
    this.unlocked = true;
    if (this.muted) return;
    const ctx = this.ensureContext(true);
    if (!ctx) return;
    const t = ctx.currentTime;
    const out = this.createOutputNode(ctx, 0, 0.25);
    [440, 554.37, 659.25].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i === 2 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, t + i * 0.042);
      gain.gain.setValueAtTime(i === 2 ? 0.032 : 0.045, t + i * 0.042);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.042 + (i === 2 ? 0.22 : 0.1));
      osc.connect(gain).connect(out);
      osc.start(t + i * 0.042);
      osc.stop(t + i * 0.042 + 0.24);
    });
  }

  /** Lush major9 chord arpeggio when clearing an asteroid */
  playLevelClear() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const out = this.createOutputNode(ctx, 0, 0.45);
    this.duckMusic(0.7, 0.32, 1.1);

    [392.0, 493.88, 587.33, 739.99, 880.0].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i < 2 ? 'triangle' : 'sine';
      const start = t + i * 0.065;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.052 - i * 0.005, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.52);
      osc.connect(gain).connect(out);
      osc.start(start);
      osc.stop(start + 0.55);
    });
  }

  /** Cinematic space chord swell when executing a Prestige jump */
  playPrestige() {
    this.unlocked = true;
    if (this.muted) return;
    const ctx = this.ensureContext(true);
    if (!ctx) return;
    const t = ctx.currentTime;
    const out = this.createOutputNode(ctx, 0, 0.65);
    this.duckMusic(0.55, 0.65, 1.6);

    // Warm warp air swell
    this.playNoiseBurst(ctx, out, t, 0.75, 'bandpass', 240, 2200, 1.1, 0.05);

    [196.0, 293.66, 392.0, 493.88, 587.33, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const start = t + i * 0.085;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.068 - i * 0.006, start + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.15);
      osc.connect(gain).connect(out);
      osc.start(start);
      osc.stop(start + 1.2);
    });
  }
}

export const orbitalAudio = new OrbitalAudio();
