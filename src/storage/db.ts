import type { DhikrId } from '../data/dhikr';

export interface DayRecord {
  /** Local calendar day, YYYY-MM-DD. */
  date: string;
  total: number;
  per: Partial<Record<DhikrId, number>>;
}

export interface SessionRecord {
  id?: number;
  dhikrId: DhikrId;
  target: number;
  count: number;
  completedAt: number;
}

const DB_NAME = 'tasbeeh-noor';
const DB_VERSION = 1;
const DAYS = 'days';
const SESSIONS = 'sessions';

let dbPromise: Promise<IDBDatabase | null> | null = null;

/** In-memory fallback so the app still counts when IndexedDB is blocked. */
const memoryDays = new Map<string, DayRecord>();
const memorySessions: SessionRecord[] = [];
let memoryMode = false;

function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      memoryMode = true;
      resolve(null);
      return;
    }
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(DB_NAME, DB_VERSION);
    } catch {
      memoryMode = true;
      resolve(null);
      return;
    }
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(DAYS)) db.createObjectStore(DAYS, { keyPath: 'date' });
      if (!db.objectStoreNames.contains(SESSIONS)) {
        const store = db.createObjectStore(SESSIONS, { keyPath: 'id', autoIncrement: true });
        store.createIndex('completedAt', 'completedAt');
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      memoryMode = true;
      resolve(null);
    };
    request.onblocked = () => {
      memoryMode = true;
      resolve(null);
    };
  });
  return dbPromise;
}

function wrap<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function isPersistent(): boolean {
  return !memoryMode;
}

export async function readAllDays(): Promise<DayRecord[]> {
  const db = await openDb();
  if (!db) return [...memoryDays.values()].sort((a, b) => a.date.localeCompare(b.date));
  const tx = db.transaction(DAYS, 'readonly');
  const rows = await wrap(tx.objectStore(DAYS).getAll() as IDBRequest<DayRecord[]>);
  return rows.sort((a, b) => a.date.localeCompare(b.date));
}

export async function applyDayDelta(
  date: string,
  per: Partial<Record<DhikrId, number>>,
): Promise<DayRecord> {
  const db = await openDb();
  if (!db) {
    const current = memoryDays.get(date) ?? { date, total: 0, per: {} };
    const next = mergeDay(current, per);
    memoryDays.set(date, next);
    return next;
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DAYS, 'readwrite');
    const store = tx.objectStore(DAYS);
    const get = store.get(date) as IDBRequest<DayRecord | undefined>;
    let updated: DayRecord = { date, total: 0, per: {} };
    get.onsuccess = () => {
      updated = mergeDay(get.result ?? { date, total: 0, per: {} }, per);
      store.put(updated);
    };
    get.onerror = () => reject(get.error);
    tx.oncomplete = () => resolve(updated);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

function mergeDay(base: DayRecord, per: Partial<Record<DhikrId, number>>): DayRecord {
  const nextPer: Partial<Record<DhikrId, number>> = { ...base.per };
  let total = 0;
  for (const [key, value] of Object.entries(per) as [DhikrId, number][]) {
    const current = nextPer[key] ?? 0;
    nextPer[key] = Math.max(0, current + value);
  }
  for (const value of Object.values(nextPer)) total += value ?? 0;
  return { date: base.date, total, per: nextPer };
}

export async function addSession(record: SessionRecord): Promise<void> {
  const db = await openDb();
  if (!db) {
    memorySessions.push(record);
    return;
  }
  const tx = db.transaction(SESSIONS, 'readwrite');
  tx.objectStore(SESSIONS).add(record);
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function readSessions(limit = 500): Promise<SessionRecord[]> {
  const db = await openDb();
  if (!db) return [...memorySessions].sort((a, b) => b.completedAt - a.completedAt).slice(0, limit);
  const tx = db.transaction(SESSIONS, 'readonly');
  const rows = await wrap(tx.objectStore(SESSIONS).getAll() as IDBRequest<SessionRecord[]>);
  return rows.sort((a, b) => b.completedAt - a.completedAt).slice(0, limit);
}

export async function clearDatabase(): Promise<void> {
  memoryDays.clear();
  memorySessions.length = 0;
  const db = await openDb();
  if (!db) return;
  const tx = db.transaction([DAYS, SESSIONS], 'readwrite');
  tx.objectStore(DAYS).clear();
  tx.objectStore(SESSIONS).clear();
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
