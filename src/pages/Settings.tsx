import { useState, useSyncExternalStore } from 'react';
import { AMBIENT_TRACKS, VOICE_SETS, ambientTrackById } from '../audio/manifest';
import { audioEngine } from '../audio/engine';
import { probeAudio, type ProbeResult } from '../audio/probe';
import { useTasbeeh } from '../counter/SessionProvider';
import { dhikrById } from '../data/dhikr';
import { wipeStats } from '../storage/statsRepo';
import { clearSettings } from '../storage/settings';
import Icon from '../ui/Icon';
import Modal from '../ui/Modal';
import { useSettings } from '../ui/SettingsProvider';
import { quality, TIER_LABELS } from '../three/quality';
import { useOnline, useStandalone } from '../ui/hooks';
import { Row, Segmented, Slider, Switch } from '../ui/Controls';

export default function Settings() {
  const { settings, update, resetSettings } = useSettings();
  const { active } = useTasbeeh();
  const audio = useSyncExternalStore(audioEngine.subscribe, audioEngine.getSnapshot);
  const tier = useSyncExternalStore(quality.subscribe, quality.get, quality.get);
  const online = useOnline();
  const standalone = useStandalone();
  const [confirmReset, setConfirmReset] = useState(false);
  const [probe, setProbe] = useState<ProbeResult | null>(null);
  const [probing, setProbing] = useState(false);

  const voice = VOICE_SETS.find((v) => v.id === settings.voiceSetId) ?? VOICE_SETS[0];
  const ambient = ambientTrackById(settings.ambientTrackId);
  const dhikr = dhikrById(active);

  const runProbe = async () => {
    setProbing(true);
    try {
      setProbe(await probeAudio());
    } finally {
      setProbing(false);
    }
  };

  const replay = () => {
    audioEngine.unlock();
    audioEngine.playDhikr(active, settings.voiceSetId);
  };

  const resetEverything = async () => {
    await wipeStats();
    clearSettings();
    try {
      localStorage.removeItem('tasbeeh.session.v1');
    } catch {
      /* ignore */
    }
    resetSettings();
    window.location.reload();
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="page-title">الإعدادات</h1>
          <p className="page-sub">كل شيء يُحفظ على جهازك فقط.</p>
        </div>
      </div>

      <section className="section">
        <div className="section-title">الصوت</div>
        <Row label="تشغيل الصوت" description="صوت الذكر عند كل ضغطة">
          <Switch checked={settings.sound} onChange={(value) => update({ sound: value })} label="تشغيل الصوت" />
        </Row>
        <Row label="مستوى صوت الذكر" stacked>
          <Slider
            value={settings.volume}
            onChange={(value) => update({ volume: value })}
            label="مستوى صوت الذكر"
            disabled={!settings.sound}
          />
        </Row>
        <Row label="الصوت" description={voice.note} stacked>
          <select
            className="select"
            value={settings.voiceSetId}
            onChange={(event) => update({ voiceSetId: event.target.value })}
            aria-label="اختيار الصوت"
          >
            {VOICE_SETS.map((option) => (
              <option key={option.id} value={option.id} disabled={Object.keys(option.tracks).length === 0}>
                {option.label}
              </option>
            ))}
          </select>
          <div className="row-control" style={{ justifyContent: 'space-between' }}>
            <span className="licence">الترخيص: {voice.licence}</span>
            <button className="icon-btn" onClick={replay}>
              <Icon name="play" size={15} /> سماع {dhikr.text}
            </button>
          </div>
          {!audio.volumeSupported ? (
            <div className="note" style={{ padding: 0, borderTop: 'none' }}>
              <b>ملاحظة:</b> على iPhone مستوى الصوت بيتحكم فيه زرار الجهاز، ومستوى التطبيق مش بيتأثر.
            </div>
          ) : null}
          {audio.lastError ? (
            <div className="note" style={{ padding: 0, borderTop: 'none' }}>
              <b>آخر خطأ تشغيل:</b> {audio.lastError}
            </div>
          ) : null}
          {audio.missing.length > 0 ? (
            <div className="note" style={{ padding: 0, borderTop: 'none' }}>
              <b>تنبيه:</b> {audio.missing.length} من الأذكار ملفها غير موجود على الجهاز — العدّ والاهتزاز
              يعملان، والصوت يُتخطّى بهدوء.
            </div>
          ) : null}
        </Row>
        <Row
          label="اختبار الصوت على هذا الجهاز"
          description={
            probe
              ? probe.ok === probe.total
                ? `كل الملفات تعمل (${probe.ok}/${probe.total}) · الصيغة: ${[...new Set(probe.formats)].join(' + ')} · AAC: ${probe.supported.aac ? 'مدعوم' : 'غير مدعوم'} · Ogg: ${probe.supported.opus ? 'مدعوم' : 'غير مدعوم'}`
                : `فشل ${probe.failed.length} من ${probe.total}: ${probe.failed.join(', ')} · AAC: ${probe.supported.aac ? 'مدعوم' : 'غير مدعوم'}`
              : 'يفكّ ترميز الملفات الخمسة والخلفية داخل هذا المتصفح ويقول لك أي ملف لا يعمل.'
          }
        >
          <button className="icon-btn" onClick={() => void runProbe()} disabled={probing}>
            <Icon name="play" size={15} /> {probing ? 'جارٍ الاختبار…' : 'اختبر'}
          </button>
        </Row>
        <Row
          label="جودة تلقائية"
          description={`تقيس سرعة الرسم أول ثانية وتنزل بمستوى واحد لو الجهاز بطيء. المستوى الحالي: ${TIER_LABELS[tier]} (${tier}).${
            probe ? ` · نتيجة اختبار الصوت: ${probe.ok}/${probe.total}` : ''
          }`}
        >
          <Switch
            checked={settings.autoQuality}
            onChange={(value) => {
              update({ autoQuality: value });
              quality.reset();
            }}
            label="جودة تلقائية"
          />
        </Row>
      </section>

      <section className="section">
        <div className="section-title">الخلفية</div>
        <Row
          label="خلفية هادئة"
          description={ambient.kind === 'generated' ? 'بِد هادئ بدون إيقاع — يُخفَض تلقائيًا تحت صوت الذكر' : 'مقطع نشيد'}
        >
          <Switch
            checked={settings.ambientEnabled}
            onChange={(value) => update({ ambientEnabled: value })}
            label="خلفية هادئة"
          />
        </Row>
        <Row label="مستوى الخلفية" stacked>
          <Slider
            value={settings.ambientVolume}
            onChange={(value) => update({ ambientVolume: value })}
            label="مستوى الخلفية"
            disabled={!settings.ambientEnabled}
          />
        </Row>
        <Row label="المقطع" description={ambient.note} stacked>
          <select
            className="select"
            value={settings.ambientTrackId}
            onChange={(event) => update({ ambientTrackId: event.target.value })}
            aria-label="اختيار مقطع الخلفية"
          >
            {AMBIENT_TRACKS.map((track) => (
              <option key={track.id} value={track.id} disabled={track.sources.length === 0}>
                {track.label}
              </option>
            ))}
          </select>
          <div className="licence">المصدر: {ambient.source} · الترخيص: {ambient.licence}</div>
          {!audio.ambientAvailable ? (
            <div className="note" style={{ padding: 0, borderTop: 'none' }}>
              <b>تنبيه:</b> مفيش مقطع خلفية متاح حاليًا، فالمفتاح متوقف فعليًا.
            </div>
          ) : null}
        </Row>
      </section>

      <section className="section">
        <div className="section-title">الاهتزاز والمظهر</div>
        <Row
          label="اهتزاز عند كل ضغطة"
          description="مش مدعوم على كل متصفحات iPhone — التطبيق بيتعامل مع ده بهدوء"
        >
          <Switch
            checked={settings.vibration}
            onChange={(value) => update({ vibration: value })}
            label="اهتزاز عند كل ضغطة"
          />
        </Row>
        <Row label="المظهر" stacked>
          <Segmented
            label="المظهر"
            value={settings.theme}
            onChange={(value) => update({ theme: value })}
            options={[
              { value: 'dark', label: 'داكن' },
              { value: 'light', label: 'فاتح' },
              { value: 'system', label: 'النظام' },
            ]}
          />
        </Row>
      </section>

      <section className="section">
        <div className="section-title">التطبيق</div>
        <Row
          label="حالة التثبيت"
          description={
            standalone
              ? 'التطبيق مفتوح كتطبيق مثبَّت.'
              : 'ثبّته من قائمة المتصفح (أو زر المشاركة على iPhone) ليعمل كتطبيق مستقل.'
          }
        >
          <span className={`offline-pill ${online ? '' : 'off'}`}>
            <span className="dot" />
            {online ? 'متصل' : 'بدون اتصال'}
          </span>
        </Row>
        <Row label="الأوفلاين" description="الصفحات والأذكار والأصوات تُخزَّن بعد أول فتح.">
          <span className="offline-pill">
            <span className="dot" />
            {navigator.serviceWorker ? 'مدعوم' : 'غير مدعوم'}
          </span>
        </Row>
      </section>

      <section className="section">
        <div className="section-title">البيانات</div>
        <Row
          label="مسح كل البيانات"
          description="الإحصائيات وعدّادات الجلسات والإعدادات — لا يمكن الرجوع بعد المسح"
        >
          <button className="btn btn-danger" onClick={() => setConfirmReset(true)}>
            مسح
          </button>
        </Row>
      </section>

      <div className="credit">
        <b>أثر</b> · الإصدار 1.0.0
        <br />
        تصميم وتطوير <b>عبدالله عباس</b>
        <br />
        الأصوات: {VOICE_SETS[0].source} — {VOICE_SETS[0].licence}
        <br />
        الخلفية: {AMBIENT_TRACKS[0].source}
      </div>

      {confirmReset ? (
        <Modal title="مسح كل البيانات؟" onClose={() => setConfirmReset(false)}>
          <p className="modal-body">
            هيتم مسح كل الأيام والجلسات والإعدادات من هذا الجهاز نهائيًا. مفيش نسخة على أي سيرفر.
          </p>
          <div className="modal-actions">
            <button className="btn btn-danger" onClick={() => void resetEverything()}>
              مسح نهائي
            </button>
            <button className="btn btn-ghost" onClick={() => setConfirmReset(false)}>
              إلغاء
            </button>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
