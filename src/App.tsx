import { useEffect, useRef } from 'react';
import { audioEngine } from './audio/engine';
import { SessionProvider } from './counter/SessionProvider';
import DhikrSelect from './pages/DhikrSelect';
import History from './pages/History';
import Home from './pages/Home';
import SettingsPage from './pages/Settings';
import Stats from './pages/Stats';
import InstallBanner from './ui/InstallBanner';
import Layout from './ui/Layout';
import Splash from './ui/Splash';
import { SettingsProvider } from './ui/SettingsProvider';
import { useRoute } from './ui/hooks';
import { useSettings } from './ui/SettingsProvider';

function Shell() {
  const { route, go } = useRoute();
  const { settings } = useSettings();
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  useEffect(() => {
    const unlock = () => {
      audioEngine.unlock();
      audioEngine.preload(settingsRef.current.voiceSetId, settingsRef.current.ambientTrackId);
      // browsers only allow sound after a gesture: this is where the background sound may begin
      audioEngine.setAmbient(settingsRef.current.ambientEnabled, settingsRef.current.ambientTrackId);
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  useEffect(() => {
    const handler = () => audioEngine.handleVisibility(document.hidden);
    document.addEventListener('visibilitychange', handler);
    return () => document.removeEventListener('visibilitychange', handler);
  }, []);

  return (
    <>
      <Splash />
      <Layout route={route} go={go}>
        {route === 'home' ? <Home go={go} /> : null}
        {route === 'dhikr' ? <DhikrSelect go={go} /> : null}
        {route === 'stats' ? <Stats go={go} /> : null}
        {route === 'history' ? <History go={go} /> : null}
        {route === 'settings' ? <SettingsPage /> : null}
      </Layout>
      <InstallBanner />
    </>
  );
}

export default function App() {
  return (
    <SettingsProvider>
      <SessionProvider>
        <Shell />
      </SessionProvider>
    </SettingsProvider>
  );
}
