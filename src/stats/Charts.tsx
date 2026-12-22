import { DHIKR, type DhikrId } from '../data/dhikr';
import { weekdayShort } from './dates';
import type { DayPoint } from './aggregate';

const W = 340;
const H = 200;
const PAD_X = 10;
const PAD_TOP = 26;
const PAD_BOTTOM = 30;

export function DailyBars({ data, showWeekday = true }: { data: DayPoint[]; showWeekday?: boolean }) {
  const max = Math.max(1, ...data.map((d) => d.total));
  const innerW = W - PAD_X * 2;
  const chartH = H - PAD_TOP - PAD_BOTTOM;
  const slot = innerW / Math.max(1, data.length);
  const barW = Math.max(4, Math.min(30, slot * 0.58));
  const labelEvery = data.length > 14 ? 5 : data.length > 7 ? 2 : 1;

  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="رسم أعمدة لعدد الأذكار">
      <defs>
        <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f3dfa2" />
          <stop offset="55%" stopColor="#d4af37" />
          <stop offset="100%" stopColor="#9d7a20" />
        </linearGradient>
      </defs>
      <line className="grid-line" x1={PAD_X} y1={PAD_TOP + chartH} x2={W - PAD_X} y2={PAD_TOP + chartH} />
      {data.map((point, index) => {
        const x = PAD_X + index * slot + (slot - barW) / 2;
        const height = point.total === 0 ? 2 : Math.max(3, (point.total / max) * chartH);
        const y = PAD_TOP + chartH - height;
        return (
          <g key={point.date}>
            <rect
              x={x}
              y={y}
              width={barW}
              height={height}
              rx={Math.min(6, barW / 2)}
              className="bar-fill"
              opacity={point.total === 0 ? 0.25 : 0.95}
            >
              <title>{`${point.date}: ${point.total}`}</title>
            </rect>
            {data.length <= 7 && point.total > 0 ? (
              <text className="bar-value" x={x + barW / 2} y={y - 7} textAnchor="middle">
                {point.total}
              </text>
            ) : null}
            {showWeekday && index % labelEvery === 0 ? (
              <text
                className="bar-label"
                x={x + barW / 2}
                y={H - 10}
                textAnchor="middle"
              >
                {weekdayShort(point.date)}
              </text>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}

export function DhikrBreakdown({ totals }: { totals: Record<DhikrId, number> }) {
  const max = Math.max(1, ...Object.values(totals));
  return (
    <div className="breakdown">
      {DHIKR.map((dhikr) => {
        const value = totals[dhikr.id] ?? 0;
        return (
          <div className="breakdown-row" key={dhikr.id}>
            <div className="breakdown-top">
              <span className="breakdown-name">{dhikr.text}</span>
              <span className="breakdown-value num">{value}</span>
            </div>
            <div className="breakdown-track">
              <div
                className="breakdown-fill"
                style={{ width: `${Math.round((value / max) * 100)}%`, opacity: value === 0 ? 0 : 1 }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
