export type DhikrId =
  | 'subhanallah'
  | 'alhamdulillah'
  | 'lailahaillallah'
  | 'allahuakbar'
  | 'astaghfirullah';

export interface DhikrDef {
  id: DhikrId;
  /** Arabic text with full diacritics, exactly as the user wrote it. */
  text: string;
  latin: string;
  meaning: string;
  hint: string;
}

export const DHIKR: DhikrDef[] = [
  {
    id: 'subhanallah',
    text: 'سُبْحَانَ اللَّهِ',
    latin: 'Subhan Allah',
    meaning: 'تنزيهٌ لله عن كل نقص',
    hint: 'كلمتان خفيفتان على اللسان',
  },
  {
    id: 'alhamdulillah',
    text: 'الْحَمْدُ لِلَّهِ',
    latin: 'Alhamdulillah',
    meaning: 'الشكر لله على نعمه',
    hint: 'تُقال في كل حال',
  },
  {
    id: 'lailahaillallah',
    text: 'لَا إِلَٰهَ إِلَّا اللَّهُ',
    latin: 'La ilaha illa Allah',
    meaning: 'كلمة التوحيد',
    hint: 'أفضل ما قاله النبيون',
  },
  {
    id: 'allahuakbar',
    text: 'اللَّهُ أَكْبَرُ',
    latin: 'Allahu Akbar',
    meaning: 'تعظيم الله فوق كل شيء',
    hint: 'تُفتتح بها الصلاة',
  },
  {
    id: 'astaghfirullah',
    text: 'أَسْتَغْفِرُ اللَّهَ',
    latin: 'Astaghfirullah',
    meaning: 'طلب المغفرة من الله',
    hint: 'بابٌ للرزق وسعة الصدر',
  },
];

export const DHIKR_IDS: DhikrId[] = DHIKR.map((d) => d.id);

export function dhikrById(id: DhikrId): DhikrDef {
  return DHIKR.find((d) => d.id === id) ?? DHIKR[0];
}

export const TARGET_PRESETS = [33, 99, 100, 1000] as const;
export const DEFAULT_TARGET = 33;
export const MIN_TARGET = 1;
export const MAX_TARGET = 100000;
