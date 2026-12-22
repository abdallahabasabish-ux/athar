const BASE = import.meta.env.BASE_URL;
import type { DhikrId } from '../data/dhikr';

/**
 * Audio manifest.
 *
 * Every playable file is declared here with its source and licence, so nothing
 * plays that we cannot account for. `tracks` is empty for a voice set that has
 * no recordings yet: the app then degrades honestly (counter, haptics and
 * visuals keep working, and settings says the recordings are not there).
 */

export type Provenance = 'synthesised' | 'human';

export type AudioFormat = 'aac' | 'opus';

/**
 * One playable file. Sources are listed in preference order: AAC/M4A first
 * because it plays in every browser including iOS Safari, Ogg/Opus only as a
 * fallback if the AAC file is missing. Nothing plays that is not listed here.
 */
export interface AudioSource {
  src: string;
  type: 'audio/mp4' | 'audio/ogg';
  format: AudioFormat;
}

export interface VoiceTrack {
  sources: AudioSource[];
  seconds: number;
}

const aac = (src: string): AudioSource => ({ src, type: 'audio/mp4', format: 'aac' });
const opus = (src: string): AudioSource => ({ src, type: 'audio/ogg', format: 'opus' });

export interface VoiceSet {
  id: string;
  label: string;
  provenance: Provenance;
  /** Plain-language note shown in settings. */
  note: string;
  licence: string;
  source: string;
  tracks: Partial<Record<DhikrId, VoiceTrack>>;
}

export const VOICE_SETS: VoiceSet[] = [
  {
    id: 'default',
    label: 'صوت هادئ (افتراضي)',
    provenance: 'synthesised',
    note: 'قراءة هادئة للأذكار — محفوظة على الجهاز.',
    licence: 'أصلي لهذا التطبيق — لا حقوق طرف ثالث',
    source: 'أصلي',
    tracks: {
      subhanallah: {
        sources: [
          aac(BASE + 'audio/voices/default/subhanallah.m4a'),
          opus(BASE + 'audio/voices/default/subhanallah.ogg'),
        ],
        seconds: 2.48,
      },
      alhamdulillah: {
        sources: [
          aac(BASE + 'audio/voices/default/alhamdulillah.m4a'),
          opus(BASE + 'audio/voices/default/alhamdulillah.ogg'),
        ],
        seconds: 2.34,
      },
      lailahaillallah: {
        sources: [
          aac(BASE + 'audio/voices/default/lailahaillallah.m4a'),
          opus(BASE + 'audio/voices/default/lailahaillallah.ogg'),
        ],
        seconds: 3.35,
      },
      allahuakbar: {
        sources: [
          aac(BASE + 'audio/voices/default/allahuakbar.m4a'),
          opus(BASE + 'audio/voices/default/allahuakbar.ogg'),
        ],
        seconds: 2.44,
      },
      astaghfirullah: {
        sources: [
          aac(BASE + 'audio/voices/default/astaghfirullah.m4a'),
          opus(BASE + 'audio/voices/default/astaghfirullah.ogg'),
        ],
        seconds: 2.25,
      },
    },
  },
  {
    id: 'reciter',
    label: 'تسجيل قارئ (لم يُضف بعد)',
    provenance: 'human',
    note: 'مكان مخصّص لتسجيل قارئ — غير متاح حاليًا.',
    licence: '—',
    source: '—',
    tracks: {},
  },
];

export interface AmbientTrack {
  id: string;
  label: string;
  /** Empty means the track is declared but has no file yet. */
  sources: AudioSource[];
  licence: string;
  source: string;
  page: string;
  note: string;
}

/**
 * Looped field recordings, one per background sound. Every file is a real
 * recording from a public-domain-marked archive.org item, cut to a loop and
 * re-encoded to mono AAC 64 kbps so iOS plays it and the app stays small.
 * `page` is the item page each file came from and `licence` is the licence
 * stated on that page.
 */
export const AMBIENT_TRACKS: AmbientTrack[] = [
  {
    id: 'rain',
    label: 'مطر',
    sources: [aac(BASE + 'audio/ambient/rain.m4a')],
    licence: 'Public Domain Mark 1.0',
    source: 'Light rain in the forest — thore.siebrands',
    page: 'https://archive.org/details/aporee_43527_49569',
    note: 'مطر خفيف في الغابة — حلقة ٩٠ ثانية.',
  },
  {
    id: 'rain-thunder',
    label: 'مطر مع رعد',
    sources: [aac(BASE + 'audio/ambient/rain-thunder.m4a')],
    licence: 'Public Domain Mark 1.0',
    source: 'Thunder and rain during summer — Felix Blume',
    page: 'https://archive.org/details/aporee_41035_46829',
    note: 'مطر مع رعد — البرق يُسمع رعدًا.',
  },
  {
    id: 'crickets',
    label: 'صرير الليل',
    sources: [aac(BASE + 'audio/ambient/crickets.m4a')],
    licence: 'Public Domain Mark 1.0',
    source: 'true crickets — LOCAL ACT',
    page: 'https://archive.org/details/aporee_19048_22092',
    note: 'صرير صراصير الليل — حلقة ٤١ ثانية.',
  },
];

export const DEFAULT_VOICE_SET = 'default';
export const DEFAULT_AMBIENT_TRACK = 'rain';

export function voiceSetById(id: string): VoiceSet {
  return VOICE_SETS.find((v) => v.id === id) ?? VOICE_SETS[0];
}

export function ambientTrackById(id: string): AmbientTrack {
  return AMBIENT_TRACKS.find((a) => a.id === id) ?? AMBIENT_TRACKS[0];
}
