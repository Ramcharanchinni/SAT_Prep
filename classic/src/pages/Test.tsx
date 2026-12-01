// The test itself: a top bar with the clock, the passage on the left and the questions on the right.
// On a narrow screen the two panes stack, with the passage above the questions.
import { Ban, Bookmark, BookmarkCheck, Calculator, ChevronLeft, ChevronRight, Clock, Eye, EyeOff, Pause, Play, Strikethrough, Undo2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { GridIn } from '../components/GridIn';
import { PassageView } from '../components/PassageView';
import { Rich } from '../components/Rich';
import { btn, cx } from '../components/ui';
import { fillLineRefs, layout, referencedLines } from '../lib/passage';
import { answer, begin, clock, countFlagged, countUnanswered, currentSection, goTo, pause, resume, submitSection, tick, toggleFlag, toggleStrike, toggleTimer, type Session } from '../lib/session';
import type { Question, Section, TestDef } from '../lib/types';

const LETTERS = ['A', 'B', 'C', 'D'];

interface Props {
  test: TestDef;
  session: Session;
  /** Every change to the sitting goes through here, so it is saved as it happens. */
  update: (change: (s: Session) => Session) => void;
  /** Abandons the sitting without scoring it. */
  quit: () => void;
}

export function Test({ test, session, update, quit }: Props) {
  const section = currentSection(test, session);
  const question = section.questions[session.questionIndex];
  const [confirming, setConfirming] = useState(false);
  const [striking, setStriking] = useState(false);
  const questionPane = useRef<HTMLDivElement>(null);
  const running = session.phase === 'running' && !session.paused;

  // The clock follows real time, not the number of ticks, so a browser that slows timers in a
  // background tab cannot stretch the section.
  useEffect(() => {
    if (!running) return;
    let last = Date.now();
    const timer = setInterval(() => {
      const now = Date.now();
      const whole = Math.floor((now - last) / 1000);
      if (whole >= 1) { last += whole * 1000; update((s) => tick(s, whole, test)); }
    }, 250);
    return () => clearInterval(timer);
  }, [running, test, update]);

  // A new question starts at the top of its pane.
  useEffect(() => { questionPane.current?.scrollTo({ top: 0 }); }, [session.questionIndex, session.sectionIndex]);
  useEffect(() => { setConfirming(false); setStriking(false); }, [session.sectionIndex]);

  const lines = useMemo(() => (section.passage?.numbered ? layout(section.passage.paragraphs) : undefined), [section]);
  const fill = (text: string) => fillLineRefs(text, question.refs, section.passage, lines);
  const marked = useMemo(
    () => referencedLines([question.prompt, ...(question.kind === 'choice' ? question.choices : [])], question.refs, section.passage, lines),
    [question, section, lines],
  );

  if (session.phase === 'ready') return <Cover test={test} session={session} section={section} onBegin={() => update(begin)} onQuit={quit} />;

  const unanswered = countUnanswered(test, session);
  const flagged = countFlagged(test, session);
  const isLastSection = session.sectionIndex === session.sectionIds.length - 1;
  const position = section.questions.findIndex((q) => q.id === question.id);

  return (
    <div className="flex h-dvh flex-col bg-paper">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b-2 border-navy bg-sheet px-3 py-2 sm:px-5">
        <div className="min-w-0 flex-1 basis-full sm:basis-0">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-quiet">Section {session.sectionIndex + 1} of {session.sectionIds.length}</p>
          <h1 className="truncate font-serif text-base font-bold sm:text-lg">{section.title}</h1>
        </div>
        <div className="flex items-center gap-1 rounded-sm border border-rule bg-paper py-1 pl-3 pr-1 max-sm:mr-auto">
          <Clock size={16} aria-hidden="true" className="text-quiet" />
          <span role="timer" aria-label="Time remaining" className={cx('min-w-[3.2rem] text-center font-sans text-base font-semibold tabular-nums', session.remaining <= 60 && !session.timerHidden && 'text-bad')}>
            {session.timerHidden ? '– –:– –' : clock(session.remaining)}
          </span>
          <button type="button" onClick={() => update(toggleTimer)} aria-pressed={session.timerHidden} className="grid size-9 place-items-center rounded-sm text-quiet hover:bg-navy-wash hover:text-navy" title={session.timerHidden ? 'Show the timer' : 'Hide the timer'}>
            {session.timerHidden ? <Eye size={18} aria-hidden="true" /> : <EyeOff size={18} aria-hidden="true" />}
            <span className="sr-only">{session.timerHidden ? 'Show the timer' : 'Hide the timer'}</span>
          </button>
        </div>
        <button type="button" className={btn.secondary} onClick={() => update(pause)}><Pause size={16} aria-hidden="true" /><span>Pause<span className="hidden sm:inline"> Test</span></span></button>
        <button type="button" className={btn.primary} onClick={() => setConfirming(true)}><span>Submit<span className="hidden sm:inline"> Section</span></span></button>
      </header>

      {section.calculator && (
        <p className={cx('flex items-center justify-center gap-2 border-b border-rule px-3 py-1.5 text-xs font-semibold uppercase tracking-widest', section.calculator === 'none' ? 'bg-bad-wash text-bad' : 'bg-good-wash text-good')}>
          {section.calculator === 'none' ? <Ban size={14} aria-hidden="true" /> : <Calculator size={14} aria-hidden="true" />}
          {section.calculator === 'none' ? 'No calculator in this section' : 'Calculator permitted in this section'}
        </p>
      )}

      <div className={cx('min-h-0 flex-1 overflow-y-auto', section.passage ? 'lg:grid lg:grid-cols-2 lg:overflow-hidden' : '')} aria-hidden={session.paused || confirming || undefined}>
        {section.passage && (
          <div className="max-h-[44dvh] overflow-y-auto border-b border-rule bg-sheet px-4 py-5 sm:px-8 lg:h-full lg:max-h-none lg:border-b-0 lg:border-r">
            <div className="mx-auto max-w-[34rem]"><PassageView passage={section.passage} marked={marked} focus={section.passage.numbered ? undefined : position + 1} /></div>
          </div>
        )}

        <div ref={questionPane} className={cx('px-4 py-5 sm:px-8', section.passage ? 'lg:h-full lg:overflow-y-auto' : 'mx-auto w-full max-w-3xl')}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-quiet">Question {position + 1} of {section.questions.length}</h2>
            <div className="flex gap-1">
              {question.kind === 'choice' && (
                <button type="button" aria-pressed={striking} onClick={() => setStriking(!striking)} className={cx(btn.quiet, 'min-h-9 px-2.5', striking && 'bg-navy text-white hover:bg-navy-deep')}>
                  <Strikethrough size={16} aria-hidden="true" /> Strike-through
                </button>
              )}
              <button type="button" aria-pressed={session.flags.includes(question.id)} onClick={() => update((s) => toggleFlag(s, question.id))} className={cx(btn.quiet, 'min-h-9 px-2.5', session.flags.includes(question.id) && 'bg-mark text-ink hover:bg-mark')}>
                {session.flags.includes(question.id) ? <BookmarkCheck size={16} aria-hidden="true" /> : <Bookmark size={16} aria-hidden="true" />}
                {session.flags.includes(question.id) ? 'Flagged' : 'Flag for Review'}
              </button>
            </div>
          </div>

          <QuestionBody key={question.id} question={question} number={position + 1} fill={fill} response={session.answers[question.id]} struck={session.strikes[question.id] ?? []} striking={striking}
            onAnswer={(value) => update((s) => answer(s, question.id, value))} onStrike={(i) => update((s) => toggleStrike(s, question.id, i))} />

          <nav aria-label="Questions in this section" className="mt-8 border-t border-rule pt-4">
            <div className="flex items-center justify-between gap-2">
              <button type="button" className={btn.secondary} disabled={position === 0} onClick={() => update((s) => goTo(s, position - 1, test))}><ChevronLeft size={16} aria-hidden="true" /> Previous</button>
              {position < section.questions.length - 1
                ? <button type="button" className={btn.primary} onClick={() => update((s) => goTo(s, position + 1, test))}>Next <ChevronRight size={16} aria-hidden="true" /></button>
                : <button type="button" className={btn.primary} onClick={() => setConfirming(true)}>Submit Section</button>}
            </div>
            <ol className="mt-4 flex list-none flex-wrap gap-1.5 p-0">
              {section.questions.map((q, i) => {
                const done = !!session.answers[q.id];
                const flag = session.flags.includes(q.id);
                return (
                  <li key={q.id}>
                    <button type="button" onClick={() => update((s) => goTo(s, i, test))} aria-current={i === position ? 'true' : undefined}
                      aria-label={`Question ${i + 1}${done ? ', answered' : ', not answered'}${flag ? ', flagged' : ''}`}
                      className={cx('relative grid size-10 place-items-center rounded-sm border text-sm font-semibold tabular-nums',
                        i === position ? 'border-navy bg-navy text-white' : done ? 'border-navy bg-navy-wash text-navy' : 'border-rule bg-sheet text-ink hover:border-navy')}>
                      {i + 1}
                      {flag && <Bookmark size={15} aria-hidden="true" className="absolute -right-1.5 -top-2 fill-mark text-ink" />}
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>
        </div>
      </div>

      {session.paused && (
        <Dialog title="Test paused">
          <p>Your time is stopped and the questions are hidden. Everything you have answered is saved in this browser.</p>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <button type="button" className={btn.secondary} onClick={quit}>Quit without scoring</button>
            <button type="button" className={btn.primary} autoFocus onClick={() => update(resume)}><Play size={16} aria-hidden="true" /> Resume Test</button>
          </div>
        </Dialog>
      )}

      {confirming && !session.paused && (
        <Dialog title={`Submit ${section.title}?`}>
          {unanswered > 0
            ? <p>You have left <b>{unanswered}</b> question{unanswered === 1 ? '' : 's'} unanswered. There is no penalty for a wrong answer, so it is worth answering every one.</p>
            : <p>You have answered every question in this section.</p>}
          {flagged > 0 && <p className="mt-2">You flagged <b>{flagged}</b> question{flagged === 1 ? '' : 's'} to look at again.</p>}
          <p className="mt-2 text-sm text-quiet">{isLastSection ? 'This is the last section. Submitting it finishes the test and shows your results.' : 'Once a section is submitted you cannot go back to it.'}</p>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <button type="button" className={btn.secondary} autoFocus onClick={() => setConfirming(false)}><Undo2 size={16} aria-hidden="true" /> Keep working</button>
            <button type="button" className={btn.primary} onClick={() => { setConfirming(false); update((s) => submitSection(s, test)); }}>Submit Section</button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

/** One question: its text, then either four choices or the answer boxes. */
function QuestionBody({ question, number, fill, response, struck, striking, onAnswer, onStrike }: {
  question: Question; number: number; fill: (text: string) => string; response: string | undefined; struck: number[]; striking: boolean;
  onAnswer: (value: string) => void; onStrike: (choice: number) => void;
}) {
  return (
    <div className="mt-4">
      <p className="flex gap-3 text-[17px] leading-relaxed">
        <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-sm bg-ink text-sm font-bold text-white" aria-hidden="true">{number}</span>
        <span id={`prompt-${question.id}`}><Rich text={fill(question.prompt)} /></span>
      </p>

      {question.kind === 'choice' ? (
        <div role="radiogroup" aria-labelledby={`prompt-${question.id}`} className="mt-5 space-y-2.5">
          {question.choices.map((choice, i) => {
            const chosen = response === String(i);
            const out = struck.includes(i);
            return (
              <div key={i} className="flex items-stretch gap-2">
                <label className={cx('flex min-h-12 flex-1 items-center gap-3 rounded-sm border px-3 py-2.5 transition-colors', chosen ? 'border-navy bg-navy-wash' : 'border-rule bg-sheet hover:border-navy', out && 'opacity-60')}>
                  <input type="radio" name={question.id} className="peer sr-only" checked={chosen} onChange={() => onAnswer(String(i))} />
                  {/* The bubble from an answer sheet: empty until chosen, then filled in. */}
                  <span className={cx('grid size-7 shrink-0 place-items-center rounded-full border-2 text-sm font-bold peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-navy', chosen ? 'border-navy bg-navy text-white' : 'border-ink text-ink')}>{LETTERS[i]}</span>
                  <span className={cx('leading-snug', out && 'line-through')}><Rich text={fill(choice)} /></span>
                </label>
                {striking && (
                  <button type="button" onClick={() => onStrike(i)} aria-pressed={out} aria-label={`${out ? 'Restore' : 'Cross out'} choice ${LETTERS[i]}`} title={out ? 'Restore this choice' : 'Cross out this choice'}
                    className={cx('grid w-11 shrink-0 place-items-center rounded-sm border', out ? 'border-navy bg-navy text-white' : 'border-rule bg-sheet text-quiet hover:border-navy hover:text-navy')}>
                    {out ? <Undo2 size={16} aria-hidden="true" /> : <Strikethrough size={16} aria-hidden="true" />}
                  </button>
                )}
              </div>
            );
          })}
          {response !== undefined && <button type="button" className="text-sm font-medium text-navy underline underline-offset-4" onClick={() => onAnswer('')}>Clear my answer</button>}
        </div>
      ) : (
        <div className="mt-5"><GridIn value={response ?? ''} onChange={onAnswer} /></div>
      )}
    </div>
  );
}

/** The page before each section: what it is, how long it lasts, and its directions. The clock has not started. */
function Cover({ test, session, section, onBegin, onQuit }: { test: TestDef; session: Session; section: Section; onBegin: () => void; onQuit: () => void }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-paper px-4 py-10">
      <div className="w-full max-w-xl rounded-sm border border-rule bg-sheet">
        <div className="border-b-2 border-navy px-6 py-5 text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-quiet">{test.title} · Section {session.sectionIndex + 1} of {session.sectionIds.length}</p>
          <h1 className="mt-2 font-serif text-2xl font-bold">{section.title}</h1>
          <p className="mt-2 text-sm font-semibold uppercase tracking-widest text-navy">{section.minutes} minutes, {section.questions.length} questions</p>
        </div>
        <div className="px-6 py-5">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-quiet">Directions</h2>
          <p className="mt-2 font-serif text-[15px] leading-relaxed">{section.directions}</p>
          {section.calculator && (
            <p className={cx('mt-4 flex items-center gap-2 rounded-sm px-3 py-2 text-sm font-semibold', section.calculator === 'none' ? 'bg-bad-wash text-bad' : 'bg-good-wash text-good')}>
              {section.calculator === 'none' ? <Ban size={16} aria-hidden="true" /> : <Calculator size={16} aria-hidden="true" />}
              {section.calculator === 'none' ? 'Put your calculator away for this section.' : 'You may use a calculator in this section.'}
            </p>
          )}
          <p className="mt-4 text-sm text-quiet">The clock starts when you begin. You can flag questions to return to and cross out choices you have ruled out. When time is up, the section is submitted as it stands.</p>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <button type="button" className={btn.quiet} onClick={onQuit}>{session.sectionIndex === 0 ? 'Back' : 'Quit without scoring'}</button>
            <button type="button" className={btn.primary} autoFocus onClick={onBegin}>Begin Section <ChevronRight size={16} aria-hidden="true" /></button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Dialog({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-20 grid place-items-center bg-paper/95 px-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="w-full max-w-md rounded-sm border border-rule bg-sheet p-6 shadow-lg">
        <h2 className="font-serif text-xl font-bold">{title}</h2>
        <div className="mt-3 leading-relaxed">{children}</div>
      </div>
    </div>
  );
}
