// The whole site: a small router over the address bar's hash, plus the two things the browser
// remembers (the test in progress and the past scores).
import { useCallback, useEffect, useState } from 'react';
import { Shell } from './components/ui';
import { DIAGNOSTIC, testById } from './data/diagnostic';
import { grade, start, type Attempt, type Session } from './lib/session';
import { addAttempt, clearHistory, loadHistory, loadSession, saveSession } from './lib/storage';
import { SECTION_ORDER, type SectionId } from './lib/types';
import { ScoreCalculator } from './pages/Calculator';
import { Drills } from './pages/Drills';
import { Landing } from './pages/Landing';
import { Results } from './pages/Results';
import { Test } from './pages/Test';

const readRoute = () => (typeof window === 'undefined' ? '' : window.location.hash.replace(/^#\/?/, ''));

export function App() {
  const [route, setRoute] = useState(readRoute);
  const [session, setSession] = useState<Session | null>(() => loadSession());
  const [history, setHistory] = useState<Attempt[]>(() => loadHistory());
  const test = DIAGNOSTIC;

  useEffect(() => {
    const onHash = () => { setRoute(readRoute()); window.scrollTo({ top: 0 }); };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  const go = useCallback((hash: string) => { window.location.hash = hash; }, []);

  // The sitting is written to the browser on every change, so a refresh loses nothing.
  useEffect(() => { saveSession(session); }, [session]);

  // When the last section is handed in: mark the test, keep the result, and show the report.
  useEffect(() => {
    if (session?.phase !== 'done') return;
    const sat = testById(session.testId);
    if (sat) {
      const attempt = grade(sat, session);
      setHistory(addAttempt(attempt));
      go(`#/results/${attempt.id}`);
    }
    setSession(null);
  }, [session, go]);

  const update = useCallback((change: (s: Session) => Session) => setSession((s) => (s ? change(s) : s)), []);
  const begin = (mode: Session['mode'], sections: SectionId[]) => {
    // Starting again throws away a sitting that is under way, so ask first.
    if (session && !window.confirm('You have a test in progress. Starting a new one will discard it. Start a new one?')) return;
    setSession(start(test, mode, sections));
    go('#/test');
  };
  const quit = () => { setSession(null); go('#/'); };

  if (route === 'test' && session) {
    const sat = testById(session.testId);
    if (sat) return <Test test={sat} session={session} update={update} quit={quit} />;
  }

  let page;
  if (route === 'drills') page = <Drills test={test} onStart={(sections) => begin('drill', sections)} />;
  else if (route === 'calculator') page = <ScoreCalculator />;
  else if (route.startsWith('results')) {
    const id = route.split('/')[1];
    const attempt = id ? history.find((a) => a.id === id) : history[0];
    page = <Results key={attempt?.id} attempt={attempt} test={attempt ? testById(attempt.testId) : undefined} history={history} onClear={() => { clearHistory(); setHistory([]); }} onStartFull={() => begin('full', SECTION_ORDER)} />;
  } else page = <Landing test={test} session={session} history={history} onStartFull={() => begin('full', SECTION_ORDER)} onResume={() => go('#/test')} />;

  return <Shell route={route}>{page}</Shell>;
}
