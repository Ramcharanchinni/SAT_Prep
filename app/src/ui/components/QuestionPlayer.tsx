import { useEffect, useMemo, useRef, useState } from 'react';
import type { Question } from '../../core/types';
import { canRevealSolution, feedbackMessage, isBreakDue, isRapidGuessing, isSprCorrect, normalizeSpr, validateSpr } from '../../core/guardrails';
import { recordAnswer, recordUnanswered } from '../../core/session';
import { skillById } from '../../content';
import { useApp } from '../store';
import { Modal, Multiline, Pill } from './Bits';
import { GridIn } from './GridIn';
import { Icon } from './Icon';

export interface PlayerResult { question: Question; response: string; correct: boolean; hintsUsed: number; seconds: number; }

interface Props {
  title: string;
  questions: Question[];
  /**
   * learn: one question at a time with hints, instant feedback and explanations.
   * test: no help until the end, optional timer, and free movement between questions
   *       (back, skip, flag for review) like the real digital SAT.
   */
  mode: 'learn' | 'test';
  timeLimitSec?: number;
  /** Test mode: what the "Leave this session?" dialog says, when it is not simply that nothing will be scored. */
  exitNote?: string;
  onFinish: (results: PlayerResult[]) => void;
  onExit: () => void;
}

const LETTERS = ['A', 'B', 'C', 'D'];

function responseOf(q: Question, selected: number | null, spr: string): string {
  return q.type === 'mcq' ? (selected === null ? '' : String(selected)) : normalizeSpr(spr);
}

function isRight(q: Question, response: string): boolean {
  if (response === '') return false;
  return q.type === 'mcq' ? Number(response) === q.answer : isSprCorrect(response, q.answer);
}

