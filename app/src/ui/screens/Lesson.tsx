import { useEffect, useState, type ReactNode } from 'react';
import { markLessonDone } from '../../core/session';
import { domainById, skillById } from '../../content';
import { useApp } from '../store';
import { Card, Dots, Pill } from '../components/Bits';
import { TryIt } from '../components/TryIt';
import { labFor } from '../labs';

/**
 * A lesson is taught one short step at a time instead of one long page, and it is not only read:
 * the worked example is revealed step by step, a skill that has a field lab lets the student try
 * the idea with their own hands, and every lesson ends with two real questions.
 */
export function Lesson({ skillId }: { skillId: string }) {
  const { go, update } = useApp();
  const [step, setStep] = useState(0);
  const [shown, setShown] = useState(1); // worked-example steps revealed so far
  const [pick, setPick] = useState<number | null>(null); // "spot the trap" self-check
  const lab = labFor(skillId);
  // The 1500+ tip is the last thing to read. Reaching it counts as finishing the lesson; the subject course then shows it as done.
  const tipStep = lab ? 6 : 5;
  useEffect(() => {
    if (step >= tipStep && skillById.has(skillId)) update((s) => markLessonDone(s, skillId));
  }, [step, tipStep, skillId, update]);
  const sk = skillById.get(skillId);
  if (!sk) return <div className="page"><p>Lesson not found.</p><button className="primary" onClick={() => go({ name: 'courses' })}>Back to the course</button></div>;
  const d = domainById.get(sk.domainId)!;
  const L = sk.lesson;
  const ex = L.workedExample;
  const allShown = shown >= ex.steps.length;

  const steps: { title: string; body: ReactNode; className?: string; blocked?: boolean }[] = [
    { title: 'What is this skill?', body: <p className="lead">{L.overview}</p> },
    { title: 'Key ideas', body: <ul>{L.keyIdeas.map((k, i) => <li key={i}>{k}</li>)}</ul> },
    { title: 'How to solve it', body: <ol>{L.strategy.map((k, i) => <li key={i}>{k}</li>)}</ol> },
    {
      title: 'Worked example', className: 'worked', blocked: !allShown,
      body: (
        <>
          <p className="problem">{ex.problem}</p>
          <p className="muted small">Try the next step in your head first, then reveal it.</p>
          <ol>{ex.steps.slice(0, shown).map((k, i) => <li key={i} className="reveal">{k}</li>)}</ol>
          {allShown
            ? <p className="reveal"><b>Answer:</b> {ex.answer}</p>
            : <button className="secondary" onClick={() => setShown(shown + 1)}>Show step {shown + 1} of {ex.steps.length}</button>}
        </>
      ),
    },
    ...(lab ? [{ title: `Field lab: ${lab.title}`, className: 'lab-step', body: lab.render() }] : []),
    {
      title: 'Watch out for these traps', className: 'traps',
      body: (
        <>
          <ul>{L.traps.map((k, i) => <li key={i}>{k}</li>)}</ul>
          <div className="selfcheck">
            <b>Quick check: have you fallen into one of these before?</b>
            <div className="row gap wrap">
              {['Yes, I have', 'Not yet', 'Not sure'].map((label, i) => (
                <button key={label} className={pick === i ? 'primary' : 'secondary'} aria-pressed={pick === i} onClick={() => setPick(i)}>{label}</button>
              ))}
            </div>
            {pick !== null && <p className="reveal small">{pick === 0 ? 'Good catch. Knowing your own traps is how top scorers stop repeating them.' : 'Keep them in mind. You will see them in the practice questions.'}</p>}
          </div>
        </>
      ),
    },
    { title: '1500+ tip', className: 'elite', body: <p className="lead">{L.eliteTip}</p> },
    { title: 'Your turn', className: 'tryit-step', body: <><p className="muted">Two questions on what you have just read. They count toward your progress like any others.</p><TryIt skillId={skillId} /></> },
  ];
  const cur = steps[step];
  const last = step === steps.length - 1;

  return (
    <div className="page lesson">
      <button className="ghost" onClick={() => go({ name: 'subject', domainId: sk.domainId })}>← {d.name}</button>
      <header className="page-head">
        <div>
          <div className="row gap wrap"><Pill tone={d.section}>{d.section === 'math' ? 'Math' : 'Reading & Writing'}</Pill><Pill>{d.name}</Pill><Pill>Stage {sk.stage}</Pill></div>
          <h1>{sk.name}</h1>
        </div>
      </header>
      <Dots total={steps.length} current={step} />
      <Card className={`lesson-step ${cur.className ?? ''}`} key={step}>
        <div className="muted small">Step {step + 1} of {steps.length}</div>
        <h2>{cur.title}</h2>
        {cur.body}
      </Card>
      <div className="row gap between">
        <button className="secondary" disabled={step === 0} onClick={() => setStep(step - 1)}>← Back</button>
        {last
          ? <button className="primary" onClick={() => go({ name: 'session', kind: 'practice', skillId })}>Practice this skill →</button>
          : <button className="primary" disabled={cur.blocked} onClick={() => setStep(step + 1)}>{cur.blocked ? 'Reveal every step first' : 'Next →'}</button>}
      </div>
    </div>
  );
}
