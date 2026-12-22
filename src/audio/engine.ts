import type { DhikrId } from '../data/dhikr';
import { asset } from '../lib/base';
import { ambientTrackById, voiceSetById } from './manifest';

type Listener = () => void;

export interface AudioSnapshot {
  unlocked: boolean;
  missing: DhikrId[];
  ambientAvailable: boolean;
  ambientPlaying: boolean;
  nowPlaying: DhikrId | null;
  lastError: string | null;
  volumeSupported: boolean;
}

const DUCK_LEVEL = 0.34;

/**
 * Playback runs on real <audio> elements, not Web Audio.
 *
 * iOS Safari routes Web Audio through the "ambient" channel, which the hardware
 * silent switch mutes, and it ignores the ringer state for media elements. A
 * media element also keeps the browser's own error text, so a failure can be
 * shown instead of guessed at. Each dhikr gets one element (reused, so a new
 * tap restarts the phrase rather than queuing) and the ambient bed has its own
 * looping element.
 */
class AudioEngine {
  private voiceEls = new Map<string, HTMLAudioElement>();
  private ambientEl: HTMLAudioElement | null = null;
  private ambientTrackId = 'calm-pad';

  private voiceVolume = 0.9;
  private ambientVolume = 0.3;
  private muted = false;
  private ambientEnabled = false;

  private fadeFrame: number | null = null;
  private ducked = false;
  private volumeSupported: boolean | null = null;