export function QuestionPlayer({ title, questions, mode, timeLimitSec, exitNote, onFinish, onExit }: Props) {
  const app = useApp();
  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [spr, setSpr] = useState('');
  const [sprError, setSprError] = useState('');
  const [hintsUsed, setHintsUsed] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const [elim, setElim] = useState<Record<number, number[]>>({});
  const [results, setResults] = useState<PlayerResult[]>([]); // learn mode
  const [answers, setAnswers] = useState<Record<number, string>>({}); // test mode, by question index
  const [flagged, setFlagged] = useState<number[]>([]);
  const [remaining, setRemaining] = useState(timeLimitSec ?? 0);
  const [snoozeUntil, setSnoozeUntil] = useState(0); // session minutes
  const [dialog, setDialog] = useState<'exit' | 'submit' | null>(null);
  const [run, setRun] = useState(0); // correct answers in a row in this session (learn mode)
  const started = useRef(Date.now());
  const spent = useRef<Record<number, number>>({}); // seconds per question index (test mode)
  const finished = useRef(false);
  // Latest values for the timer callback, which must not capture a stale render.
  const live = useRef({ idx, selected, spr, answers });
  live.current = { idx, selected, spr, answers };
  const q = questions[idx];
  const skill = q ? skillById.get(q.skillId) : undefined;
  const isTest = mode === 'test';

  // Exam timer (test mode). It follows the clock, not a count of ticks: a browser slows or stops the
  // ticks of a hidden tab or a phone that is put away, and the time limit must not stretch with them.
  const deadline = useRef(Date.now() + (timeLimitSec ?? 0) * 1000);
  useEffect(() => {
    if (!timeLimitSec) return;
    const tick = () => setRemaining(Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000)));
    const t = setInterval(tick, 1000);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', tick); };
  }, [timeLimitSec]);
  // When it hits zero, submit whatever has been answered. An entry still being typed ("1/") is not an answer.
  useEffect(() => {
    if (!timeLimitSec || remaining > 0) return;
    const l = live.current;
    const now = questions[l.idx];
    addTime(l.idx);
    finishTest({ ...l.answers, [l.idx]: now.type === 'spr' && !validateSpr(l.spr).ok ? '' : responseOf(now, l.selected, l.spr) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining]);

  // The browser's Back (a phone's back button or edge swipe) asks before leaving, like the Exit button.
  const { onBack } = app;
  useEffect(() => onBack(() => setDialog((d) => d ?? 'exit')), [onBack]);

  const isCorrect = useMemo(() => (q ? isRight(q, responseOf(q, selected, spr)) : false), [q, selected, spr]);

  // Keyboard shortcuts for laptops: A to D (or 1 to 4) choose, H asks for a hint, Enter checks or moves on.
  // The handler lives in a ref so the one listener always sees the latest question and answer.
  const onKey = useRef<(e: KeyboardEvent) => void>(() => {});
  onKey.current = (e) => {
    if (!q || dialog || e.metaKey || e.ctrlKey || e.altKey) return;
    const el = e.target as HTMLElement | null;
    const tag = el?.tagName ?? '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return; // typing an answer, not giving a command
    const k = e.key.toLowerCase();
    const choice = k.length === 1 ? Math.max('abcd'.indexOf(k), '1234'.indexOf(k)) : -1;
    if (choice >= 0 && q.type === 'mcq' && !submitted) { e.preventDefault(); setSelected(isTest && selected === choice ? null : choice); return; }
    if (k === 'h' && !isTest && !submitted && hintsUsed < q.hints.length) { e.preventDefault(); setHintsUsed(hintsUsed + 1); return; }
    if (k !== 'enter') return;
    // Enter on a focused button presses that button and nothing else. A choice is the exception: it keeps the
    // focus after a click, and Enter there must move on, not press the choice a second time and clear it.
    if (tag === 'BUTTON' && !el?.classList.contains('choice')) return;
    e.preventDefault();
    const atEnd = idx + 1 >= questions.length;
    if (isTest) { if (atEnd) trySubmit(); else jump(idx + 1); }
    else if (!submitted) check();
    else nextLearn();
  };
  useEffect(() => {
    const handle = (e: KeyboardEvent) => onKey.current(e);
    window.addEventListener('keydown', handle);
    return () => window.removeEventListener('keydown', handle);
  }, []);

  if (!q) return null;

  function addTime(i: number) {
    spent.current[i] = (spent.current[i] ?? 0) + (Date.now() - started.current) / 1000;
    started.current = Date.now();
  }

  /** Shows question i, restoring any saved answer (test mode). */
  function show(i: number, saved: Record<number, string>) {
    const nq = questions[i];
    const r = saved[i] ?? '';
    started.current = Date.now();
    setSelected(nq.type === 'mcq' && r !== '' ? Number(r) : null);
    setSpr(nq.type === 'spr' ? r : '');
    setSprError(''); setHintsUsed(0); setSubmitted(false);
    setIdx(i);
  }

  // ---------- learn mode ----------
  function check() {
    if (q.type === 'spr') {
      const v = validateSpr(spr);
      if (!v.ok) { setSprError(v.error); return; }
    } else if (selected === null) return;
    const seconds = (Date.now() - started.current) / 1000;
    setResults([...results, { question: q, response: responseOf(q, selected, spr), correct: isCorrect, hintsUsed, seconds }]);
    app.addSessionSeconds(seconds);
    app.update((s) => recordAnswer(s, { question: q, correct: isCorrect, hintsUsed, seconds }));
    setRun(isCorrect ? run + 1 : 0);
    setSubmitted(true);
  }

  function nextLearn() {
    if (idx + 1 < questions.length) show(idx + 1, {});
    else onFinish(results);
  }

  // ---------- test mode ----------
  /** Saves the current answer. Returns null when a typed answer is not a valid grid-in entry. */
  function stash(): Record<number, string> | null {
    const resp = responseOf(q, selected, spr);
    if (q.type === 'spr' && resp !== '') {
      const v = validateSpr(spr);
      if (!v.ok) { setSprError(v.error); return null; }
    }
    addTime(idx);
    const merged = { ...answers, [idx]: resp };
    setAnswers(merged);
    return merged;
  }

  function jump(i: number) {
    if (i === idx || i < 0 || i >= questions.length) return;
    const merged = stash();
    if (merged) show(i, merged);
  }

  function trySubmit() {
    const merged = stash();
    if (!merged) return;
    const open = questions.filter((_, i) => !merged[i]).length;
    if (open || flagged.length) setDialog('submit');
    else finishTest(merged);
  }

  function finishTest(saved: Record<number, string>) {
    if (finished.current) return;
    finished.current = true;
    // Unanswered questions count as incorrect so scoring stays honest, but only answered ones train the model.
    // A blank is still marked and explained on the results page, so its first try is spent and it comes back for review.
    const all: PlayerResult[] = questions.map((x, i) => {
      const response = saved[i] ?? '';
      return { question: x, response, correct: isRight(x, response), hintsUsed: 0, seconds: spent.current[i] ?? 0 };
    });
    app.addSessionSeconds(all.reduce((a, r) => a + (r.response === '' ? 0 : r.seconds), 0));
    app.update((s) => all.reduce((acc, r) => (r.response === ''
      ? recordUnanswered(acc, r.question)
      : recordAnswer(acc, { question: r.question, correct: r.correct, hintsUsed: 0, seconds: r.seconds })), s));
    onFinish(all);
  }

  const toggleFlag = () => setFlagged((f) => (f.includes(idx) ? f.filter((x) => x !== idx) : [...f, idx]));
  const eliminated = new Set(elim[idx] ?? []);
  const toggleElim = (i: number) => setElim((e) => {
    const cur = e[idx] ?? [];
    return { ...e, [idx]: cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i] };
  });

  const recentAttempts = app.state.attempts.slice(-4);
  const guessing = !isTest && isRapidGuessing(recentAttempts);
  const breakDue = !isTest && isBreakDue(app.sessionMinutes, app.state.settings) && app.sessionMinutes >= snoozeUntil;
  const showSolution = submitted && canRevealSolution(submitted, hintsUsed, q.hints.length);
  const mm = Math.max(0, Math.floor(remaining / 60));
  const ss = String(Math.max(0, remaining % 60)).padStart(2, '0');
  const last = idx + 1 >= questions.length;
  const hasAnswer = (i: number) => (i === idx ? responseOf(q, selected, spr) !== '' : !!answers[i]);
  const openCount = questions.filter((_, i) => !hasAnswer(i)).length;
  const progress = isTest ? questions.filter((_, i) => hasAnswer(i)).length / questions.length : (idx + (submitted ? 1 : 0)) / questions.length;

  return (
    <div className="player">
      <div className="player-head">
        <button className="ghost" onClick={() => setDialog('exit')}><Icon name="cross" size={16} /> Exit</button>
        <div className="player-title">{title}</div>
        <div className="row gap">
          {timeLimitSec ? <Pill tone={remaining < 60 ? 'bad' : 'neutral'}><Icon name="stopwatch" size={14} /> {mm}:{ss}</Pill> : null}
          <Pill>{idx + 1} / {questions.length}</Pill>
        </div>
      </div>
      {isTest ? (
        <div className="bar thin"><div className="bar-fill good" style={{ width: `${progress * 100}%` }} /></div>
      ) : (
        // In practice the progress line is a trail: one waypoint per question, marked as you pass it.
        <ol className="steps" aria-label={`Question ${idx + 1} of ${questions.length}`}>
          {questions.map((_, i) => {
            const past = results[i];
            return <li key={i} className={past ? (past.correct ? 'ok' : 'no') : i === idx ? 'cur' : ''}>{past ? <Icon name={past.correct ? 'check' : 'cross'} size={12} /> : i + 1}</li>;
          })}
        </ol>
      )}

      {isTest && (
        <nav className="qnav" aria-label="Questions in this test">
          {questions.map((_, i) => {
            const answered = hasAnswer(i);
            const flag = flagged.includes(i);
            return (
              <button key={i} className={`qnav-item ${i === idx ? 'cur' : ''} ${answered ? 'answered' : ''} ${flag ? 'flag' : ''}`}
                aria-current={i === idx} aria-label={`Question ${i + 1}${answered ? ', answered' : ', not answered'}${flag ? ', flagged' : ''}`}
                onClick={() => jump(i)}>
                {i + 1}{flag && <span className="qnav-flag"><Icon name="flag" size={12} /></span>}
              </button>
            );
          })}
        </nav>
      )}

      {guessing && !submitted && (
        <div className="banner warn"><Icon name="warn" /> You're answering very quickly. Slow down and read every choice. Accuracy beats speed while you're learning.</div>
      )}

      <div className={`q-layout ${q.passage ? 'split' : ''}`}>
        {q.passage && <div className="passage"><Multiline text={q.passage} /></div>}
        <div className="q-main">
          <div className="row gap wrap">
            {skill && <Pill tone="brand">{skill.name}</Pill>}
            <Pill>Level {q.difficulty}</Pill>
            {isTest && flagged.includes(idx) && <Pill tone="warn"><Icon name="flag" size={14} /> Flagged</Pill>}
          </div>
          <h3 className="prompt">{q.prompt}</h3>

          {q.type === 'mcq' ? (
            <div className="choices">
              {q.choices.map((c, i) => {
                const state = submitted ? (i === q.answer ? 'right' : i === selected ? 'wrong' : '') : selected === i ? 'sel' : '';
                return (
                  <div key={i} className={`choice-row ${eliminated.has(i) ? 'elim' : ''}`}>
                    <button className={`choice ${state}`} disabled={submitted} onClick={(e) => setSelected(isTest && selected === i && e.detail <= 1 ? null : i)} aria-pressed={selected === i}>
                      <span className="letter">{LETTERS[i]}</span><span>{c}</span>
                    </button>
                    {!submitted && <button className="elim-btn" title="Cross out this choice" aria-label={`${eliminated.has(i) ? 'Restore' : 'Cross out'} choice ${LETTERS[i]}`} onClick={() => toggleElim(i)}>{eliminated.has(i) ? 'undo' : <Icon name="cross" size={16} />}</button>}
                  </div>
                );
              })}
            </div>
          ) : (
            <GridIn id="spr" label="Your answer (grid-in)" value={spr} disabled={submitted} error={sprError}
              onChange={(v) => { setSpr(v); setSprError(''); }}
              onEnter={() => { if (!isTest) check(); else if (last) trySubmit(); else jump(idx + 1); }}>
              <div className="muted small">Fractions and decimals are both accepted. Do not type units or %.</div>
            </GridIn>
          )}

          {!isTest && !submitted && q.hints.slice(0, hintsUsed).map((h, i) => (
            <div key={i} className="hint"><Icon name="bulb" size={18} /> Hint {i + 1}: {h}</div>
          ))}

          {submitted && (
            <div className={`feedback ${isCorrect ? 'ok pop' : 'no'}`} role="status">
              <div className="row between gap wrap">
                <strong>{feedbackMessage(isCorrect, idx + q.id.length)}</strong>
                {isCorrect && run >= 2 && <span className="combo"><Icon name="bolt" size={16} /> {run} in a row</span>}
              </div>
              {!isCorrect && q.type === 'spr' && <div>Correct answer: <b>{q.answer[0]}</b></div>}
              {!isCorrect && q.type === 'mcq' && selected !== null && q.whyWrong?.[selected] && (
                <div className="why">Why {LETTERS[selected]} is wrong: {q.whyWrong[selected]}</div>
              )}
            </div>
          )}
          {showSolution && (
            <div className="explain">
              <h4>Step-by-step explanation</h4>
              <p>{q.explanation}</p>
              {skill && !isCorrect && <p className="muted small">Review the <b>{skill.name}</b> lesson for the full strategy and common traps.</p>}
            </div>
          )}

          {isTest ? (
            <div className="row gap between wrap actions">
              <button className="secondary" onClick={toggleFlag} aria-pressed={flagged.includes(idx)}>
                <Icon name="flag" size={18} /> {flagged.includes(idx) ? 'Flagged' : 'Flag for review'}
              </button>
              <div className="row gap">
                <button className="secondary" disabled={idx === 0} onClick={() => jump(idx - 1)}>← Back</button>
                {last
                  ? <button className="primary" onClick={trySubmit}>Submit</button>
                  : <button className="primary" onClick={() => jump(idx + 1)}>Next →</button>}
              </div>
            </div>
          ) : (
            <div className="row gap end actions">
              {!submitted && hintsUsed < q.hints.length && (
                <button className="secondary" onClick={() => setHintsUsed(hintsUsed + 1)}>Hint ({q.hints.length - hintsUsed} left)</button>
              )}
              {!submitted
                ? <button className="primary" onClick={check} disabled={q.type === 'mcq' ? selected === null : !spr.trim()}>Check answer</button>
                : <button className="primary" onClick={nextLearn}>{last ? 'Finish' : 'Next question →'}</button>}
            </div>
          )}
        </div>
      </div>

      <p className="keys-tip small muted"><Icon name="keyboard" size={16} /> {q.type === 'mcq' ? 'Keys: A to D choose' : 'Keys'}{isTest ? ' · Enter moves on' : ' · H gives a hint · Enter checks'}</p>

      {dialog === 'exit' && (
        <Modal title="Leave this session?" actions={<>
          <button className="secondary" onClick={() => setDialog(null)}>Keep going</button>
          <button className="primary" onClick={onExit}>Leave</button>
        </>}>
          <p>{isTest ? exitNote ?? 'This test will not be scored if you leave now. You can start a fresh one any time.' : 'The questions you already answered are saved.'}</p>
        </Modal>
      )}

      {dialog === 'submit' && (
        <Modal title="Ready to submit?" actions={<>
          <button className="secondary" onClick={() => setDialog(null)}>Go back and check</button>
          <button className="primary" onClick={() => finishTest(answers)}>Submit anyway</button>
        </>}>
          {openCount > 0 && <p>You have <b>{openCount}</b> unanswered question{openCount === 1 ? '' : 's'}. There is no penalty for guessing, so answer every one.</p>}
          {flagged.length > 0 && <p>You flagged <b>{flagged.length}</b> question{flagged.length === 1 ? '' : 's'} to look at again.</p>}
        </Modal>
      )}

      {breakDue && !dialog && (
        <Modal title="Time for a brain break" actions={<>
          <button className="secondary" onClick={() => setSnoozeUntil(app.sessionMinutes + 5)}>5 more minutes</button>
          <button className="primary" onClick={() => { app.resetSession(); onExit(); }}>Take a break</button>
        </>}>
          <p>You've been studying for {Math.round(app.sessionMinutes)} minutes. Short breaks improve memory. Stand up, stretch, drink some water and come back in 5–10 minutes.</p>
        </Modal>
      )}
    </div>
  );
}
