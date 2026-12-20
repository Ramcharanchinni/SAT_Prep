import { useEffect, type ReactNode } from 'react';
import { Confetti } from './components/Bits';
import { Icon } from './components/Icon';
import { useApp } from './store';
import { Login } from './screens/Login';
import { Onboarding } from './screens/Onboarding';
import { Home } from './screens/Home';
import { Course } from './screens/Course';
import { Courses } from './screens/Courses';
import { Subject } from './screens/Subject';
import { Lesson } from './screens/Lesson';
import { Vocab } from './screens/Vocab';
import { Session } from './screens/Session';
import { PracticeHub } from './screens/PracticeHub';
import { Tests } from './screens/Tests';
import { Mock } from './screens/Mock';
import { Progress } from './screens/Progress';
import { Settings } from './screens/Settings';
import type { Route } from './store';

const TABS: { name: Route['name']; label: string; icon: string; route: Route }[] = [
  { name: 'home', label: 'Home', icon: 'tent', route: { name: 'home' } },
  { name: 'courses', label: 'Courses', icon: 'mountain', route: { name: 'courses' } },
  { name: 'practice-hub', label: 'Practice', icon: 'pencil', route: { name: 'practice-hub' } },
  { name: 'tests', label: 'Tests', icon: 'stopwatch', route: { name: 'tests' } },
  { name: 'progress', label: 'Progress', icon: 'chart', route: { name: 'progress' } },
  { name: 'settings', label: 'Settings', icon: 'sliders', route: { name: 'settings' } },
];

export function App() {
  const { state, route, routeKey, go, server, account, needsSignIn } = useApp();
  // On a first visit nothing is known about the server yet. Wait for its answer instead of flashing the wrong screen.
  if (server === null && !account) return <Shell focus><div className="splash" role="status"><span className="brand-mark"><Icon name="mountain" size={28} /></span><b>SAT Ascend</b><span className="sr-only">Loading</span></div></Shell>;
  if (needsSignIn) return <Shell focus><Login /></Shell>;
  if (!state.profile) {
    if (route.name === 'session' && route.kind === 'diagnostic') return <Shell focus><Session kind="diagnostic" /></Shell>;
    return <Onboarding />;
  }
  const focus = route.name === 'session' || route.name === 'mock';
  let view;
  switch (route.name) {
    case 'home': view = <Home />; break;
    case 'courses': view = <Courses />; break;
    case 'subject': view = <Subject domainId={route.domainId} />; break;
    case 'course': view = <Course />; break;
    // Keyed by skill: a lesson opened from another lesson's address starts at its own first step.
    case 'lesson': view = <Lesson key={route.skillId} skillId={route.skillId} />; break;
    case 'vocab': view = <Vocab />; break;
    case 'practice-hub': view = <PracticeHub />; break;
    case 'session': view = <Session key={routeKey} kind={route.kind} skillId={route.skillId} stage={route.stage} domainId={route.domainId} />; break;
    case 'tests': view = <Tests />; break;
    case 'mock': view = <Mock key={routeKey} section={route.section} />; break;
    case 'progress': view = <Progress />; break;
    case 'settings': view = <Settings />; break;
  }
  const active = route.name === 'lesson' || route.name === 'subject' || route.name === 'course' || route.name === 'vocab' ? 'courses' : route.name;
  return (
    <Shell focus={focus}>
      {!focus && (
        <nav className="nav" aria-label="Main">
          <div className="brand"><span className="brand-mark"><Icon name="mountain" size={22} /></span><span>SAT Ascend</span></div>
          {TABS.map((t) => (
            <button key={t.name} className={`nav-item ${active === t.name ? 'active' : ''}`} onClick={() => go(t.route)} aria-current={active === t.name}>
              <span className="nav-icon"><Icon name={t.icon} size={22} /></span><span className="nav-label">{t.label}</span>
            </button>
          ))}
        </nav>
      )}
      <main className="main">{view}</main>
    </Shell>
  );
}

function Shell({ children, focus }: { children: ReactNode; focus?: boolean }) {
  return <div className={`shell ${focus ? 'focus' : ''}`}>{children}<CelebrationToast /></div>;
}

/** Shows one win at a time (stage unlocked, skill mastered, goal reached, badge earned). */
function CelebrationToast() {
  const { celebration, dismissCelebration } = useApp();
  useEffect(() => {
    if (!celebration) return;
    const t = setTimeout(dismissCelebration, 4500);
    return () => clearTimeout(t);
  }, [celebration, dismissCelebration]);
  if (!celebration) return null;
  return (
    <>
      {celebration.big && <Confetti key={celebration.id} />}
      <div className="toast" role="status" aria-live="polite" key={`t-${celebration.id}`}>
        <span className="toast-icon"><Icon name={celebration.icon} size={26} /></span>
        <div className="toast-text"><b>{celebration.title}</b><div className="small">{celebration.detail}</div></div>
        <button className="ghost small-btn" aria-label="Dismiss" onClick={dismissCelebration}><Icon name="cross" size={18} /></button>
      </div>
    </>
  );
}
