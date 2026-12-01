// The score report: scaled scores for a full test, raw scores for a drill, then every question
// with the student's answer, the right answer and a worked explanation.
import { ArrowRight, Check, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { PassageView } from '../components/PassageView';
import { Rich } from '../components/Rich';
import { btn, cx, Eyebrow, Panel } from '../components/ui';
import { readGrid } from '../lib/gridin';
import { fillLineRefs, layout } from '../lib/passage';
import { RAW_MAX } from '../lib/scoring';
import { clock, isCorrect, type Attempt } from '../lib/session';
import type { Question, Section, TestDef } from '../lib/types';

const LETTERS = ['A', 'B', 'C', 'D'];

interface Props {
  /** The attempt to show. Undefined when there are no results at all. */
  attempt: Attempt | undefined;
  test: TestDef | undefined;
  history: Attempt[];
  onClear: () => void;
  onStartFull: () => void;
}

export function Results({ attempt, test, history, onClear, onStartFull }: Props) {
  const [missedOnly, setMissedOnly] = useState(false);
  const [asking, setAsking] = useState(false);

  if (!attempt || !test) {
    return (
      <div>
        <Eyebrow>Results</Eyebrow>
        <h1 className="mt-3 font-serif text-3xl font-bold tracking-tight sm:text-4xl">No results yet.</h1>
        <p className="mt-3 max-w-prose text-lg leading-relaxed text-quiet">Finish a practice test or a section drill and your score report will appear here, with every question explained.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" className={btn.primary} onClick={onStartFull}>Take Full Practice Test <ArrowRight size={18} aria-hidden="true" /></button>
          <a href="#/drills" className={cx(btn.secondary, 'no-underline')}>Section Drills</a>
        </div>
      </div>
    );
  }

  const correct = attempt.sections.reduce((n, s) => n + s.correct, 0);
  const total = attempt.sections.reduce((n, s) => n + s.total, 0);
  const s = attempt.scores;

  return (
    <div className="space-y-8">
      <div>
        <Eyebrow>Score report · {new Date(attempt.finishedAt).toLocaleDateString(undefined, { dateStyle: 'long' })}</Eyebrow>
        <h1 className="mt-3 font-serif text-3xl font-bold tracking-tight sm:text-4xl">{attempt.testTitle}{attempt.mode === 'drill' ? ': section drill' : ''}</h1>
      </div>

      {s ? (
        <div className="grid items-stretch gap-5 lg:grid-cols-[1fr_1.4fr]">
          <div className="grid place-items-center rounded-sm border border-rule bg-sheet px-5 py-8 text-center">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-quiet">Estimated total score</p>
              <p className="mt-1 font-serif text-7xl font-bold tabular-nums text-navy">{s.total}</p>
              <p className="mt-1 text-sm text-quiet">on a scale of 400 to 1600</p>
            </div>
          </div>
          <div className="rounded-sm border border-rule bg-sheet">
            <Meter label="Evidence-Based Reading and Writing" value={s.ebrw} note={`Reading test score ${s.readingTest}, Writing test score ${s.writingTest}`} />
            <Meter label="Math" value={s.math} note="Both Math sections together" />
          </div>
        </div>
      ) : (
        <div className="rounded-sm border border-rule bg-sheet px-5 py-8 text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-quiet">Raw score</p>
          <p className="mt-1 font-serif text-6xl font-bold tabular-nums text-navy">{correct}<span className="text-3xl text-quiet"> / {total}</span></p>
          <p className="mt-2 text-sm text-quiet">A drill covers one section, so it has no scaled score. Take the full test for a score out of 1600.</p>
        </div>
      )}

      <Panel title="Section by section">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[30rem] text-sm">
            <thead>
              <tr className="border-b border-rule text-left text-xs uppercase tracking-wider text-quiet">
                <th scope="col" className="py-2 pr-3 font-semibold">Section</th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">Correct</th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">Time used</th>
                {attempt.projected && <th scope="col" className="py-2 pl-3 text-right font-semibold">On a full-length test</th>}
              </tr>
            </thead>
            <tbody>
              {attempt.sections.map((r) => {
                const bucket = r.id === 'reading' ? 'reading' : r.id === 'writing' ? 'writing' : 'math';
                return (
                  <tr key={r.id} className="border-b border-rule-soft last:border-0">
                    <th scope="row" className="py-3 pr-3 text-left font-serif font-normal">{r.title}</th>
                    <td className="px-3 py-3 text-right font-semibold tabular-nums">{r.correct} of {r.total}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{clock(r.seconds)}</td>
                    {attempt.projected && <td className="py-3 pl-3 text-right tabular-nums text-quiet">{r.id === 'math-calc' ? 'counted with Math above' : `about ${attempt.projected[bucket]} of ${RAW_MAX[bucket]}`}</td>}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {s && (
          <p className="mt-4 text-sm leading-relaxed text-quiet">
            <b className="font-semibold text-ink">Read this score as a rough guide.</b> This test has {total} questions and a real one has 154, so each answer here moves the result a long way. Your raw scores were stretched to full length and converted with a typical curve; a real test has its own table.
          </p>
        )}
      </Panel>

      <section>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="font-serif text-2xl font-bold">Answer review</h2>
          <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" className="size-4 accent-navy" checked={missedOnly} onChange={(e) => setMissedOnly(e.target.checked)} /> Show only the questions I missed</label>
        </div>
        <div className="mt-4 space-y-8">
          {attempt.sections.map((r) => {
            const section = test.sections.find((x) => x.id === r.id);
            return section ? <SectionReview key={r.id} section={section} answers={attempt.answers} missedOnly={missedOnly} /> : null;
          })}
        </div>
      </section>

      <Panel title="Past scores">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[26rem] text-sm">
            <thead>
              <tr className="border-b border-rule text-left text-xs uppercase tracking-wider text-quiet">
                <th scope="col" className="py-2 pr-3 font-semibold">Date</th><th scope="col" className="px-3 py-2 font-semibold">What you took</th><th scope="col" className="px-3 py-2 text-right font-semibold">Correct</th><th scope="col" className="py-2 pl-3 text-right font-semibold">Score</th>
              </tr>
            </thead>
            <tbody>
              {history.map((a) => (
                <tr key={a.id} className={cx('border-b border-rule-soft last:border-0', a.id === attempt.id && 'bg-navy-wash')}>
                  <td className="py-2.5 pr-3 tabular-nums">{new Date(a.finishedAt).toLocaleDateString()}</td>
                  <td className="px-3 py-2.5"><a href={`#/results/${a.id}`} className="font-medium text-navy">{a.mode === 'full' ? 'Full test' : a.sections.map((x) => x.title.replace(' Test', '')).join(', ')}</a></td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{a.sections.reduce((n, x) => n + x.correct, 0)} of {a.sections.reduce((n, x) => n + x.total, 0)}</td>
                  <td className="py-2.5 pl-3 text-right font-semibold tabular-nums">{a.scores ? a.scores.total : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {asking ? (
            <>
              <span className="text-sm font-medium">Delete all {history.length} saved result{history.length === 1 ? '' : 's'} from this browser? This cannot be undone.</span>
              <button type="button" className={btn.secondary} onClick={() => setAsking(false)}>Keep them</button>
              <button type="button" className={btn.danger} onClick={() => { setAsking(false); onClear(); }}>Delete</button>
            </>
          ) : (
            <button type="button" className={cx(btn.quiet, 'text-bad hover:bg-bad-wash')} onClick={() => setAsking(true)}><Trash2 size={16} aria-hidden="true" /> Clear past scores</button>
          )}
        </div>
      </Panel>
    </div>
  );
}

/** A section score drawn on its 200 to 800 scale. */
function Meter({ label, value, note }: { label: string; value: number; note: string }) {
  return (
    <div className="border-b border-rule px-5 py-5 last:border-0">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-semibold">{label}</h3>
        <p className="font-serif text-3xl font-bold tabular-nums">{value}</p>
      </div>
      <div className="mt-2 h-2.5 rounded-full bg-rule-soft" role="img" aria-label={`${value} on a scale from 200 to 800`}>
        <div className="h-full rounded-full bg-navy" style={{ width: `${((value - 200) / 600) * 100}%` }} />
      </div>
      <div className="mt-1 flex justify-between text-xs tabular-nums text-quiet"><span>200</span><span>{note}</span><span>800</span></div>
    </div>
  );
}

function SectionReview({ section, answers, missedOnly }: { section: Section; answers: Record<string, string>; missedOnly: boolean }) {
  const lines = useMemo(() => (section.passage?.numbered ? layout(section.passage.paragraphs) : undefined), [section]);
  const shown = section.questions.map((q, i) => ({ q, n: i + 1, right: isCorrect(q, answers[q.id]) })).filter((x) => !missedOnly || !x.right);
  return (
    <div>
      <h3 className="border-b-2 border-navy pb-2 font-serif text-lg font-bold">{section.title}</h3>
      {section.passage && (
        <details className="mt-3 rounded-sm border border-rule bg-sheet">
          <summary className="px-4 py-3 text-sm font-semibold text-navy">Show the passage</summary>
          <div className="border-t border-rule px-4 py-4 sm:px-6"><PassageView passage={section.passage} /></div>
        </details>
      )}
      {shown.length === 0 && <p className="mt-4 text-sm text-quiet">You answered every question in this section correctly.</p>}
      <ol className="mt-4 list-none space-y-4 p-0">
        {shown.map(({ q, n, right }) => {
          const fill = (t: string) => fillLineRefs(t, q.refs, section.passage, lines);
          const mine = answers[q.id];
          return (
            <li key={q.id} className={cx('rounded-sm border bg-sheet', right ? 'border-rule' : 'border-bad')}>
              <div className="flex gap-3 px-4 py-4 sm:px-5">
                <span className={cx('mt-0.5 grid size-7 shrink-0 place-items-center rounded-full text-white', right ? 'bg-good' : 'bg-bad')}>{right ? <Check size={16} aria-label="Correct" /> : <X size={16} aria-label="Incorrect" />}</span>
                <div className="min-w-0 flex-1">
                  <p className="leading-relaxed"><b className="font-semibold">{n}.</b> <Rich text={fill(q.prompt)} /></p>
                  <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                    <div className={cx('rounded-sm px-3 py-2', right ? 'bg-good-wash' : 'bg-bad-wash')}>
                      <dt className="text-xs font-semibold uppercase tracking-wider text-quiet">Your answer</dt>
                      <dd className="mt-0.5 font-medium">{show(q, mine, fill)}</dd>
                    </div>
                    <div className="rounded-sm bg-good-wash px-3 py-2">
                      <dt className="text-xs font-semibold uppercase tracking-wider text-quiet">Correct answer</dt>
                      <dd className="mt-0.5 font-medium">{q.kind === 'choice' ? <>{LETTERS[q.answer]}. <Rich text={fill(q.choices[q.answer])} /></> : q.accepted.join(' or ')}</dd>
                    </div>
                  </dl>
                  <div className="mt-4 border-t border-rule-soft pt-3">
                    <h4 className="text-xs font-semibold uppercase tracking-widest text-quiet">Step-by-step explanation</h4>
                    <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-[15px] leading-relaxed">
                      {q.explanation.map((step, i) => <li key={i}><Rich text={fill(step)} /></li>)}
                    </ol>
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** What the student answered, written out: "B. its", "9/4", or a note that the question was left blank. */
function show(q: Question, mine: string | undefined, fill: (t: string) => string) {
  if (mine === undefined || mine.trim() === '') return <span className="text-quiet">No answer</span>;
  if (q.kind === 'choice') return <>{LETTERS[Number(mine)]}. <Rich text={fill(q.choices[Number(mine)] ?? '')} /></>;
  const read = readGrid(mine);
  return read.ok ? read.text : mine.replace(/\s+/g, '');
}
