import type { DhikrId } from '../data/dhikr';
import {
  applyDayDelta,
  readAllDays,
  readSessions,
  addSession,
  clearDatabase,
  type DayRecord,
  type SessionRecord,
} from './db';

type Listener = () => void;

interface PendingDelta {
  date: string;
  dhikrId: DhikrId;
  delta: number;
}

const pending = new Map<string, PendingDelta>();
const listeners = new Set<Listener>();
let flushTimer: number | null = null;
let flushing = false;

export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function notify(): void {
  for (const listener of listeners) listener();
}

/** Queues a counter change and writes it in small batches. */
export function recordDelta(dhikrId: DhikrId, date: string, delta: number): void {
  const key = `${date}|${dhikrId}`;
  const existing = pending.get(key);
  if (existing) existing.delta += delta;
  else pending.set(key, { date, dhikrId, delta });
  if (flushTimer !== null) window.clearTimeout(flushTimer);
  flushTimer = window.setTimeout(() => {
    void flush();
  }, 320);
}

export async function flush(): Promise<void> {
  if (flushing || pending.size === 0) return;
  flushing = true;
  if (flushTimer !== null) {
    window.clearTimeout(flushTimer);
    flushTimer = null;
  }
  const batch = [...pending.values()];
  pending.clear();
  try {
    const byDate = new Map<string, Partial<Record<DhikrId, number>>>();
    for (const item of batch) {
      const per = byDate.get(item.date) ?? {};
      per[item.dhikrId] = (per[item.dhikrId] ?? 0) + item.delta;
      byDate.set(item.date, per);
    }
    for (const [date, per] of byDate) await applyDayDelta(date, per);
  } finally {
    flushing = false;
    notify();
    if (pending.size > 0) void flush();
  }
}

export interface StatsData {
  days: DayRecord[];
  sessions: SessionRecord[];
}

export async function loadStats(): Promise<StatsData> {
  await flush();
  const [days, sessions] = await Promise.all([readAllDays(), readSessions()]);
  return { days, sessions };
}

export async function recordCompletedSession(record: SessionRecord): Promise<void> {
  await addSession(record);
  notify();
}

export async function wipeStats(): Promise<void> {
  pending.clear();
  await clearDatabase();
  notify();
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => {
    void flush();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void flush();
  });
}
