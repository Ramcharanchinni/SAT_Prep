// "Your turn": the last step of a lesson. Two real questions from the bank, answered on the spot,
// so reading turns into doing before the student leaves the page. Answers count like any other.
import { useRef, useState } from 'react';
import { QUESTIONS } from '../../content';
import { arrangeChoices, buildTryIt } from '../../core/adaptive';
import { isSprCorrect, validateSpr } from '../../core/guardrails';
import { recordAnswer } from '../../core/session';
import { useApp } from '../store';
import { Multiline } from './Bits';
import { GridIn } from './GridIn';
import { Icon } from './Icon';

const LETTERS = ['A', 'B', 'C', 'D'];

export function TryIt({ skillId }: { skillId: string }) {
  const { state, update } = useApp();
  // Chosen once, when the step opens, so the questions do not change under the student as they answer.
  const [questions] = useState(() => buildTryIt(skillId, state, QUESTIONS).map((q) => arrangeChoices(q)));
  const [at, setAt] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [typed, setTyped] = useState('');
  const [typedError, setTypedError] = useState('');
  const [hint, setHint] = useState(false);
  const [checked, setChecked] = useState(false);
  const [right, setRight] = useState(0);
  const shownAt = useRef(Date.now());

  if (!questions.length) return <p className="muted">There are no questions for this skill yet.</p>;
  if (at >= questions.length) {
    return (
      <div className="tryit-done reveal" role="status">
        <span className="lab-stamp">{right} of {questions.length}</span>
        <p>{right === questions.length ? 'Both right. You are ready for a full practice set.' : 'That is what practice is for. A full set will give you more like these, with hints.'}</p>
      </div>
    );
  }

  const q = questions[at];
  const correct = q.type === 'mcq' ? selected === q.answer : isSprCorrect(typed, q.answer);
  const check = () => {
    if (q.type === 'spr') {
      const v = validateSpr(typed);
      if (!v.ok) { setTypedError(v.error); return; }
    } else if (selected === null) return;
    setChecked(true);
    if (correct) setRight((n) => n + 1);
    const seconds = (Date.now() - shownAt.current) / 1000;
    update((s) => recordAnswer(s, { question: q, correct, hintsUsed: hint ? 1 : 0, seconds }));
  };
  const next = () => {
    setAt(at + 1); setSelected(null); setTyped(''); setTypedError(''); setHint(false); setChecked(false);
    shownAt.current = Date.now();
  };

  return (
    <div className="tryit">
      <div className="mono small muted">Question {at + 1} of {questions.length} · Level {q.difficulty}</div>
      {q.passage && <div className="passage small"><Multiline text={q.passage} /></div>}
      <p className="prompt">{q.prompt}</p>
      {q.type === 'mcq' ? (
        <div className="choices">
          {q.choices.map((c, i) => {
            const look = checked ? (i === q.answer ? 'right' : i === selected ? 'wrong' : '') : selected === i ? 'sel' : '';
            return (
              <button key={i} type="button" className={`choice ${look}`} disabled={checked} onClick={() => setSelected(i)} aria-pressed={selected === i}>
                <span className="letter">{LETTERS[i]}</span><span>{c}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <GridIn id="tryit-answer" label="Your answer" value={typed} disabled={checked} error={typedError}
          onChange={(v) => { setTyped(v); setTypedError(''); }} onEnter={check} />
      )}
      {hint && !checked && <div className="hint"><Icon name="bulb" size={18} /> Hint: {q.hints[0]}</div>}
      {checked && (
        <>
          <div className={`feedback ${correct ? 'ok pop' : 'no'}`} role="status">
            <strong>{correct ? 'Correct.' : 'Not this time.'}</strong>
            {!correct && q.type === 'spr' && <div>Correct answer: <b>{q.answer[0]}</b></div>}
            {!correct && q.type === 'mcq' && selected !== null && q.whyWrong?.[selected] && <div className="why">Why {LETTERS[selected]} is wrong: {q.whyWrong[selected]}</div>}
          </div>
          <div className="explain"><h4>How to get there</h4><p>{q.explanation}</p></div>
        </>
      )}
      <div className="row gap wrap">
        {!checked && <button type="button" className="primary" onClick={check} disabled={q.type === 'mcq' ? selected === null : !typed.trim()}>Check answer</button>}
        {!checked && !hint && <button type="button" className="ghost" onClick={() => setHint(true)}><Icon name="bulb" size={18} /> Show a hint</button>}
        {checked && <button type="button" className="primary" onClick={next}>{at === questions.length - 1 ? 'See how you did' : 'Next question →'}</button>}
      </div>
    </div>
  );
}
