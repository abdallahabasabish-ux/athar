import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { audioEngine } from '../audio/engine';
import { TempoRamp } from '../audio/tempo';
import { DEFAULT_TARGET, DHIKR_IDS, MAX_TARGET, MIN_TARGET, type DhikrId } from '../data/dhikr';
import { dayKey } from '../stats/dates';
import { recordCompletedSession, recordDelta, subscribe } from '../storage/statsRepo';
import { useSettings } from '../ui/SettingsProvider';

interface SessionState {
  active: DhikrId;
  counts: Record<DhikrId, number>;
  targets: Record<DhikrId, number>;
}

export interface CompletionState {
  dhikrId: DhikrId;
  target: number;
}

export interface TasbeehApi {
  active: DhikrId;
  counts: Record<DhikrId, number>;
  targets: Record<DhikrId, number>;
  count: number;
  target: number;
  progress: number;
  rate: number;
  canUndo: boolean;
  completion: CompletionState | null;
  revision: number;
  tap: () => void;
  undo: () => void;
  reset: () => void;
  startNewSession: () => void;
  setActive: (id: DhikrId) => void;
  setTarget: (value: number) => void;
  dismissCompletion: () => void;
}

const STORAGE_KEY = 'tasbeeh.session.v1';

const zeroCounts = () =>
  Object.fromEntries(DHIKR_IDS.map((id) => [id, 0])) as Record<DhikrId, number>;
const defaultTargets = () =>
  Object.fromEntries(DHIKR_IDS.map((id) => [id, DEFAULT_TARGET])) as Record<DhikrId, number>;

function loadState(): SessionState {
  const fallback: SessionState = { active: 'subhanallah', counts: zeroCounts(), targets: defaultTargets() };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SessionState>;
    const counts = { ...fallback.counts, ...(parsed.counts ?? {}) };
    const targets = { ...fallback.targets, ...(parsed.targets ?? {}) };
    for (const id of DHIKR_IDS) {
      counts[id] = Math.max(0, Number(counts[id]) || 0);
      targets[id] = Math.max(MIN_TARGET, Number(targets[id]) || DEFAULT_TARGET);
    }
    const active = DHIKR_IDS.includes(parsed.active as DhikrId)
      ? (parsed.active as DhikrId)
      : fallback.active;
    return { active, counts, targets };
  } catch {
    return fallback;
  }
}

function vibrate(pattern: number | number[]): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    navigator.vibrate(pattern);
  } catch {
    /* unsupported: ignore */
  }
}

const SessionContext = createContext<TasbeehApi | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const { settings } = useSettings();
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const [state, setState] = useState<SessionState>(() => loadState());
  const stateRef = useRef(state);
  stateRef.current = state;

  const [completion, setCompletion] = useState<CompletionState | null>(null);
  const [rate, setRate] = useState(1);
  const [revision, setRevision] = useState(0);
  const tempo = useRef(new TempoRamp());

  useEffect(() => subscribe(() => setRevision((r) => r + 1)), []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* ignore */
    }
  }, [state]);

  const commit = useCallback((next: SessionState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  const tap = useCallback(() => {
    const current = stateRef.current;
    const id = current.active;
    const nextCount = (current.counts[id] ?? 0) + 1;
    const target = current.targets[id] ?? DEFAULT_TARGET;
    const activeSettings = settingsRef.current;

    commit({ ...current, counts: { ...current.counts, [id]: nextCount } });

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const nextRate = activeSettings.speedRamp ? tempo.current.tap(now) : 1;
    setRate(nextRate);

    if (activeSettings.sound) {
      void audioEngine.playDhikr(id, nextRate, activeSettings.voiceSetId);
    }
    if (activeSettings.vibration) vibrate(9);

    recordDelta(id, dayKey(), 1);

    if (nextCount === target) {
      setCompletion({ dhikrId: id, target });
      if (activeSettings.vibration) vibrate([14, 40, 22]);
      void recordCompletedSession({
        dhikrId: id,
        target,
        count: nextCount,
        completedAt: Date.now(),
      });
    }
  }, [commit]);

  const undo = useCallback(() => {
    const current = stateRef.current;
    const id = current.active;
    const count = current.counts[id] ?? 0;
    if (count <= 0) return;
    commit({ ...current, counts: { ...current.counts, [id]: count - 1 } });
    recordDelta(id, dayKey(), -1);
    tempo.current.reset();
    setRate(1);
    setCompletion((prev) => (prev && count - 1 < prev.target ? null : prev));
    audioEngine.stopVoice(0.05);
  }, [commit]);

  const reset = useCallback(() => {
    const current = stateRef.current;
    const id = current.active;
    commit({ ...current, counts: { ...current.counts, [id]: 0 } });
    tempo.current.reset();
    setRate(1);
    setCompletion(null);
    audioEngine.stopVoice(0.05);
  }, [commit]);

  const startNewSession = reset;

  const setActive = useCallback(
    (id: DhikrId) => {
      const current = stateRef.current;
      if (current.active === id) return;
      commit({ ...current, active: id });
      tempo.current.reset();
      setRate(1);
      setCompletion(null);
      audioEngine.stopVoice(0.06);
    },
    [commit],
  );

  const setTarget = useCallback(
    (value: number) => {
      const current = stateRef.current;
      const id = current.active;
      const clamped = Math.max(MIN_TARGET, Math.min(MAX_TARGET, Math.round(value) || DEFAULT_TARGET));
      commit({ ...current, targets: { ...current.targets, [id]: clamped } });
      setCompletion(null);
    },
    [commit],
  );

  const dismissCompletion = useCallback(() => setCompletion(null), []);

  const count = state.counts[state.active] ?? 0;
  const target = state.targets[state.active] ?? DEFAULT_TARGET;

  const value = useMemo<TasbeehApi>(
    () => ({
      active: state.active,
      counts: state.counts,
      targets: state.targets,
      count,
      target,
      progress: target > 0 ? Math.min(1, count / target) : 0,
      rate,
      canUndo: count > 0,
      completion,
      revision,
      tap,
      undo,
      reset,
      startNewSession,
      setActive,
      setTarget,
      dismissCompletion,
    }),
    [
      state,
      count,
      target,
      rate,
      completion,
      revision,
      tap,
      undo,
      reset,
      startNewSession,
      setActive,
      setTarget,
      dismissCompletion,
    ],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useTasbeeh(): TasbeehApi {
  const context = useContext(SessionContext);
  if (!context) throw new Error('useTasbeeh must be used inside SessionProvider');
  return context;
}
