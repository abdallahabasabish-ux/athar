import type { DhikrId } from '../data/dhikr';
import { ambientTrackById, voiceSetById, type AudioSource } from './manifest';

type Listener = () => void;

export interface AudioSnapshot {
  unlocked: boolean;
  missing: DhikrId[];
  ambientAvailable: boolean;
  ambientPlaying: boolean;
}

const FADE_IN = 2.4;
const FADE_OUT = 1.2;
const DUCK_LEVEL = 0.34;
const DUCK_IN = 0.09;
const DUCK_OUT = 0.55;

/**
 * Single Web Audio graph for the whole app.
 *
 * voice  -> voiceBus -> master -> compressor -> out
 * ambience -> ambientGain -> duck -> master
 *
 * A new tap always stops the previous phrase and restarts it at the current
 * rate, so phrases never queue or overlap.
 */
class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private voiceBus: GainNode | null = null;
  private ambientBus: GainNode | null = null;
  private duck: GainNode | null = null;

  private voiceSource: AudioBufferSourceNode | null = null;
  private voiceGain: GainNode | null = null;
  private ambientSource: AudioBufferSourceNode | null = null;
  private ambientGain: GainNode | null = null;

  private buffers = new Map<string, AudioBuffer | null>();
  private canPlay = new Map<string, boolean>();
  private pending = new Map<string, Promise<AudioBuffer | null>>();

  private voiceVolume = 0.9;
  private ambientVolume = 0.3;
  private muted = false;
  private ambientEnabled = false;
  private ambientSources: AudioSource[] = [];
  private ambientWanted = false;

  private listeners = new Set<Listener>();
  private snapshot: AudioSnapshot = {
    unlocked: false,
    missing: [],
    ambientAvailable: true,
    ambientPlaying: false,
  };

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): AudioSnapshot => this.snapshot;

  private emit(patch: Partial<AudioSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...patch };
    for (const listener of this.listeners) listener();
  }

  /** Creates the AudioContext. Must run inside a user gesture the first time. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) {
      this.emit({ unlocked: false, ambientAvailable: false });
      return;
    }
    try {
      const ctx = new Ctor({ latencyHint: 'interactive' });
      const master = ctx.createGain();
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 22;
      compressor.ratio.value = 3;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.22;
      const voiceBus = ctx.createGain();
      const ambientBus = ctx.createGain();
      const duck = ctx.createGain();

      master.gain.value = this.muted ? 0 : 1;
      voiceBus.gain.value = this.voiceVolume;
      ambientBus.gain.value = this.ambientVolume;
      duck.gain.value = 1;

      voiceBus.connect(master);
      ambientBus.connect(duck);
      duck.connect(master);
      master.connect(compressor);
      compressor.connect(ctx.destination);

      this.ctx = ctx;
      this.master = master;
      this.voiceBus = voiceBus;
      this.ambientBus = ambientBus;
      this.duck = duck;
      this.emit({ unlocked: true });
      void ctx.resume();
    } catch {
      this.emit({ unlocked: false, ambientAvailable: false });
    }
  }

  setVoiceVolume(value: number): void {
    this.voiceVolume = Math.max(0, Math.min(1, value));
    if (this.voiceBus && this.ctx) {
      this.voiceBus.gain.setTargetAtTime(this.voiceVolume, this.ctx.currentTime, 0.05);
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 1, this.ctx.currentTime, 0.04);
    }
  }

  setAmbientVolume(value: number): void {
    this.ambientVolume = Math.max(0, Math.min(1, value));
    if (this.ambientBus && this.ctx) {
      this.ambientBus.gain.setTargetAtTime(this.ambientVolume, this.ctx.currentTime, 0.08);
    }
  }

  /**
   * Orders a track's files by what this browser says it can play, keeping the
   * manifest's preference (AAC first) inside each group. Safari reports no
   * support for Ogg/Opus, so this also keeps it off the fallback entirely.
   */
  private orderSources(sources: AudioSource[]): AudioSource[] {
    if (this.canPlay.size === 0 && typeof document !== 'undefined') {
      const probe = document.createElement('audio');
      this.canPlay.set('aac', probe.canPlayType('audio/mp4; codecs="mp4a.40.2"') !== '');
      this.canPlay.set('opus', probe.canPlayType('audio/ogg; codecs="opus"') !== '');
    }
    const supported = sources.filter((source) => this.canPlay.get(source.format) !== false);
    const unsupported = sources.filter((source) => this.canPlay.get(source.format) === false);
    return [...supported, ...unsupported];
  }

  /**
   * Resolves the first source that the browser can actually fetch and decode.
   * Sources arrive in preference order (AAC first, Ogg as fallback), so a
   * missing or unsupported file degrades to the next one instead of silence.
   */
  private async buffer(sources: AudioSource[]): Promise<AudioBuffer | null> {
    if (sources.length === 0) return null;
    const ordered = this.orderSources(sources);
    const key = ordered.map((source) => source.src).join('|');
    if (this.buffers.has(key)) return this.buffers.get(key) ?? null;
    const existing = this.pending.get(key);
    if (existing) return existing;

    const task = (async () => {
      const ctx = this.ctx;
      if (!ctx) return null;
      for (const source of ordered) {
        try {
          const res = await fetch(source.src);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const data = await res.arrayBuffer();
          const decoded = await ctx.decodeAudioData(data);
          this.buffers.set(key, decoded);
          return decoded;
        } catch {
          /* try the next format */
        }
      }
      this.buffers.set(key, null);
      return null;
    })();
    this.pending.set(key, task);
    try {
      return await task;
    } finally {
      this.pending.delete(key);
    }
  }

  /** Plays one dhikr phrase, replacing whatever is playing. */
  async playDhikr(dhikrId: DhikrId, rate: number, voiceSetId: string): Promise<boolean> {
    const set = voiceSetById(voiceSetId);
    const track = set.tracks[dhikrId];
    if (!track) {
      this.markMissing(dhikrId);
      return false;
    }
    this.unlock();
    if (!this.ctx) return false;
    const decoded = await this.buffer(track.sources);
    if (!decoded || !this.voiceBus || !this.ctx) {
      this.markMissing(dhikrId);
      return false;
    }
    this.stopVoice(0.02);
    const now = this.ctx.currentTime + 0.01;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(1, now + 0.012);
    const source = this.ctx.createBufferSource();
    source.buffer = decoded;
    source.playbackRate.value = Math.max(0.75, Math.min(1.6, rate));
    source.connect(gain);
    gain.connect(this.voiceBus);
    source.onended = () => {
      if (this.voiceSource === source) {
        this.voiceSource = null;
        this.voiceGain = null;
        this.releaseDuck();
      }
    };
    source.start(now);
    this.voiceSource = source;
    this.voiceGain = gain;
    this.duckUnderVoice();
    this.clearMissing(dhikrId);
    return true;
  }

  /** Warms the buffers on the first gesture so the first tap is not late. */
  preload(voiceSetId: string, ambientTrackId: string): void {
    this.unlock();
    if (!this.ctx) return;
    const set = voiceSetById(voiceSetId);
    for (const track of Object.values(set.tracks)) {
      if (track) void this.buffer(track.sources);
    }
    const ambient = ambientTrackById(ambientTrackId);
    if (ambient.sources.length > 0) void this.buffer(ambient.sources);
  }

  stopVoice(fade = 0.05): void {
    const ctx = this.ctx;
    const source = this.voiceSource;
    const gain = this.voiceGain;
    this.voiceSource = null;
    this.voiceGain = null;
    if (!ctx || !source) return;
    const now = ctx.currentTime;
    try {
      if (gain) {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(Math.max(gain.gain.value, 0.0001), now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + fade);
      }
      source.stop(now + fade + 0.01);
    } catch {
      /* already stopped */
    }
    this.releaseDuck();
  }

  private duckUnderVoice(): void {
    if (!this.duck || !this.ctx) return;
    this.duck.gain.setTargetAtTime(DUCK_LEVEL, this.ctx.currentTime, DUCK_IN);
  }

  private releaseDuck(): void {
    if (!this.duck || !this.ctx) return;
    this.duck.gain.setTargetAtTime(1, this.ctx.currentTime, DUCK_OUT);
  }

  setAmbient(enabled: boolean, trackId: string): void {
    this.ambientEnabled = enabled;
    const track = ambientTrackById(trackId);
    this.ambientSources = track.sources;
    if (track.sources.length === 0) {
      this.emit({ ambientAvailable: false, ambientPlaying: false });
      this.stopAmbient();
      return;
    }
    this.ambientWanted = enabled;
    if (enabled) void this.startAmbient();
    else this.stopAmbient();
  }

  private async startAmbient(): Promise<void> {
    if (this.ambientSources.length === 0 || !this.ambientEnabled) return;
    this.unlock();
    if (!this.ctx) return;
    if (this.ambientSource) return;
    const decoded = await this.buffer(this.ambientSources);
    if (!decoded || !this.ctx || !this.ambientBus || !this.ambientWanted) {
      this.emit({ ambientAvailable: false, ambientPlaying: false });
      return;
    }
    const now = this.ctx.currentTime;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(1, now + FADE_IN);
    const source = this.ctx.createBufferSource();
    source.buffer = decoded;
    source.loop = true;
    source.connect(gain);
    gain.connect(this.ambientBus);
    source.start(now);
    this.ambientSource = source;
    this.ambientGain = gain;
    this.emit({ ambientAvailable: true, ambientPlaying: true });
  }

  stopAmbient(fade = FADE_OUT): void {
    const ctx = this.ctx;
    const source = this.ambientSource;
    const gain = this.ambientGain;
    this.ambientSource = null;
    this.ambientGain = null;
    this.emit({ ambientPlaying: false });
    if (!ctx || !source) return;
    const now = ctx.currentTime;
    try {
      if (gain) {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(Math.max(gain.gain.value, 0.0001), now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + fade);
      }
      source.stop(now + fade + 0.02);
    } catch {
      /* already stopped */
    }
  }

  /** Tab hidden: keep the room quiet. */
  handleVisibility(hidden: boolean): void {
    if (hidden) {
      if (this.ambientSource) {
        this.stopAmbient(0.6);
        this.ambientWanted = this.ambientEnabled;
      }
      this.stopVoice(0.08);
    } else if (this.ambientEnabled && this.ambientWanted && !this.ambientSource) {
      void this.startAmbient();
    }
  }

  private markMissing(id: DhikrId): void {
    if (this.snapshot.missing.includes(id)) return;
    this.emit({ missing: [...this.snapshot.missing, id] });
  }

  private clearMissing(id: DhikrId): void {
    if (!this.snapshot.missing.includes(id)) return;
    this.emit({ missing: this.snapshot.missing.filter((m) => m !== id) });
  }
}

export const audioEngine = new AudioEngine();
