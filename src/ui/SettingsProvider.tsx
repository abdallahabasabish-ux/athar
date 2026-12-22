import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { audioEngine } from '../audio/engine';
import {
  DEFAULT_SETTINGS,
  loadSettings,
  saveSettings,
  type Settings,
  type ThemeMode,
} from '../storage/settings';

interface SettingsApi {
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
  resetSettings: () => void;
  effectiveTheme: 'dark' | 'light';
}

const SettingsContext = createContext<SettingsApi | null>(null);

function systemPrefersDark(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return true;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(() => loadSettings());
  const [systemDark, setSystemDark] = useState<boolean>(() => systemPrefersDark());

  useEffect(() => {
    if (!window.matchMedia) return;
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (event: MediaQueryListEvent) => setSystemDark(event.matches);
    query.addEventListener('change', handler);
    return () => query.removeEventListener('change', handler);
  }, []);

  const effectiveTheme: 'dark' | 'light' =
    settings.theme === 'system' ? (systemDark ? 'dark' : 'light') : settings.theme;

  useEffect(() => {
    document.documentElement.dataset.theme = effectiveTheme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', effectiveTheme === 'dark' ? '#101010' : '#F5F0E6');
  }, [effectiveTheme]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    audioEngine.setVoiceVolume(settings.volume);
    audioEngine.setMuted(!settings.sound);
  }, [settings.volume, settings.sound]);

  useEffect(() => {
    audioEngine.setAmbientVolume(settings.ambientVolume);
    audioEngine.setAmbient(settings.ambientEnabled, settings.ambientTrackId);
  }, [settings.ambientEnabled, settings.ambientVolume, settings.ambientTrackId]);

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((current) => ({ ...current, ...patch }));
  }, []);

  const resetSettings = useCallback(() => {
    setSettings({ ...DEFAULT_SETTINGS, installDismissed: true });
  }, []);

  const value = useMemo<SettingsApi>(
    () => ({ settings, update, resetSettings, effectiveTheme }),
    [settings, update, resetSettings, effectiveTheme],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsApi {
  const context = useContext(SettingsContext);
  if (!context) throw new Error('useSettings must be used inside SettingsProvider');
  return context;
}

export type { ThemeMode };
