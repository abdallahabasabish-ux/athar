import { asset } from '../lib/base';
import { AMBIENT_TRACKS, VOICE_SETS, type AudioSource } from './manifest';

export interface ProbeResult {
  total: number;
  ok: number;
  failed: string[];
  formats: string[];
  supported: { aac: boolean; opus: boolean };
}

/**
 * Decodes every shipped file in this browser and reports what worked.
 * Used by the in-app audio test so a device (e.g. an iPhone) can be checked
 * without guessing, and by us when a report of silence comes in.
 */
export async function probeAudio(): Promise<ProbeResult> {
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  const probeEl = document.createElement('audio');
  const supported = {
    aac: probeEl.canPlayType('audio/mp4; codecs="mp4a.40.2"') !== '',
    opus: probeEl.canPlayType('audio/ogg; codecs="opus"') !== '',
  };

  const entries: { name: string; sources: AudioSource[] }[] = [];
  for (const [id, track] of Object.entries(VOICE_SETS[0].tracks)) {
    if (track) entries.push({ name: id, sources: track.sources });
  }
  entries.push({ name: 'ambient', sources: AMBIENT_TRACKS[0].sources });

  if (!Ctor) {
    return { total: entries.length, ok: 0, failed: entries.map((e) => e.name), formats: [], supported };
  }

  const ctx = new Ctor();
  const failed: string[] = [];
  const formats: string[] = [];
  let ok = 0;

  for (const entry of entries) {
    let played = false;
    for (const source of entry.sources) {
      try {
        const response = await fetch(asset(source.src));
        if (!response.ok) continue;
        await ctx.decodeAudioData(await response.arrayBuffer());
        formats.push(source.format);
        played = true;
        break;
      } catch {
        /* try the next source */
      }
    }
    if (played) ok += 1;
    else failed.push(entry.name);
  }

  await ctx.close();
  return { total: entries.length, ok, failed, formats, supported };
}
