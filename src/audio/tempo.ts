/**
 * Maps the user's tapping rhythm to a playback rate.
 *
 * Slow tapping (about one second or more between taps) plays at the natural
 * 1.0x. As the interval shortens the rate climbs smoothly and caps at 1.5x so
 * the words stay intelligible. After a pause it eases back to 1.0x. The
 * interval is smoothed so the rate does not jitter between taps.
 */

const SLOW_MS = 1000;
const FAST_MS = 280;
const MAX_RATE = 1.5;
const PAUSE_MS = 2200;
const SMOOTHING = 0.55;

export class TempoRamp {
  private lastTap = 0;
  private smoothed = SLOW_MS;

  tap(now: number): number {
    if (this.lastTap > 0) {
      const interval = now - this.lastTap;
      if (interval > PAUSE_MS) {
        this.smoothed = SLOW_MS;
      } else {
        const bounded = Math.min(Math.max(interval, FAST_MS), SLOW_MS);
        this.smoothed = this.smoothed * SMOOTHING + bounded * (1 - SMOOTHING);
      }
    }
    this.lastTap = now;
    return this.rate;
  }

  get rate(): number {
    const span = SLOW_MS - FAST_MS;
    const progress = (SLOW_MS - this.smoothed) / span;
    return 1 + (MAX_RATE - 1) * Math.max(0, Math.min(1, progress));
  }

  reset(): void {
    this.lastTap = 0;
    this.smoothed = SLOW_MS;
  }
}
