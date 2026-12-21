import { Suspense, lazy, useEffect, useState, type ReactNode } from 'react';
import { getDb } from '../data/db';
import { getProfile, hasProfile } from '../data/repositories';
import { setLanguage, t, useLanguage } from '../i18n';
import { Attribution, Notice, Toast } from './components';
import { GearEditor } from './gear/GearEditor';
import { GearPicker } from './gear/GearPicker';
import { GearView } from './gear/GearView';
import { GearIcon, MapIcon, ProfileIcon, SpotIcon, WeekendIcon } from './icons';
import { ProfileView } from './profile/ProfileView';
import { navigate, useRoute, type View } from './router';
import { SpotEditor } from './spots/SpotEditor';
import { SpotsView } from './spots/SpotsView';
import { BackupView } from './profile/BackupView';
import { SourcesView } from './profile/SourcesView';
import { CheckView } from './weekend/CheckView';
import { SettingsView } from './weekend/SettingsView';
import { SharedView } from './weekend/SharedView';
import { ShootView } from './weekend/ShootView';
import { WeekendView } from './weekend/WeekendView';

// The map (with Leaflet) is loaded only when opened.
const MapView = lazy(() => import('./map/MapView').then((m) => ({ default: m.MapView })));

const TABS: { view: View; key: string; icon: ReactNode; matches: View[] }[] = [
  { view: 'weekend', key: 'tab.weekend', icon: <WeekendIcon />, matches: ['weekend', 'settings', 'shoot', 'check'] },
  { view: 'map', key: 'tab.map', icon: <MapIcon />, matches: ['map'] },
  { view: 'spots', key: 'tab.spots', icon: <SpotIcon />, matches: ['spots', 'spot'] },
  { view: 'gear', key: 'tab.gear', icon: <GearIcon />, matches: ['gear', 'pick', 'body', 'lens'] },
  { view: 'profile', key: 'tab.profile', icon: <ProfileIcon />, matches: ['profile', 'backup', 'sources'] },
];

function isIosSafariTab(): boolean {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
  return ios && !standalone;
}

export function App() {
  const route = useRoute();
  useLanguage();
  const [ready, setReady] = useState(false);

  // Language from the profile; first start (no profile yet) → profile with a welcome note.
  useEffect(() => {
    const db = getDb();
    void Promise.all([getProfile(db), hasProfile(db)])
      .then(([profile, has]) => {
        // Someone opening a shared link has no profile yet: their browser's language.
        setLanguage(!has && route.view === 'shared' && navigator.language.startsWith('de') ? 'de' : profile.language);
        if (!has && route.view === 'weekend') navigate('profile', { welcome: '1' }, true);
      })
      .finally(() => setReady(true));
    // only on first render
  }, []);

  if (!ready) return null;

  const p = route.params;
  let content: ReactNode;
  switch (route.view) {
    case 'settings':
      content = <SettingsView />;
      break;
    case 'shoot':
      content = <ShootView key={p.id} id={p.id ?? ''} />;
      break;
    case 'check':
      content = <CheckView />;
      break;
    case 'shared':
      content = <SharedView />;
      break;
    case 'backup':
      content = <BackupView />;
      break;
    case 'sources':
      content = <SourcesView />;
      break;
    case 'map':
      content = (
        <Suspense fallback={<span className="small muted">{t('map.loading')}</span>}>
          <MapView />
        </Suspense>
      );
      break;
    case 'spots':
      content = <SpotsView tab={p.tab === 'picked' || p.tab === 'discover' ? p.tab : 'mine'} />;
      break;
    case 'spot':
      content = <SpotEditor key={p.id} id={p.id ?? ''} />;
      break;
    case 'gear':
      content = <GearView />;
      break;
    case 'pick':
      content = <GearPicker key={p.kind} kind={p.kind === 'lens' ? 'lens' : 'body'} />;
      break;
    case 'body':
    case 'lens':
      content = <GearEditor key={`${route.view}-${p.id ?? 'new'}`} kind={route.view} id={p.id} />;
      break;
    case 'profile':
      content = <ProfileView welcome={p.welcome === '1'} />;
      break;
    default:
      content = <WeekendView refresh={p.refresh === '1'} />;
  }

  return (
    <>
      <main className="app">
        {isIosSafariTab() && route.view !== 'shared' && <Notice tone="warn">{t('app.safariHint')}</Notice>}
        {content}
        <Attribution />
      </main>
      <nav className="tabbar" aria-label="Main navigation">
        <div className="tabbar-inner">
          {TABS.map((tab) => (
            <button key={tab.view} type="button" aria-current={tab.matches.includes(route.view) ? 'page' : undefined} onClick={() => navigate(tab.view)}>
              {tab.icon}
              {t(tab.key)}
            </button>
          ))}
        </div>
      </nav>
      <Toast />
    </>
  );
}
