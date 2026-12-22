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

export interface VoiceTrack {
  src: string;
  seconds: number;
}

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
    note: 'قراءة مولَّدة صوتيًا (Gemini TTS — Algieba)، سمعها عبدالله ووافق عليها. ليست تسجيل قارئ بشري.',
    licence: 'مُولَّد داخليًا لهذا التطبيق — لا حقوق طرف ثالث',
    source: 'Instinct voice / Gemini TTS (Algieba)',
    tracks: {
      subhanallah: { src: BASE + 'audio/voices/default/subhanallah.ogg', seconds: 2.49 },
      alhamdulillah: { src: BASE + 'audio/voices/default/alhamdulillah.ogg', seconds: 2.35 },
      lailahaillallah: { src: BASE + 'audio/voices/default/lailahaillallah.ogg', seconds: 3.35 },
      allahuakbar: { src: BASE + 'audio/voices/default/allahuakbar.ogg', seconds: 2.45 },
      astaghfirullah: { src: BASE + 'audio/voices/default/astaghfirullah.ogg', seconds: 2.25 },
    },
  },
  {
    id: 'reciter',
    label: 'تسجيل قارئ (لم يُضف بعد)',
    provenance: 'human',
    note: 'مكان مخصّص لتسجيل قارئ تختاره. ضع الملفات في public/audio/voices/reciter/ وسجّل المصدر والترخيص هنا قبل التشغيل.',
    licence: '—',
    source: '—',
    tracks: {},
  },
];

export type AmbientKind = 'generated' | 'nasheed';

export interface AmbientTrack {
  id: string;
  label: string;
  kind: AmbientKind;
  src: string | null;
  licence: string;
  source: string;
  note: string;
}

export const AMBIENT_TRACKS: AmbientTrack[] = [
  {
    id: 'calm-pad',
    label: 'خلفية هادئة',
    kind: 'generated',
    src: BASE + 'audio/ambient/calm-pad.ogg',
    licence: 'عمل أصلي أُنشئ لهذا التطبيق (توليف رقمي) — لا حقوق طرف ثالث',
    source: 'tools/generate-ambient.py داخل المستودع',
    note: 'بِد هادئ بدون إيقاع ولا آلات، منخفض تحت صوت الذكر.',
  },
  {
    id: 'nasheed',
    label: 'نشيد (لم يُضف بعد)',
    kind: 'nasheed',
    src: null,
    licence: '—',
    source: '—',
    note: 'ضع ملف النشيد في public/audio/ambient/nasheed.ogg وسجّل المصدر والترخيص في manifest.ts قبل تشغيله.',
  },
];

export const DEFAULT_VOICE_SET = 'default';
export const DEFAULT_AMBIENT_TRACK = 'calm-pad';

export function voiceSetById(id: string): VoiceSet {
  return VOICE_SETS.find((v) => v.id === id) ?? VOICE_SETS[0];
}

export function ambientTrackById(id: string): AmbientTrack {
  return AMBIENT_TRACKS.find((a) => a.id === id) ?? AMBIENT_TRACKS[0];
}
