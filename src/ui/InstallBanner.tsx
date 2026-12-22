import { useEffect, useState } from 'react';
import Icon from './Icon';
import { useSettings } from './SettingsProvider';
import { useStandalone } from './hooks';
import { asset } from '../lib/base';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export default function InstallBanner() {
  const { settings, update } = useSettings();
  const standalone = useStandalone();
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const handler = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as BeforeInstallPromptEvent);
      setVisible(true);
    };
    window.addEventListener('beforeinstallprompt', handler);
    const timer = window.setTimeout(() => {
      const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
      if (isIos) setVisible(true);
    }, 4000);
    return () => {
      window.removeEventListener('beforeinstallprompt', handler);
      window.clearTimeout(timer);
    };
  }, []);

  if (standalone || settings.installDismissed || !visible) return null;

  document.body.classList.add('has-install-banner');

  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);

  const install = async () => {
    if (promptEvent) {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice.outcome === 'accepted') setVisible(false);
    }
  };

  return (
    <div className="install-banner" role="dialog" aria-label="تثبيت التطبيق">
      <img className="install-icon" src={asset('/icons/icon-192.png')} alt="" />
      <div className="install-text">
        <b>ثبّت أثر على جهازك</b>
        {isIos && !promptEvent ? 'من زر المشاركة ← إضافة إلى الشاشة الرئيسية.' : 'يفتح بدون متصفح ويعمل بدون إنترنت.'}
        <div className="install-actions">
          {promptEvent ? (
            <button className="btn btn-primary" onClick={() => void install()}>
              تثبيت
            </button>
          ) : null}
          <button className="btn btn-ghost" onClick={() => update({ installDismissed: true })}>
            لاحقًا
          </button>
        </div>
      </div>
      <button
        className="install-close"
        aria-label="إغلاق"
        onClick={() => update({ installDismissed: true })}
      >
        <Icon name="close" size={18} />
      </button>
    </div>
  );
}
