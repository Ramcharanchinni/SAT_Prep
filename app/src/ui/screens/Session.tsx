import { useState } from 'react';
import { domainById, QUESTIONS, questionById, reviewableAt, SKILLS, skillById, STAGES } from '../../content';
import { buildCoursePractice } from '../../core/courses';
import { arrangeAll, buildCheckpoint, buildDiagnostic, buildPractice, maxPlacementForGrade, placementFromDiagnostic } from '../../core/adaptive';
import { checkpointPassed, CHECKPOINT_PASS_RATE } from '../../core/guardrails';
import { dueReviews } from '../../core/review';
import { applyPlacement, recordTest } from '../../core/session';
import type { Question, StageId } from '../../core/types';
import { QuestionPlayer, type PlayerResult } from '../components/QuestionPlayer';
import { type Route, useApp } from '../store';
import { Results } from './Results';

type Kind = Extract<Route, { name: 'session' }>['kind'];

export function Session({ kind, skillId, stage, domainId }: { kind: Kind; skillId?: string; stage?: number; domainId?: string }) {
  const { state, update, go } = useApp();
  const [questions] = useState<Question[]>(() => arrangeAll(pick()));
  function pick(): Question[] {
    switch (kind) {
      case 'practice': return buildPractice(skillId!, state, QUESTIONS, 5);
      case 'review': return dueReviews(state.review, new Date(), reviewableAt(state.unlockedStage)).map((r) => questionById.get(r.questionId)).filter((q): q is Question => !!q).slice(0, 10);
      case 'checkpoint': return buildCheckpoint(stage as StageId, SKILLS, QUESTIONS, Math.random, 10, (id) => Object.hasOwn(state.firstTries ?? {}, id));
      case 'diagnostic': return buildDiagnostic(QUESTIONS);
      case 'course': return buildCoursePractice(domainId!, state, SKILLS, QUESTIONS);
    }
  }
  const [results, setResults] = useState<PlayerResult[] | null>(null);
  const [outcome, setOutcome] = useState<{ passed?: boolean; placement?: StageId }>({});

  const title = kind === 'practice' ? `Practice: ${skillById.get(skillId!)?.name}` : kind === 'review' ? 'Spaced review' : kind === 'checkpoint' ? `Stage ${stage} checkpoint` : kind === 'course' ? `Mixed practice: ${domainById.get(domainId!)?.name ?? 'Course'}` : 'Placement check';
  const mode = kind === 'checkpoint' || kind === 'diagnostic' ? 'test' : 'learn';

  if (!questions.length) {
    return <div className="page"><h1>{title}</h1><p>No questions are available right now.</p><button className="primary" onClick={() => go({ name: 'home' })}>Back home</button></div>;
  }

  function finish(res: PlayerResult[]) {
    const correct = res.filter((r) => r.correct).length;
    if (kind === 'checkpoint') {
      const passed = checkpointPassed(correct, res.length);
      update((s) => recordTest(s, { kind: 'checkpoint', stage: stage as StageId, correct, total: res.length, passed }));
      setOutcome({ passed });
    } else if (kind === 'diagnostic') {
      const placement = placementFromDiagnostic(res.map((r) => ({ difficulty: r.question.difficulty, correct: r.correct })), maxPlacementForGrade(state.profile?.grade));
      update((s) => applyPlacement(recordTest(s, { kind: 'diagnostic', correct, total: res.length }), placement));
      setOutcome({ placement });
    }
    setResults(res);
  }

  if (results) {
    let headline = null;
    if (kind === 'checkpoint') {
      headline = outcome.passed
        ? <div><h2>Checkpoint passed!</h2><p>{stage! < 5 ? `Stage ${stage! + 1}: ${STAGES[stage!].name} is now unlocked.` : 'You have completed the final stage. Keep sharpening with mock tests.'}</p></div>
        : <div><h2>Almost there</h2><p>You need {Math.round(CHECKPOINT_PASS_RATE * 100)}% to unlock the next stage. Review the explanations below, practice the skills you missed, then try again. The questions will be reshuffled.</p></div>;
    } else if (kind === 'diagnostic') {
      const st = STAGES[(outcome.placement ?? 1) - 1];
      headline = <div><h2>Placement: Stage {st.id}, {st.name}</h2><p>{st.id > 1 ? 'Earlier stages stay open, so you can revisit any foundation at any time.' : 'Starting at the foundations builds the strongest base for 1500+.'}</p></div>;
    }
    return <Results title={title} results={results} headline={headline} onDone={() => go(kind === 'checkpoint' ? { name: 'course' } : kind === 'course' && domainId ? { name: 'subject', domainId } : { name: 'home' })} />;
  }

  return <QuestionPlayer title={title} questions={questions} mode={mode} onFinish={finish} onExit={() => go({ name: 'home' })} />;
}
