import { DEFAULT_AMBIENT_TRACK, DEFAULT_VOICE_SET } from '../audio/manifest';

export type ThemeMode = 'dark' | 'light' | 'system';

export interface Settings {
  sound: boolean;
  volume: number;
  vibration: boolean;
  voiceSetId: string;
  theme: ThemeMode;
  ambientEnabled: boolean;
  ambientVolume: number;
  ambientTrackId: string;
  installDismissed: boolean;
  autoQuality: boolean;
}

const KEY = 'tasbeeh.settings.v1';

export const DEFAULT_SETTINGS: Settings = {
  sound: true,
  volume: 0.9,
  vibration: true,
  voiceSetId: DEFAULT_VOICE_SET,
  theme: 'dark',
  ambientEnabled: false,
  ambientVolume: 0.3,
  ambientTrackId: DEFAULT_AMBIENT_TRACK,
  installDismissed: false,
  autoQuality: true,
};

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<Settings>;
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    /* storage full or blocked: settings stay in memory for this session */
  }
}

export function clearSettings(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
