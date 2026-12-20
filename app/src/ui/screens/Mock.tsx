import { useState } from 'react';
import { QUESTIONS } from '../../content';
import { arrangeAll, buildModule } from '../../core/adaptive';
import { recordTest } from '../../core/session';
import { ROUTING_THRESHOLD, scaleAdaptiveTest, sectionCeiling } from '../../core/scoring';
import type { Question } from '../../core/types';
import { QuestionPlayer, type PlayerResult } from '../components/QuestionPlayer';
import { useApp } from '../store';
import { Card } from '../components/Bits';
import { Results } from './Results';

// Mini adaptive section modeled on the digital SAT's two-stage design.
const PER_Q_SECONDS = { rw: 71, math: 95 }; // real test: 32 min / 27 Q and 35 min / 22 Q

export function Mock({ section }: { section: 'rw' | 'math' }) {
  const { update, go } = useApp();
  const [phase, setPhase] = useState<'intro' | 'm1' | 'm2' | 'done'>('intro');
  const [m1] = useState<Question[]>(() => arrangeAll(buildModule(section, 'm1', QUESTIONS, new Set())));
  const [m1Res, setM1Res] = useState<PlayerResult[]>([]);
  const [m2, setM2] = useState<Question[]>([]);
  const [route, setRoute] = useState<'easier' | 'harder'>('easier');
  const [all, setAll] = useState<PlayerResult[]>([]);
  const [scaled, setScaled] = useState(0);
  const name = section === 'rw' ? 'Reading & Writing' : 'Math';

  if (phase === 'intro') {
    return (
      <div className="page">
        <h1>Adaptive mini-test: {name}</h1>
        <Card>
          <p>This test works like the real digital SAT:</p>
          <ol>
            <li><b>Module 1</b> ({m1.length} questions) has a mix of difficulties.</li>
            <li>If you score {Math.round(ROUTING_THRESHOLD * 100)}% or more, <b>Module 2 is harder</b>, which unlocks the top of the score range. Otherwise Module 2 is easier.</li>
            <li>Each module is timed (about {Math.round(PER_Q_SECONDS[section] * m1.length / 60)} minutes). There are no hints or explanations until the end, and each module ends when you submit it.</li>
          </ol>
          <p className="muted small">Tip: just like the real test, you can skip a question, flag it and come back. Don't let one hard question eat your time.</p>
          <div className="row end"><button className="primary" onClick={() => setPhase('m1')}>Start Module 1</button></div>
        </Card>
      </div>
    );
  }

  if (phase === 'm1') {
    return <QuestionPlayer key="m1" title={`${name} · Module 1`} questions={m1} mode="test" timeLimitSec={PER_Q_SECONDS[section] * m1.length}
      onExit={() => go({ name: 'tests' })}
      onFinish={(res) => {
        const rate = res.filter((r) => r.correct).length / res.length;
        const rt = rate >= ROUTING_THRESHOLD ? 'harder' : 'easier';
        setM1Res(res); setRoute(rt);
        setM2(arrangeAll(buildModule(section, rt, QUESTIONS, new Set(m1.map((q) => q.id)))));
        setPhase('m2');
      }} />;
  }

  if (phase === 'm2') {
    return <QuestionPlayer key="m2" title={`${name} · Module 2 (${route})`} questions={m2} mode="test" timeLimitSec={PER_Q_SECONDS[section] * m2.length}
      exitNote="This test will not be scored if you leave now. Your Module 1 answers are already saved in your progress, and any you missed will come back in review."
      onExit={() => go({ name: 'tests' })}
      onFinish={(res) => {
        const c1 = m1Res.filter((r) => r.correct).length;
        const c2 = res.filter((r) => r.correct).length;
        const sc = scaleAdaptiveTest(c1, m1Res.length, c2, res.length, route, sectionCeiling(section, QUESTIONS));
        setScaled(sc); setAll([...m1Res, ...res]);
        update((s) => recordTest(s, { kind: section === 'rw' ? 'mock-rw' : 'mock-math', correct: c1 + c2, total: m1Res.length + res.length, scaled: sc, route }));
        setPhase('done');
      }} />;
  }

  return (
    <Results title={`${name} mini-test results`} results={all} onDone={() => go({ name: 'tests' })}
      headline={<div><h2>Practice score: {scaled}{scaled >= sectionCeiling(section, QUESTIONS) && scaled < 800 ? '+' : ''}</h2>
        <p>You were routed to the <b>{route}</b> Module 2. {route === 'harder' ? 'Well done. On the real test, the harder second module is the only route to the top scores.' : 'To reach the harder module, aim for 60%+ on Module 1. Focus on the skills you missed below.'}</p>
        <p className="muted small">This is a short practice score, not a prediction. This course's questions can measure up to about {sectionCeiling(section, QUESTIONS)} in this section. A full-length official practice test, free in the College Board's Bluebook app, gives the most accurate picture.</p></div>} />
  );
}
