import { useState } from 'react';
import { useSummary } from '../stats/useStats';
import { DailyBars, DhikrBreakdown } from '../stats/Charts';
import { formatDay } from '../stats/dates';
import Icon from '../ui/Icon';
import type { Route } from '../ui/hooks';

export default function Stats({ go }: { go: (route: Route) => void }) {
  const { summary, loading } = useSummary();
  const [range, setRange] = useState<7 | 14 | 30>(7);
  const series = range === 7 ? summary.last7 : range === 14 ? summary.last14 : summary.last30;

  if (!loading && summary.lifetime === 0) {
    return (
      <div className="page">
        <div className="page-head">
          <div>
            <h1 className="page-title">الإحصائيات</h1>
            <p className="page-sub">كل عدّة تُحفظ على جهازك — لا شيء يُرسل لأي مكان.</p>
          </div>
        </div>
        <div className="card empty">
          <div className="empty-art">
            <Icon name="chart" size={64} />
          </div>
          <div className="empty-title">لسه مفيش بيانات</div>
          <p className="empty-text">
            أول ما تبدأ التسبيح، هيظهر هنا مجموع اليوم، والأسبوع، وإجمالي العمر، وتفصيل كل ذكر. مفيش أرقام
            تجريبية ولا بيانات وهمية.
          </p>
          <button className="btn btn-primary" onClick={() => go('home')}>
            ابدأ التسبيح
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="page-title">الإحصائيات</h1>
          <p className="page-sub">محفوظة على جهازك — تعمل بدون إنترنت.</p>
        </div>
        <button className="icon-btn" onClick={() => go('history')}>
          السجل الكامل
        </button>
      </div>

      <div className="stat-grid">
        <div className="stat-tile">
          <div className="stat-label">اليوم</div>
          <div className="stat-value num">{summary.today}</div>
        </div>
        <div className="stat-tile">
          <div className="stat-label">هذا الأسبوع</div>
          <div className="stat-value num">{summary.week}</div>
        </div>
        <div className="stat-tile">
          <div className="stat-label">إجمالي العمر</div>
          <div className="stat-value num">{summary.lifetime}</div>
        </div>
        <div className="stat-tile">
          <div className="stat-label">جلسات مكتملة</div>
          <div className="stat-value num">{summary.sessions}</div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 14 }}>
        <div className="card-head">
          <div>
            <div className="card-title">النشاط اليومي</div>
            <div className="card-sub num">
              {summary.streak} يوم متتابع · أفضل يوم {summary.best ? summary.best.total : 0}
            </div>
          </div>
          <div className="segmented" role="group" aria-label="مدة الرسم">
            {[7, 14, 30].map((value) => (
              <button
                key={value}
                className={`seg num ${range === value ? 'active' : ''}`}
                onClick={() => setRange(value as 7 | 14 | 30)}
                aria-pressed={range === value}
              >
                {value} يوم
              </button>
            ))}
          </div>
        </div>
        <DailyBars data={series} />
      </div>

      <div className="card">
        <div className="card-head">
          <div className="card-title">تفصيل الأذكار</div>
          <div className="card-sub num">إجمالي {summary.lifetime}</div>
        </div>
        <DhikrBreakdown totals={summary.perDhikr} />
      </div>

      <div className="card">
        <div className="card-head">
          <div className="card-title">أفضل يوم</div>
          <div className="card-sub">
            {summary.best ? formatDay(summary.best.date, true) : '—'}
          </div>
        </div>
        <div className="stat-value num">{summary.best ? summary.best.total : 0}</div>
        <p className="card-sub num" style={{ marginTop: 6 }}>
          {summary.daysWithData} يوم فيه ذكر مسجّل
        </p>
      </div>
    </div>
  );
}
