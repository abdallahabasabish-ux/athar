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
/** how far the background sound sits under a recitation so the words stay clear */
const RECITATION_LEVEL = 0.14;

/**
 * Single Web Audio graph for the whole app.
 *
 * voice  -> voiceBus -> master -> compressor -> out
 * ambience -> ambientFade -> ambientBus -> duck -> master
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
  /**
   * The background sound plays through an <audio> element rather than a decoded
   * buffer, because iOS only honours the hardware silent switch for media
   * elements: with the phone on silent the bed stays quiet instead of playing.
   */
  private ambientEl: HTMLAudioElement | null = null;
  private ambientNode: MediaElementAudioSourceNode | null = null;
  private ambientFade: GainNode | null = null;
  private ambientId = '';
  private recitationHeld = false;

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
      const ambientFade = ctx.createGain();

      master.gain.value = this.muted ? 0 : 1;
      voiceBus.gain.value = this.voiceVolume;
      ambientBus.gain.value = this.ambientVolume;
      duck.gain.value = 1;

      voiceBus.connect(master);
      ambientFade.gain.value = 0.0001;
      ambientFade.connect(ambientBus);
      ambientBus.connect(duck);
      duck.connect(master);
      master.connect(compressor);
      compressor.connect(ctx.destination);

      this.ctx = ctx;
      this.master = master;
      this.voiceBus = voiceBus;
      this.ambientBus = ambientBus;
      this.ambientFade = ambientFade;
      this.duck = duck;
      this.emit({ unlocked: true });
      void ctx.resume();
      // first gesture: if the background sound is on, this is when it may start
      if (this.ambientEnabled && this.ambientWanted) void this.startAmbient();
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
    this.ambientWanted = enabled;
    if (track.sources.length === 0) {
      this.emit({ ambientAvailable: false, ambientPlaying: false });
      this.stopAmbient(0.4);
      return;
    }
    this.emit({ ambientAvailable: true });
    if (!enabled) {
      this.stopAmbient();
      return;
    }
    if (this.ambientId !== trackId) {
      this.disposeAmbientElement();
      this.ambientId = trackId;
    }
    void this.startAmbient();
  }

  private fadeAmbient(level: number, seconds: number): void {
    if (!this.ambientFade || !this.ctx) return;
    const now = this.ctx.currentTime;
    const gain = this.ambientFade.gain;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(Math.max(0.0001, gain.value), now);
    gain.linearRampToValueAtTime(Math.max(0.0001, level), now + seconds);
  }

  private disposeAmbientElement(): void {
    const el = this.ambientEl;
    if (el) {
      el.pause();
      el.removeAttribute('src');
      el.load();
    }
    if (this.ambientNode) {
      try {
        this.ambientNode.disconnect();
      } catch {
        /* already disconnected */
      }
    }
    this.ambientEl = null;
    this.ambientNode = null;
  }

  private async startAmbient(): Promise<void> {
    if (!this.ambientEnabled || !this.ambientWanted || this.ambientSources.length === 0) return;
    this.unlock();
    const ctx = this.ctx;
    if (!ctx || !this.ambientFade) return;

    if (!this.ambientEl || !this.ambientNode) {
      const source = this.ambientSources.find((item) => item.format === 'aac') ?? this.ambientSources[0];
      const el = new Audio();
      el.src = source.src;
      el.loop = true;
      el.preload = 'auto';
      el.setAttribute('playsinline', '');
      el.addEventListener('error', () => this.emit({ ambientAvailable: false, ambientPlaying: false }));
      const node = ctx.createMediaElementSource(el);
      node.connect(this.ambientFade);
      this.ambientEl = el;
      this.ambientNode = node;
    }

    this.fadeAmbient(this.recitationHeld ? RECITATION_LEVEL : 1, FADE_IN);
    try {
      await this.ambientEl.play();
      this.emit({ ambientPlaying: true });
    } catch {
      // autoplay refused, or the device will not play media right now
      this.emit({ ambientPlaying: false });
    }
  }

  stopAmbient(fade = FADE_OUT): void {
    this.emit({ ambientPlaying: false });
    this.fadeAmbient(0.0001, fade);
    const el = this.ambientEl;
    if (!el) return;
    window.setTimeout(() => {
      if (!this.ambientEnabled) el.pause();
    }, fade * 1000 + 80);
  }

  /**
   * A recitation started. The background sound keeps running underneath it,
   * held well below the voice so the words stay clear, and comes back up when
   * the recitation ends. It is never stopped for it.
   */
  holdForRecitation(): void {
    this.recitationHeld = true;
    if (this.ambientEnabled) this.fadeAmbient(RECITATION_LEVEL, 0.45);
  }

  releaseRecitation(): void {
    this.recitationHeld = false;
    if (this.ambientEnabled && this.ambientWanted) this.fadeAmbient(1, 1.4);
  }

  /** Tab hidden: keep the room quiet. */
  handleVisibility(hidden: boolean): void {
    if (hidden) {
      if (this.ambientEl && !this.ambientEl.paused) this.stopAmbient(0.6);
      this.stopVoice(0.08);
    } else if (this.ambientEnabled && this.ambientWanted && (!this.ambientEl || this.ambientEl.paused)) {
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
