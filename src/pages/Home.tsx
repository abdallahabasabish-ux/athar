import { useState } from 'react';
import { useTasbeeh } from '../counter/SessionProvider';
import { DHIKR, TARGET_PRESETS, dhikrById } from '../data/dhikr';
import { useSummary } from '../stats/useStats';
import Icon from '../ui/Icon';
import Modal from '../ui/Modal';
import { useSettings } from '../ui/SettingsProvider';
import { useReducedMotion, type Route } from '../ui/hooks';
import SingleBead from '../beads/SingleBead';

export default function Home({ go }: { go: (route: Route) => void }) {
  const {
    active,
    count,
    target,
    undo,
    reset,
    startNewSession,
    setActive,
    setTarget,
    canUndo,
    completion,
    dismissCompletion,
    advance,
  } = useTasbeeh();
  const { settings, update } = useSettings();
  const { summary } = useSummary();
  const reduced = useReducedMotion();

  const [confirmReset, setConfirmReset] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [customValue, setCustomValue] = useState('');

  const dhikr = dhikrById(active);

  const applyCustom = () => {
    const value = Number(customValue);
    if (Number.isFinite(value) && value > 0) {
      setTarget(value);
      setCustomOpen(false);
      setCustomValue('');
    }
  };

  return (
    <div className="home">
      <section className="hero night">
        <div className="night-layer" aria-hidden="true">
          <svg className="moon" viewBox="0 0 100 100" aria-hidden="true">
            <defs>
              <mask id="moon-cut">
                <rect width="100" height="100" fill="#fff" />
                <circle cx="68" cy="38" r="38" fill="#000" />
              </mask>
              <radialGradient id="moon-grad" cx="38%" cy="34%" r="72%">
                <stop offset="0%" stopColor="#fffbe8" />
                <stop offset="55%" stopColor="#f3dfa4" />
                <stop offset="100%" stopColor="#d9b45c" />
              </radialGradient>
            </defs>
            <circle cx="50" cy="50" r="42" fill="url(#moon-grad)" mask="url(#moon-cut)" />
          </svg>
          <div className="stars" />
          <svg className="skyline" viewBox="0 0 800 260" preserveAspectRatio="none" aria-hidden="true">
            <g className="sky-far">
              <path d="M0 260 V196 h34 v-40 h8 v-12 l4 -8 4 8 v12 h8 v40 h44 v-56 q0 -14 10 -22 q-8 -10 -8 -20 q0 -12 12 -12 t12 12 q0 10 -8 20 q10 8 10 22 v56 h40 v-30 q40 -46 84 -46 t84 46 v30 h40 v-56 q0 -14 10 -22 q-8 -10 -8 -20 q0 -12 12 -12 t12 12 q0 10 -8 20 q10 8 10 22 v56 h44 v-40 h8 v-12 l4 -8 4 8 v12 h8 v40 h34 v-24 q34 -40 72 -40 t72 40 v24 h40 V260 Z" />
            </g>
            <g className="sky-near">
              <path d="M0 260 V214 h40 v-30 q0 -12 8 -18 q-6 -8 -6 -16 q0 -10 10 -10 t10 10 q0 8 -6 16 q8 6 8 18 v30 h30 v-18 q34 -40 74 -40 t74 40 v18 h36 v-44 q0 -12 9 -19 q-7 -9 -7 -18 q0 -11 11 -11 t11 11 q0 9 -7 18 q9 7 9 19 v44 h32 v-26 q38 -44 82 -44 t82 44 v26 h34 v-44 q0 -12 9 -19 q-7 -9 -7 -18 q0 -11 11 -11 t11 11 q0 9 -7 18 q9 7 9 19 v44 h36 v-18 q34 -40 74 -40 t74 40 v18 h30 v-30 q0 -12 8 -18 q-6 -8 -6 -16 q0 -10 10 -10 t10 10 q0 8 -6 16 q8 6 8 18 v30 h40 V260 Z" />
            </g>
            <g className="sky-rim">
              <path d="M108 170 q0 -30 36 -30 t36 30" />
              <path d="M300 150 q0 -34 44 -34 t44 34" />
              <path d="M590 156 q0 -30 38 -30 t38 30" />
            </g>
            <g className="sky-lights">
              <rect x="120" y="200" width="7" height="12" rx="3" />
              <rect x="152" y="200" width="7" height="12" rx="3" />
              <rect x="316" y="212" width="7" height="12" rx="3" />
              <rect x="366" y="212" width="7" height="12" rx="3" />
              <rect x="418" y="212" width="7" height="12" rx="3" />
              <rect x="468" y="212" width="7" height="12" rx="3" />
              <rect x="602" y="206" width="7" height="12" rx="3" />
              <rect x="650" y="206" width="7" height="12" rx="3" />
              <rect x="700" y="200" width="6" height="10" rx="3" />
              <rect x="40" y="204" width="6" height="10" rx="3" />
              <rect x="250" y="196" width="6" height="10" rx="3" />
              <rect x="540" y="196" width="6" height="10" rx="3" />
              <rect x="758" y="206" width="6" height="10" rx="3" />
            </g>
          </svg>
          <div className="floor" />
        </div>

        <header className="crest">
          <button className="crest-btn" onClick={() => go('settings')} aria-label="الإعدادات">
            <Icon name="settings" size={19} />
          </button>
          <div className="crest-title">
            <b>أثر</b>
            <span>ذكر يريح قلبك</span>
          </div>
          <button className="crest-btn" onClick={() => go('stats')} aria-label="إحصائياتي">
            <Icon name="chart" size={19} />
          </button>
        </header>

        <div className="medallion">
          <svg viewBox="0 0 200 200" className="medallion-ring" aria-hidden="true">
            <circle cx="100" cy="100" r="84" className="ring-track" />
            <circle
              cx="100"
              cy="100"
              r="84"
              className="ring-progress"
              style={{ strokeDasharray: `${Math.max(4, Math.min(1, count / target) * 527)} 527` }}
            />
          </svg>
          <div className="medallion-inner">
            <div className="medallion-count num" aria-live="polite" aria-atomic="true">
              {count}
            </div>
            <div className="medallion-target num">من {target}</div>
          </div>
        </div>

        <button className="dhikr-line" onClick={() => go('dhikr')} aria-label="تغيير الذكر">
          <span>{dhikr.text}</span>
        </button>

        <div className="stage">
          <div className="stage-glow" />
          <SingleBead count={count} reduced={reduced} onAdvance={advance} />
        </div>

        <div className="pills">
          <button className="pill" onClick={() => setConfirmReset(true)} disabled={count === 0}>
            <Icon name="reset" size={16} />
            <span>إعادة</span>
          </button>
          <button className="pill" onClick={() => setCustomOpen(true)}>
            <Icon name="sparkle" size={16} />
            <span>
              الهدف <b className="num">{target}</b>
            </span>
          </button>
          <button className="pill" onClick={undo} disabled={!canUndo}>
            <Icon name="undo" size={16} />
            <span>تراجع</span>
          </button>
          <button
            className={`pill ${settings.sound ? 'on' : ''}`}
            onClick={() => update({ sound: !settings.sound })}
            aria-pressed={settings.sound}
          >
            <Icon name={settings.sound ? 'sound' : 'mute'} size={16} />
            <span>{settings.sound ? 'الصوت' : 'صامت'}</span>
          </button>
        </div>

        <div className="stat-bar">
          <div className="stat">
            <b className="num">{summary.today}</b>
            <span>نشاط اليوم</span>
          </div>
          <div className="stat">
            <b className="num">{summary.lifetime}</b>
            <span>المجموع الكلي</span>
          </div>
          <div className="stat">
            <b className="num">{summary.streak}</b>
            <span>السلسلة</span>
          </div>
        </div>

        <div className="targets" role="group" aria-label="هدف الجلسة">
          {TARGET_PRESETS.map((preset) => (
            <button
              key={preset}
              className={`chip num ${target === preset ? 'active' : ''}`}
              onClick={() => setTarget(preset)}
              aria-pressed={target === preset}
            >
              {preset}
            </button>
          ))}
        </div>
      </section>

      <aside className="aside">
        <div className="aside-card">
          <div className="aside-title">لمحة اليوم</div>
          <div className="mini-stats">
            <div className="mini-stat">
              <b className="num">{summary.today}</b>
              <span>اليوم</span>
            </div>
            <div className="mini-stat">
              <b className="num">{summary.week}</b>
              <span>هذا الأسبوع</span>
            </div>
            <div className="mini-stat">
              <b className="num">{summary.lifetime}</b>
              <span>الإجمالي</span>
            </div>
          </div>
        </div>
        <div className="aside-card">
          <div className="aside-title">تبديل الذكر</div>
          <div className="quick-list">
            {DHIKR.map((item) => (
              <button
                key={item.id}
                className={`quick-item ${item.id === active ? 'active' : ''}`}
                onClick={() => setActive(item.id)}
              >
                <span className="qtext">{item.text}</span>
                <span className="qcount num">{summary.perDhikr[item.id]}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="aside-card">
          <div className="aside-title">فضل الذكر</div>
          <div className="virtue-text">{dhikr.text}</div>
          <p className="virtue-meaning">{dhikr.meaning}</p>
          <p className="virtue-hint">{dhikr.hint}</p>
        </div>
      </aside>

      <div className="home-footer">
        <div className="info-card">
          <h3>
            <Icon name="beads" size={17} /> كيف تستخدمه
          </h3>
          <p>اضغط الكرة أو مفتاح المسافة لكل تسبيحة. العدّاد يزيد واحدًا بالضبط، ولكل ذكر عدّاده وهدفه.</p>
        </div>
        <div className="info-card">
          <h3>
            <Icon name="offline" size={17} /> يعمل بدون إنترنت
          </h3>
          <p>بعد أول فتح تُخزَّن الصفحات والأصوات على جهازك، فيكمل التسبيح والإحصائيات بدون اتصال.</p>
        </div>
        <div className="info-card">
          <h3>
            <Icon name="chart" size={17} /> بياناتك عندك
          </h3>
          <p>كل الأرقام محفوظة محليًا في جهازك فقط، ولا تُرسل لأي سيرفر. تقدر تمسحها من الإعدادات.</p>
        </div>
      </div>

      {completion ? (
        <div className="completion" role="dialog" aria-modal="true" aria-label="اكتمل الهدف">
          <div className="completion-card">
            <div className="completion-mark">
              <Icon name="sparkle" size={56} />
            </div>
            <div className="completion-title">تمّت {completion.target} تسبيحة</div>
            <p className="completion-text">
              {dhikrById(completion.dhikrId).text} — تقبّل الله. تبدأ جلسة جديدة متى شئت.
            </p>
            <div className="modal-actions">
              <button
                className="btn btn-primary"
                onClick={() => {
                  dismissCompletion();
                  startNewSession();
                }}
              >
                جلسة جديدة
              </button>
              <button className="btn btn-ghost" onClick={dismissCompletion}>
                متابعة العدّ
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {confirmReset ? (
        <Modal title="تصفير العدّاد؟" onClose={() => setConfirmReset(false)}>
          <p className="modal-body">
            سيبدأ عدّ {dhikr.text} من صفر. الإحصائيات المسجّلة في الأيام السابقة تبقى كما هي.
          </p>
          <div className="modal-actions">
            <button
              className="btn btn-danger"
              onClick={() => {
                reset();
                setConfirmReset(false);
              }}
            >
              تصفير
            </button>
            <button className="btn btn-ghost" onClick={() => setConfirmReset(false)}>
              إلغاء
            </button>
          </div>
        </Modal>
      ) : null}

      {customOpen ? (
        <Modal title="هدف مخصص" onClose={() => setCustomOpen(false)}>
          <p className="modal-body">اكتب عدد التسبيحات الذي تريد الوصول إليه في هذه الجلسة.</p>
          <input
            className="select num"
            style={{ width: '100%', marginTop: 12, height: 46 }}
            type="number"
            min={1}
            max={100000}
            inputMode="numeric"
            value={customValue}
            onChange={(event) => setCustomValue(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') applyCustom();
            }}
            aria-label="الهدف المخصص"
          />
          <div className="modal-actions">
            <button className="btn btn-primary" onClick={applyCustom}>
              حفظ
            </button>
            <button className="btn btn-ghost" onClick={() => setCustomOpen(false)}>
              إلغاء
            </button>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
