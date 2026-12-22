import type { ReactNode } from 'react';
import Icon from './Icon';
import { useOnline, useStandalone, type Route } from './hooks';
import { asset } from '../lib/base';

const NAV: { route: Route; label: string; icon: 'home' | 'beads' | 'chart' | 'settings' }[] = [
  { route: 'home', label: 'الرئيسية', icon: 'home' },
  { route: 'dhikr', label: 'الأذكار', icon: 'beads' },
  { route: 'stats', label: 'الإحصائيات', icon: 'chart' },
  { route: 'settings', label: 'الإعدادات', icon: 'settings' },
];

export default function Layout({
  route,
  go,
  children,
}: {
  route: Route;
  go: (route: Route) => void;
  children: ReactNode;
}) {
  const online = useOnline();
  const standalone = useStandalone();
  const activeTab = route === 'history' ? 'stats' : route;

  return (
    <div className="app">
      <div className="app-bg" />
      <div className="pattern" />

      <header className={`header${route === 'home' ? ' is-home' : ''}`}>
        <button className="brand" onClick={() => go('home')} aria-label="أثر — الرئيسية">
          <img className="brand-mark" src={asset('/icons/icon-192.png')} alt="" />
          <span>
            <span className="brand-name">أثر</span>
            <span className="brand-sub" style={{ display: 'block' }}>
              ذكرٌ هادئ
            </span>
          </span>
        </button>
        <div className="header-spacer" />
        <nav className="nav" aria-label="التنقل">
          {NAV.map((item) => (
            <button
              key={item.route}
              className={`nav-link ${activeTab === item.route ? 'active' : ''}`}
              onClick={() => go(item.route)}
              aria-current={activeTab === item.route ? 'page' : undefined}
            >
              {item.label}
            </button>
          ))}
        </nav>
        {!online || standalone ? (
          <span className={`offline-pill ${online ? '' : 'off'}`} title={online ? 'مثبَّت' : 'بدون اتصال'}>
            <span className="dot" />
            {online ? 'مثبَّت' : 'بدون اتصال'}
          </span>
        ) : null}
      </header>

      <main className="main">{children}</main>

      <nav className="tabbar" aria-label="التنقل">
        {NAV.map((item) => (
          <button
            key={item.route}
            className={`tab ${activeTab === item.route ? 'active' : ''}`}
            onClick={() => go(item.route)}
            aria-current={activeTab === item.route ? 'page' : undefined}
          >
            <span className="tab-dot" />
            <Icon name={item.icon} size={24} />
            <span className="tab-label">{item.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
