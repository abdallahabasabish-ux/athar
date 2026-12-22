import { useTasbeeh } from '../counter/SessionProvider';
import { DHIKR } from '../data/dhikr';
import AdhkarSection from '../ui/AdhkarSection';
import Icon from '../ui/Icon';
import type { Route } from '../ui/hooks';

export default function DhikrSelect({ go }: { go: (route: Route) => void }) {
  const { active, setActive, counts, targets } = useTasbeeh();

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="page-title">الأذكار</h1>
          <p className="page-sub">خمسة أذكار، ولكل ذكر عدّاده الخاص — التبديل لا يمسح عدّ الذكر الآخر.</p>
        </div>
      </div>

      <AdhkarSection />

      <h2 className="dhikr-list-title">أذكار العدّاد</h2>

      <div className="dhikr-list">
        {DHIKR.map((dhikr) => {
          const isActive = dhikr.id === active;
          const count = counts[dhikr.id] ?? 0;
          const target = targets[dhikr.id] ?? 33;
          return (
            <button
              key={dhikr.id}
              className={`dhikr-card ${isActive ? 'active' : ''}`}
              onClick={() => {
                setActive(dhikr.id);
                go('home');
              }}
              aria-pressed={isActive}
            >
              <div className="dhikr-card-main">
                <div className="dhikr-card-text">{dhikr.text}</div>
                <div className="dhikr-card-desc">
                  {dhikr.meaning} · {dhikr.hint}
                </div>
              </div>
              <div className="dhikr-card-side">
                <span className="dhikr-count num">{count}</span>
                <span className="dhikr-count-label num">من {target}</span>
              </div>
              <span className="check" aria-hidden="true">
                <Icon name="check" size={15} />
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
