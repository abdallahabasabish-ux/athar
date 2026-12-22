export type QualityTier = 0 | 1 | 2 | 3;

const KEY = 'tasbeeh.quality.v1';

export const TIER_LABELS: Record<QualityTier, string> = {
  0: 'كامل',
  1: 'دقة عرض أقل',
  2: 'بدون خريطة خشونة الحجر',
  3: 'خيط مبسّط أثناء السحب',
};

function load(): QualityTier {
  try {
    const raw = localStorage.getItem(KEY);
    const value = Number(raw);
    if (Number.isFinite(value) && value >= 0 && value <= 3) return value as QualityTier;
  } catch {
    /* ignore */
  }
  return 0;
}

let tier: QualityTier = typeof localStorage === 'undefined' ? 0 : load();
const listeners = new Set<() => void>();

export const quality = {
  get(): QualityTier {
    return tier;
  },
  set(next: QualityTier): void {
    if (next === tier) return;
    tier = next;
    try {
      localStorage.setItem(KEY, String(next));
    } catch {
      /* ignore */
    }
    listeners.forEach((listener) => listener());
  },
  reset(): void {
    quality.set(0);
  },
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
