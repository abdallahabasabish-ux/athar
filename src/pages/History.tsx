import { useSummary } from '../stats/useStats';
import { DHIKR, dhikrById } from '../data/dhikr';
import { formatDay, isToday, weekdayName } from '../stats/dates';
import Icon from '../ui/Icon';
import type { Route } from '../ui/hooks';

export default function History({ go }: { go: (route: Route) => void }) {
  const { summary, loading } = useSummary();

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="page-title">السجل</h1>
          <p className="page-sub">ملخّص يومي وأسبوعي — كل رقم مسجَّل فعليًا على جهازك.</p>
        </div>
        <button className="icon-btn" onClick={() => go('stats')}>
          رجوع للإحصائيات
        </button>
      </div>

      {!loading && summary.weeks.length === 0 ? (
        <div className="card empty">
          <div className="empty-art">
            <Icon name="beads" size={64} />
          </div>
          <div className="empty-title">السجل فاضي</div>
          <p className="empty-text">لسه مفيش أي يوم فيه ذكر. ابدأ من الرئيسية وأول ما تعدّ هيتسجل هنا تلقائيًا.</p>
          <button className="btn btn-primary" onClick={() => go('home')}>
            ابدأ التسبيح
          </button>
        </div>
      ) : (
        summary.weeks.map((week) => (
          <div className="week" key={week.start}>
            <div className="week-head">
              <div className="week-range">
                {formatDay(week.start)} — {formatDay(week.end, true)}
              </div>
              <div className="week-total num">{week.total} ذكر</div>
            </div>
            {week.days.map((day) => {
              const hasData = day.total > 0;
              return (
                <details className="day" key={day.date}>
                  <summary>
                    <span className="day-date">
                      <span className="day-dow">{weekdayName(day.date)}</span>
                      <span>{formatDay(day.date)}</span>
                      {isToday(day.date) ? (
                        <span className="rate-chip">اليوم</span>
                      ) : null}
                    </span>
                    <span className={`day-total num ${hasData ? '' : 'zero'}`}>
                      {hasData ? `${day.total} ذكر` : 'لا شيء'}
                    </span>
                  </summary>
                  <div className="day-body">
                    {hasData ? (
                      DHIKR.filter((dhikr) => (day.per[dhikr.id] ?? 0) > 0).map((dhikr) => (
                        <div className="day-dhikr" key={dhikr.id}>
                          <span className="dname">{dhikrById(dhikr.id).text}</span>
                          <span className="dcount num">{day.per[dhikr.id]}</span>
                        </div>
                      ))
                    ) : (
                      <div className="day-dhikr">
                        <span className="dname" style={{ fontSize: 13 }}>
                          لا يوجد ذكر مسجّل في هذا اليوم
                        </span>
                      </div>
                    )}
                  </div>
                </details>
              );
            })}
          </div>
        ))
      )}
    </div>
  );
}