  private listeners = new Set<Listener>();
  private snapshot: AudioSnapshot = {
    unlocked: false,
    missing: [],
    ambientAvailable: true,
    ambientPlaying: false,
    nowPlaying: null,
    lastError: null,
    volumeSupported: true,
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

  /**
   * Builds an <audio> element with one <source> per format. The browser picks
   * the first type it supports and moves to the next one if a file fails to
   * load, so AAC is used where it works and Ogg remains a real fallback.
   */
  private createElement(sources: { src: string; type: string }[]): HTMLAudioElement {
    const el = document.createElement('audio');
    el.preload = 'auto';
    el.setAttribute('playsinline', 'true');
    el.setAttribute('webkit-playsinline', 'true');
    for (const source of sources) {
      const node = document.createElement('source');
      node.src = asset(source.src);
      node.type = source.type;
      el.appendChild(node);
    }
    el.load();
    return el;
  }

  private supportsVolume(el: HTMLAudioElement): boolean {
    if (this.volumeSupported !== null) return this.volumeSupported;
    try {
      const before = el.volume;
      el.volume = before * 0.5;
      const after = el.volume;
      el.volume = before;
      this.volumeSupported = Math.abs(after - before * 0.5) < 0.02;
    } catch {
      this.volumeSupported = false;
    }
    this.emit({ volumeSupported: this.volumeSupported });
    return this.volumeSupported;
  }

  /** Must be called from a user gesture the first time (iOS autoplay policy). */
  unlock(): void {
    if (!this.snapshot.unlocked) this.emit({ unlocked: true });
  }

  private voiceElement(dhikrId: DhikrId, voiceSetId: string): HTMLAudioElement | null {
    const set = voiceSetById(voiceSetId);
    const track = set.tracks[dhikrId];
    if (!track || track.sources.length === 0) return null;
    const key = `${voiceSetId}:${dhikrId}`;
    let el = this.voiceEls.get(key);
    if (!el) {
      el = this.createElement(track.sources);
      el.addEventListener('error', () => {
        const code = el?.error?.code ?? 0;
        const message = el?.error?.message || `media error ${code}`;
        this.emit({ lastError: message });
        this.markMissing(dhikrId);
      });
      el.addEventListener('ended', () => {
        this.emit({ nowPlaying: null });
        this.unduck();
      });
      el.addEventListener('playing', () => {
        this.emit({ nowPlaying: dhikrId, lastError: null });
        this.supportsVolume(el as HTMLAudioElement);
        this.duck();
      });
      this.voiceEls.set(key, el);
    }
    return el;
  }

  /** Warms every element so the first tap is not late. */
  preload(voiceSetId: string, ambientTrackId: string): void {
    const set = voiceSetById(voiceSetId);
    for (const id of Object.keys(set.tracks) as DhikrId[]) {
      const el = this.voiceElement(id, voiceSetId);
      if (el) {
        el.volume = this.muted ? 0 : this.voiceVolume;
        try {
          el.load();
        } catch {
          /* ignore */
        }
      }
    }
    this.ambientTrackId = ambientTrackId;
    this.ambientElement();
  }

  playDhikr(dhikrId: DhikrId, voiceSetId: string): boolean {
    const el = this.voiceElement(dhikrId, voiceSetId);
    if (!el) {
      this.markMissing(dhikrId);
      return false;
    }
    this.emit({ unlocked: true });
    try {
      el.pause();
      try {
        el.currentTime = 0;
      } catch {
        /* not seekable yet */
      }
      // Recitation always plays at its recorded pace: no rate ramp, no pitch shift.
      el.playbackRate = 1;
      el.volume = this.muted ? 0 : this.voiceVolume;
      const started = el.play();
      if (started && typeof started.then === 'function') {
        started
          .then(() => {
            this.emit({ lastError: null });
            this.duck();
          })
          .catch((error: unknown) => {
            const name = error instanceof Error ? error.name : 'Error';
            const message = error instanceof Error ? error.message : String(error);
            this.emit({ lastError: `${name}: ${message}` });
          });
      } else {
        this.duck();
      }
      return true;
    } catch (error) {
      this.emit({ lastError: error instanceof Error ? error.message : String(error) });
      return false;
    }
  }

  stopVoice(): void {
    for (const el of this.voiceEls.values()) {
      try {
        el.pause();
      } catch {
        /* ignore */
      }
    }
    this.emit({ nowPlaying: null });
    this.unduck();
  }

  setVoiceVolume(value: number): void {
    this.voiceVolume = Math.max(0, Math.min(1, value));
    if (this.muted) return;
    for (const el of this.voiceEls.values()) el.volume = this.voiceVolume;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    for (const el of this.voiceEls.values()) el.volume = muted ? 0 : this.voiceVolume;
    if (this.ambientEl) this.ambientEl.volume = muted ? 0 : this.ambientVolume;
  }

  setAmbientVolume(value: number): void {
    this.ambientVolume = Math.max(0, Math.min(1, value));
    if (this.ambientEl && !this.muted) {
      this.ambientEl.volume = this.ambientVolume * (this.ducked ? DUCK_LEVEL : 1);
    }
  }

  private ambientElement(): HTMLAudioElement | null {
    const track = ambientTrackById(this.ambientTrackId);
    if (track.sources.length === 0) {
      this.emit({ ambientAvailable: false });
      return null;
    }
    if (!this.ambientEl) {
      const el = this.createElement(track.sources);
      el.loop = true;
      el.addEventListener('error', () => {
        this.emit({ ambientAvailable: false, ambientPlaying: false });
      });
      el.addEventListener('playing', () => this.emit({ ambientPlaying: true, ambientAvailable: true }));
      this.ambientEl = el;
    }
    return this.ambientEl;
  }

  setAmbient(enabled: boolean, trackId: string): void {
    this.ambientTrackId = trackId;
    this.ambientEnabled = enabled;
    const el = this.ambientElement();
    if (!el) return;
    if (enabled) {
      el.volume = this.muted ? 0 : this.ambientVolume;
      const started = el.play();
      if (started && typeof started.catch === 'function') {
        started.catch((error: unknown) => {
          this.emit({ lastError: error instanceof Error ? error.message : String(error) });
        });
      }
    } else {
      el.pause();
      this.emit({ ambientPlaying: false });
    }
  }

  private duck(): void {
    if (!this.ambientEl || !this.ambientEnabled) return;
    this.ducked = true;
    this.fadeAmbient(this.ambientVolume * DUCK_LEVEL, 180);
  }

  private unduck(): void {
    if (!this.ambientEl || !this.ambientEnabled) return;
    this.ducked = false;
    this.fadeAmbient(this.ambientVolume, 900);
  }

  /** Volume fades via rAF; on iOS the volume setter is ignored, so it no-ops. */
  private fadeAmbient(target: number, ms: number): void {
    const el = this.ambientEl;
    if (!el) return;
    if (this.volumeSupported === false) return;
    if (this.fadeFrame !== null) cancelAnimationFrame(this.fadeFrame);
    const start = el.volume;
    const startedAt = performance.now();
    const step = () => {
      const progress = Math.min(1, (performance.now() - startedAt) / ms);
      el.volume = Math.max(0, Math.min(1, start + (target - start) * progress));
      if (progress < 1) this.fadeFrame = requestAnimationFrame(step);
      else this.fadeFrame = null;
    };
    this.fadeFrame = requestAnimationFrame(step);
  }

  handleVisibility(hidden: boolean): void {
    if (hidden) {
      for (const el of this.voiceEls.values()) {
        try {
          el.pause();
        } catch {
          /* ignore */
        }
      }
      this.ambientEl?.pause();
      this.emit({ nowPlaying: null, ambientPlaying: false });
    } else if (this.ambientEnabled && this.ambientEl) {
      const started = this.ambientEl.play();
      if (started && typeof started.catch === 'function') started.catch(() => {});
    }
  }

  private markMissing(id: DhikrId): void {
    if (this.snapshot.missing.includes(id)) return;
    this.emit({ missing: [...this.snapshot.missing, id] });
  }
}

export const audioEngine = new AudioEngine();
