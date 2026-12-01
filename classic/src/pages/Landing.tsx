// The front page: what the paper-format SAT is, and three ways to start.
import { ArrowRight, BookOpen, Calculator, ListChecks, PlayCircle } from 'lucide-react';
import { btn, cx, Eyebrow, Panel } from '../components/ui';
import { clock, type Attempt, type Session } from '../lib/session';
import { FULL_TEST, SECTION_ORDER, type TestDef } from '../lib/types';

interface Props {
  test: TestDef;
  /** The sitting in progress, if there is one. */
  session: Session | null;
  history: Attempt[];
  onStartFull: () => void;
  onResume: () => void;
}

export function Landing({ test, session, history, onStartFull, onResume }: Props) {
  const minutes = test.sections.reduce((a, s) => a + s.minutes, 0);
  const questions = test.sections.reduce((a, s) => a + s.questions.length, 0);
  return (
    <div className="space-y-10">
      {session && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-navy bg-navy-wash px-5 py-4">
          <p className="text-sm"><b className="font-semibold">You have a test in progress.</b> Section {session.sectionIndex + 1} of {session.sectionIds.length}, {clock(session.remaining)} left in it. Your answers are saved.</p>
          <button type="button" className={btn.primary} onClick={onResume}><PlayCircle size={18} aria-hidden="true" /> Resume Test</button>
        </div>
      )}

      <section className="grid items-start gap-8 lg:grid-cols-[1.15fr_1fr]">
        <div>
          <Eyebrow>Paper-format practice</Eyebrow>
          <h1 className="mt-3 font-serif text-4xl font-bold leading-tight tracking-tight sm:text-5xl">The classic SAT, the way it was printed.</h1>
          <p className="mt-5 max-w-prose text-lg leading-relaxed text-quiet">
            Long passages with numbered lines. Four timed sections. A score out of 1600. This site lets you practise the paper-and-pencil SAT in the format it was given in: Evidence-Based Reading and Writing, then Math, three hours in all.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <button type="button" className={cx(btn.primary, 'px-6 text-base')} onClick={onStartFull}>Take Full Practice Test <ArrowRight size={18} aria-hidden="true" /></button>
            <a href="#/drills" className={cx(btn.secondary, 'no-underline')}><ListChecks size={18} aria-hidden="true" /> Section Drills</a>
            <a href="#/calculator" className={cx(btn.secondary, 'no-underline')}><Calculator size={18} aria-hidden="true" /> Score Calculator</a>
          </div>
          <p className="mt-4 text-sm text-quiet">
            The practice test available now is the <b className="font-semibold text-ink">{test.title}</b>: all four sections in miniature, {questions} questions in about {minutes} minutes. It reports an estimated score on the 1600 scale.
          </p>
        </div>

        {/* The format, laid out like the table on the cover of a test booklet. */}
        <div className="rounded-sm border border-rule bg-sheet">
          <div className="border-b-2 border-navy px-5 py-4 text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-quiet">Test format</p>
            <p className="mt-1 font-serif text-xl font-bold">3 hours · 154 questions · 400–1600</p>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-rule text-left text-xs uppercase tracking-wider text-quiet">
                <th scope="col" className="px-5 py-2.5 font-semibold">Section</th>
                <th scope="col" className="px-3 py-2.5 text-right font-semibold">Questions</th>
                <th scope="col" className="px-5 py-2.5 text-right font-semibold">Minutes</th>
              </tr>
            </thead>
            <tbody>
              {SECTION_ORDER.map((id) => (
                <tr key={id} className="border-b border-rule-soft">
                  <th scope="row" className="px-5 py-3 text-left font-serif font-normal">{FULL_TEST[id].title}</th>
                  <td className="px-3 py-3 text-right tabular-nums">{FULL_TEST[id].questions}</td>
                  <td className="px-5 py-3 text-right tabular-nums">{FULL_TEST[id].minutes}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <dl className="grid grid-cols-2 text-sm">
            <div className="border-r border-rule px-5 py-4"><dt className="text-xs font-semibold uppercase tracking-wider text-quiet">Reading and Writing</dt><dd className="mt-1 font-serif text-lg font-bold">200–800</dd></div>
            <div className="px-5 py-4"><dt className="text-xs font-semibold uppercase tracking-wider text-quiet">Math</dt><dd className="mt-1 font-serif text-lg font-bold">200–800</dd></div>
          </dl>
        </div>
      </section>

      <section className="grid gap-5 md:grid-cols-3">
        <Panel title="How the test runs">
          <ul className="list-none space-y-3 p-0 text-sm leading-relaxed">
            <li className="flex gap-3"><BookOpen size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-navy" /> The passage stays on the left while you work through its questions on the right.</li>
            <li className="flex gap-3"><ListChecks size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-navy" /> Flag a question to come back to, and cross out choices you have ruled out.</li>
            <li className="flex gap-3"><Calculator size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-navy" /> Math comes in two parts: one without a calculator, one with.</li>
          </ul>
        </Panel>
        <Panel title="How it is scored">
          <p className="text-sm leading-relaxed">Each correct answer adds one point to your raw score, and nothing is taken off for a wrong one. Raw scores are converted to two section scores from 200 to 800, which add up to a total from 400 to 1600.</p>
          <a href="#/calculator" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-navy">Try the score calculator <ArrowRight size={14} aria-hidden="true" /></a>
        </Panel>
        <Panel title="Your past scores">
          {history.length === 0 ? (
            <p className="text-sm leading-relaxed text-quiet">Nothing yet. When you finish a test or a drill, your result is kept here, in this browser.</p>
          ) : (
            <ul className="list-none space-y-2 p-0 text-sm">
              {history.slice(0, 4).map((a) => (
                <li key={a.id}>
                  <a href={`#/results/${a.id}`} className="flex items-baseline justify-between gap-3 rounded-sm px-2 py-1.5 text-ink no-underline hover:bg-navy-wash">
                    <span>{new Date(a.finishedAt).toLocaleDateString()} · {a.mode === 'full' ? 'Full test' : a.sections.map((s) => s.title.replace(' Test', '')).join(', ')}</span>
                    <b className="font-semibold tabular-nums text-navy">{a.scores ? a.scores.total : `${a.sections.reduce((n, s) => n + s.correct, 0)}/${a.sections.reduce((n, s) => n + s.total, 0)}`}</b>
                  </a>
                </li>
              ))}
              <li><a href="#/results" className="inline-flex items-center gap-1 px-2 pt-1 text-sm font-semibold text-navy">All results <ArrowRight size={14} aria-hidden="true" /></a></li>
            </ul>
          )}
        </Panel>
      </section>
    </div>
  );
}
