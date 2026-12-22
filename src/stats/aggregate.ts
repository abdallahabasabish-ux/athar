import { DHIKR_IDS, type DhikrId } from '../data/dhikr';
import type { DayRecord, SessionRecord } from '../storage/db';
import { addDays, dayKey, diffDays, weekStartKey } from './dates';

export interface DayPoint {
  date: string;
  total: number;
  per: Partial<Record<DhikrId, number>>;
}

export interface WeekBlock {
  start: string;
  end: string;
  total: number;
  days: DayPoint[];
}

export interface Summary {
  lifetime: number;
  today: number;
  week: number;
  todayPer: Partial<Record<DhikrId, number>>;
  perDhikr: Record<DhikrId, number>;
  last7: DayPoint[];
  last14: DayPoint[];
  last30: DayPoint[];
  weeks: WeekBlock[];
  sessions: number;
  streak: number;
  best: DayPoint | null;
  daysWithData: number;
}

function emptyPoint(date: string): DayPoint {
  return { date, total: 0, per: {} };
}

function toPoint(record: DayRecord | undefined, date: string): DayPoint {
  if (!record) return emptyPoint(date);
  return { date, total: record.total, per: record.per };
}

function rangeSeries(map: Map<string, DayRecord>, endKey: string, length: number): DayPoint[] {
  const out: DayPoint[] = [];
  for (let i = length - 1; i >= 0; i -= 1) {
    const key = addDays(endKey, -i);
    out.push(toPoint(map.get(key), key));
  }
  return out;
}

export function buildSummary(
  days: DayRecord[],
  sessions: SessionRecord[],
  today: string = dayKey(),
): Summary {
  const map = new Map(days.map((d) => [d.date, d] as const));

  const perDhikr = Object.fromEntries(DHIKR_IDS.map((id) => [id, 0])) as Record<DhikrId, number>;
  let lifetime = 0;
  let daysWithData = 0;
  for (const day of days) {
    lifetime += day.total;
    if (day.total > 0) daysWithData += 1;
    for (const id of DHIKR_IDS) perDhikr[id] += day.per[id] ?? 0;
  }

  const last7 = rangeSeries(map, today, 7);
  const last14 = rangeSeries(map, today, 14);
  const last30 = rangeSeries(map, today, 30);

  const weekStart = weekStartKey(today);
  const weekDays = rangeSeries(map, addDays(weekStart, 6), 7);
  const week = weekDays.reduce((sum, d) => sum + d.total, 0);

  // Full history grouped into Monday-first weeks, most recent first.
  const weekMap = new Map<string, DayPoint[]>();
  for (const day of days) {
    const start = weekStartKey(day.date);
    const list = weekMap.get(start) ?? [];
    list.push(toPoint(day, day.date));
    weekMap.set(start, list);
  }
  const weeks: WeekBlock[] = [...weekMap.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([start, list]) => {
      const filled: DayPoint[] = [];
      for (let i = 0; i < 7; i += 1) {
        const key = addDays(start, i);
        filled.push(list.find((d) => d.date === key) ?? emptyPoint(key));
      }
      return {
        start,
        end: addDays(start, 6),
        total: filled.reduce((sum, d) => sum + d.total, 0),
        days: filled,
      };
    });

  let streak = 0;
  let cursor = today;
  if ((map.get(today)?.total ?? 0) === 0) cursor = addDays(today, -1);
  while ((map.get(cursor)?.total ?? 0) > 0) {
    streak += 1;
    cursor = addDays(cursor, -1);
    if (diffDays(today, cursor) > 3650) break;
  }

  let best: DayPoint | null = null;
  for (const day of days) {
    if (!best || day.total > best.total) best = toPoint(day, day.date);
  }

  return {
    lifetime,
    today: map.get(today)?.total ?? 0,
    week,
    todayPer: map.get(today)?.per ?? {},
    perDhikr,
    last7,
    last14,
    last30,
    weeks,
    sessions: sessions.length,
    streak,
    best,
    daysWithData,
  };
}

export const EMPTY_SUMMARY: Summary = buildSummary([], []);
