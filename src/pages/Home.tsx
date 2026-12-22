import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { audioEngine } from '../audio/engine';
import { useTasbeeh } from '../counter/SessionProvider';
import { DHIKR, TARGET_PRESETS, dhikrById } from '../data/dhikr';
import { useSummary } from '../stats/useStats';
import ProgressRing from '../ui/ProgressRing';
import Icon from '../ui/Icon';
import Modal from '../ui/Modal';
import { useSettings } from '../ui/SettingsProvider';
import { useReducedMotion, type Route } from '../ui/hooks';
import SphereStage from '../three/SphereStage';

export default function Home({ go }: { go: (route: Route) => void }) {
  const {
    active,
    count,
    target,
    progress,
    rate,
    tap,
    undo,
    reset,
    startNewSession,
    setActive,
    setTarget,
    canUndo,
    completion,
    dismissCompletion,
  } = useTasbeeh();
  const { settings, update } = useSettings();
  const { summary } = useSummary();
  const reduced = useReducedMotion();
  const audio = useSyncExternalStore(audioEngine.subscribe, audioEngine.getSnapshot);

  const [milestone, setMilestone] = useState(0);
  const [confirmReset, setConfirmReset] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [customValue, setCustomValue] = useState('');

  const dhikr = dhikrById(active);
  const voiceMissing = audio.missing.includes(active);

  useEffect(() => {
    if (completion) setMilestone((value) => value + 1);
  }, [completion]);

  // The hint under the counter promises "مسافة أو Enter من الكيبورد". The keys only
  // worked while the sphere button itself had focus, so from a fresh page they did
  // nothing. This binds them to the whole page, and steps aside for form fields,
  // focused buttons (which handle their own Space/Enter) and open dialogs.
  const tapRef = useRef(tap);
  tapRef.current = tap;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== ' ' && event.key !== 'Enter') return;
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      const el = document.activeElement as HTMLElement | null;
      const tag = el?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON') return;
      if (el?.isContentEditable) return;
      if (document.querySelector('[role="dialog"], .completion')) return;
      event.preventDefault();
      tapRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Pull the ball up: it follows the finger, and one completed pull counts once.
  // A pull never counts twice (the click that follows a drag is ignored), and a plain
  // tap or keyboard press still counts exactly once.
  const PULL_RANGE = 120; // finger travel that reads as a full pull
  const PULL_COUNT_AT = 44; // travel needed for the pull to count
  const [pull, setPull] = useState(0);
  const drag = useRef({ active: false, startY: 0, lift: 0, moved: false });

  const handlePointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    drag.current = { active: true, startY: event.clientY, lift: 0, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const handlePointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const state = drag.current;
    if (!state.active) return;
    const lift = Math.max(0, Math.min(PULL_RANGE, state.startY - event.clientY));
    state.lift = lift;
    if (lift > 6) state.moved = true;
    setPull(lift / PULL_RANGE);
  };
  const handlePointerUp = () => {
    const state = drag.current;
    if (!state.active) return;
    state.active = false;
    if (state.moved && state.lift >= PULL_COUNT_AT) tap();
    setPull(0);
  };
  const handleClick = (event: ReactMouseEvent<HTMLButtonElement>) => {
    // pointer gestures are already handled on release; keyboard activation has detail 0
    if (event.detail !== 0 && drag.current.moved) return;
    tap();
  };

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
      <section className="hero">
        <button className="dhikr-pill" onClick={() => go('dhikr')} aria-label="تغيير الذكر">
          <span className="dhikr-text">{dhikr.text}</span>
          <Icon name="chevron" size={16} />
        </button>

        <div className="stage">
          <div className="stage-glow" />
          <ProgressRing progress={progress} />
          <SphereStage tapSignal={count} milestone={milestone} reduced={reduced} pull={pull} />
          <button
            className="tap-target"
            onClick={handleClick}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            aria-label={`تسبيح ${dhikr.latin} — اضغط، أو اسحب الكرة لفوق، أو اضغط مفتاح المسافة`}
          />
          {count > 0 && !reduced ? <span className="pulse" key={count} /> : null}
        </div>

        <div className="counter-block">
          <div className="counter num" aria-live="polite" aria-atomic="true">
            {count}
          </div>
          <div className="counter-meta">
            <span className="num">الهدف {target}</span>
            <span aria-hidden="true">·</span>
            <span className="num">المتبقي {Math.max(0, target - count)}</span>
            {settings.speedRamp && rate > 1.03 ? (
              <span className="rate-chip num" title="سرعة القراءة تتبع سرعة ضغطك">
                <Icon name="play" size={11} /> {rate.toFixed(2)}×
              </span>
            ) : null}
          </div>
          <p className="hint">
            {voiceMissing && settings.sound
              ? 'لا يوجد تسجيل لهذا الذكر بعد — العدّ والاهتزاز يعملان.'
              : 'اضغط الكرة للتسبيح · مسافة أو Enter من الكيبورد'}
          </p>
        </div>

        <div className="quick-actions">
          <button className="icon-btn" onClick={undo} disabled={!canUndo}>
            <Icon name="undo" size={17} /> تراجع
          </button>
          <button className="icon-btn" onClick={() => setConfirmReset(true)} disabled={count === 0}>
            <Icon name="reset" size={17} /> تصفير
          </button>
          <button
            className={`icon-btn ${settings.sound ? 'gold' : ''}`}
            onClick={() => update({ sound: !settings.sound })}
            aria-pressed={settings.sound}
          >
            <Icon name={settings.sound ? 'sound' : 'mute'} size={17} />
            {settings.sound ? 'الصوت' : 'صامت'}
          </button>
          <button
            className={`icon-btn ${settings.ambientEnabled ? 'gold' : ''}`}
            onClick={() => update({ ambientEnabled: !settings.ambientEnabled })}
            aria-pressed={settings.ambientEnabled}
            aria-label={settings.ambientEnabled ? 'إيقاف صوت الخلفية' : 'تشغيل صوت الخلفية'}
          >
            <Icon name={settings.ambientEnabled ? 'cloud' : 'mute'} size={17} />
            {settings.ambientEnabled ? 'الخلفية' : 'بلا خلفية'}
          </button>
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
          <button className="chip" onClick={() => setCustomOpen(true)}>
            مخصص
          </button>
        </div>

        <div className="today-row">
          <span>
            اليوم <b className="num">{summary.today}</b>
          </span>
          <span>
            الإجمالي <b className="num">{summary.lifetime}</b>
          </span>
          <span>
            السلسلة <b className="num">{summary.streak}</b> يوم
          </span>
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
