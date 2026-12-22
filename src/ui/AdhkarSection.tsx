import { useEffect, useRef, useState } from 'react';
import { audioEngine } from '../audio/engine';
import { ADHKAR_TRACKS, type AdhkarTrack } from '../data/adhkarAudio';
import Icon from './Icon';

const fmt = (seconds: number) => {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};

/**
 * Morning and evening adhkar with their recorded recitation. It lives inside the
 * adhkar section, owns a single audio element (so only one recitation plays at a
 * time) and never touches the counter: leaving the page pauses the audio and the
 * counter comes back exactly as it was.
 */
export default function AdhkarSection() {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [activeId, setActiveId] = useState<AdhkarTrack['id'] | null>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [length, setLength] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = audio.current;
    if (!el) return;
    const onTime = () => setTime(el.currentTime);
    const onMeta = () => setLength(el.duration || 0);
    const onPlay = () => {
      setPlaying(true);
      // the background sound keeps playing, held low under the reciter
      audioEngine.holdForRecitation();
    };
    const onPause = () => {
      setPlaying(false);
      audioEngine.releaseRecitation();
    };
    const onEnd = () => {
      setPlaying(false);
      setTime(0);
      el.currentTime = 0;
      audioEngine.releaseRecitation();
    };
    const onError = () => setFailed(true);
    el.addEventListener('timeupdate', onTime);
    el.addEventListener('loadedmetadata', onMeta);
    el.addEventListener('durationchange', onMeta);
    el.addEventListener('play', onPlay);
    el.addEventListener('pause', onPause);
    el.addEventListener('ended', onEnd);
    el.addEventListener('error', onError);
    return () => {
      el.removeEventListener('timeupdate', onTime);
      el.removeEventListener('loadedmetadata', onMeta);
      el.removeEventListener('durationchange', onMeta);
      el.removeEventListener('play', onPlay);
      el.removeEventListener('pause', onPause);
      el.removeEventListener('ended', onEnd);
      el.removeEventListener('error', onError);
    };
  }, []);

  // leaving the section stops the recitation; the counter is untouched
  useEffect(() => {
    return () => {
      const el = audio.current;
      if (el) el.pause();
      audioEngine.releaseRecitation();
    };
  }, []);

  const toggle = (track: AdhkarTrack) => {
    const el = audio.current;
    if (!el) return;
    if (activeId !== track.id) {
      el.src = import.meta.env.BASE_URL + track.src.replace(/^\//, '');
      el.currentTime = 0;
      setActiveId(track.id);
      setTime(0);
      setLength(track.duration);
      setFailed(false);
      void el.play();
      return;
    }
    if (el.paused) void el.play();
    else el.pause();
  };

  const seek = (track: AdhkarTrack, value: number) => {
    const el = audio.current;
    if (!el || activeId !== track.id) return;
    el.currentTime = value;
    setTime(value);
  };

  return (
    <section className="adk-section" aria-labelledby="adk-title">
      <div className="adk-head">
        <div>
          <h2 className="adk-title" id="adk-title">
            أذكار الصباح والمساء
          </h2>
          <p className="adk-sub">مسجّلة بصوت الشيخ مشاري راشد العفاسي — تعمل من داخل التطبيق بدون إنترنت.</p>
        </div>
      </div>

      <div className="adk-list">
        {ADHKAR_TRACKS.map((track) => {
          const isActive = activeId === track.id;
          const total = isActive && length > 0 ? length : track.duration;
          const value = isActive ? Math.min(time, total) : 0;
          return (
            <div className={`adk-row ${isActive ? 'is-active' : ''}`} key={track.id}>
              <button
                className="adk-play"
                onClick={() => toggle(track)}
                aria-label={`${isActive && playing ? 'إيقاف' : 'تشغيل'} ${track.title}`}
              >
                <Icon name={isActive && playing ? 'pause' : 'play'} size={16} />
              </button>

              <div className="adk-meta">
                <div className="adk-name">
                  {track.title}
                  <span className="adk-reciter">{track.reciter}</span>
                </div>
                <input
                  className="adk-bar"
                  type="range"
                  min={0}
                  max={Math.max(1, Math.round(total))}
                  step={1}
                  value={Math.round(value)}
                  onChange={(event) => seek(track, Number(event.target.value))}
                  aria-label={`موضع ${track.title}`}
                  disabled={!isActive}
                />
              </div>

              <span className="adk-time num">
                {fmt(value)} / {fmt(total)}
              </span>
            </div>
          );
        })}
      </div>

      {failed ? <p className="adk-error">تعذّر تشغيل التسجيل — تأكد من الاتصال أو أعد فتح التطبيق.</p> : null}

      <audio ref={audio} preload="none" playsInline />
    </section>
  );
}
