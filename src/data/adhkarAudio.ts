/**
 * Recorded morning and evening adhkar, shipped inside the app (no remote player).
 *
 * Every file is a real recitation by a named reciter, downloaded from the Internet
 * Archive item below and re-encoded here to mono AAC 64 kbps so iOS can play it
 * (iOS cannot decode Ogg/Opus at all). Source pages are kept next to the entries so
 * the provenance of each file stays with the app.
 */
export interface AdhkarTrack {
  id: 'morning' | 'evening';
  title: string;
  subtitle: string;
  reciter: string;
  src: string;
  /** seconds, from the encoded file */
  duration: number;
  source: string;
  sourceFile: string;
}

const ITEM = 'https://archive.org/details/adkar_sabah_masae_safar';

export const ADHKAR_TRACKS: AdhkarTrack[] = [
  {
    id: 'morning',
    title: 'أذكار الصباح',
    subtitle: 'تُقرأ بعد الفجر إلى الضحى',
    reciter: 'مشاري راشد العفاسي',
    src: '/audio/adhkar/morning.m4a',
    duration: 1149.7,
    source: ITEM,
    sourceFile: 'adkar_affassi_assaba7.mp3',
  },
  {
    id: 'evening',
    title: 'أذكار المساء',
    subtitle: 'تُقرأ بعد العصر إلى المغرب',
    reciter: 'مشاري راشد العفاسي',
    src: '/audio/adhkar/evening.m4a',
    duration: 1299.1,
    source: ITEM,
    sourceFile: 'adkar_affassi_lmasae.mp3',
  },
];
