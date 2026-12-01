// The score calculator: type in how many questions you got right, and see the classic 1600-scale score.
import { useState } from 'react';
import { Eyebrow, Panel } from '../components/ui';
import { RAW_MAX, scale } from '../lib/scoring';

const FIELDS = [
  { key: 'reading', label: 'Reading', max: RAW_MAX.reading },
  { key: 'writing', label: 'Writing and Language', max: RAW_MAX.writing },
  { key: 'math', label: 'Math (both parts together)', max: RAW_MAX.math },
] as const;

export function ScoreCalculator() {
  const [raw, setRaw] = useState({ reading: 40, writing: 33, math: 44 });
  const scores = scale(raw);
  const set = (key: keyof typeof raw, value: number, max: number) => setRaw({ ...raw, [key]: Math.min(max, Math.max(0, Math.round(Number.isFinite(value) ? value : 0))) });

  return (
    <div>
      <Eyebrow>Score calculator</Eyebrow>
      <h1 className="mt-3 font-serif text-3xl font-bold tracking-tight sm:text-4xl">From raw score to 1600.</h1>
      <p className="mt-3 max-w-prose text-lg leading-relaxed text-quiet">Enter the number of questions you answered correctly in each part of a paper-format practice test.</p>

      <div className="mt-8 grid items-start gap-5 lg:grid-cols-2">
        <Panel title="Questions answered correctly">
          <div className="space-y-6">
            {FIELDS.map((f) => (
              <div key={f.key}>
                <div className="flex items-end justify-between gap-3">
                  <label htmlFor={`raw-${f.key}`} className="text-sm font-semibold">{f.label}</label>
                  <span className="flex items-baseline gap-1.5 text-sm text-quiet">
                    <input id={`raw-${f.key}`} type="number" inputMode="numeric" min={0} max={f.max} value={raw[f.key]} onChange={(e) => set(f.key, e.target.valueAsNumber, f.max)}
                      className="w-20 rounded-sm border border-rule bg-sheet px-2 py-1.5 text-right text-lg font-semibold tabular-nums text-ink" />
                    out of {f.max}
                  </span>
                </div>
                <input type="range" min={0} max={f.max} value={raw[f.key]} onChange={(e) => set(f.key, e.target.valueAsNumber, f.max)} aria-label={`${f.label}, slider`} className="mt-3 w-full accent-navy" />
              </div>
            ))}
          </div>
        </Panel>

        <div className="rounded-sm border border-rule bg-sheet" aria-live="polite">
          <div className="border-b-2 border-navy px-5 py-6 text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-quiet">Total score</p>
            <p className="mt-1 font-serif text-6xl font-bold tabular-nums text-navy">{scores.total}</p>
            <p className="mt-1 text-sm text-quiet">on a scale of 400 to 1600</p>
          </div>
          <dl className="grid grid-cols-2">
            <div className="border-b border-r border-rule px-5 py-4"><dt className="text-xs font-semibold uppercase tracking-wider text-quiet">Evidence-Based Reading and Writing</dt><dd className="mt-1 font-serif text-3xl font-bold tabular-nums">{scores.ebrw}</dd></div>
            <div className="border-b border-rule px-5 py-4"><dt className="text-xs font-semibold uppercase tracking-wider text-quiet">Math</dt><dd className="mt-1 font-serif text-3xl font-bold tabular-nums">{scores.math}</dd></div>
            <div className="border-r border-rule px-5 py-4"><dt className="text-xs font-semibold uppercase tracking-wider text-quiet">Reading test score</dt><dd className="mt-1 text-xl font-semibold tabular-nums">{scores.readingTest} <span className="text-sm font-normal text-quiet">of 40</span></dd></div>
            <div className="px-5 py-4"><dt className="text-xs font-semibold uppercase tracking-wider text-quiet">Writing test score</dt><dd className="mt-1 text-xl font-semibold tabular-nums">{scores.writingTest} <span className="text-sm font-normal text-quiet">of 40</span></dd></div>
          </dl>
        </div>
      </div>

      <Panel title="How the conversion works" className="mt-5">
        <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed">
          <li>Your Reading raw score (0 to 52) and your Writing raw score (0 to 44) are each converted to a test score from 10 to 40.</li>
          <li>The two test scores are added and multiplied by 10. That is your Evidence-Based Reading and Writing score, from 200 to 800.</li>
          <li>Your Math raw score (0 to 58, both parts together) is converted directly to a Math score from 200 to 800.</li>
          <li>The two section scores are added for a total from 400 to 1600.</li>
        </ol>
        <p className="mt-4 text-sm leading-relaxed text-quiet">Every real test has its own conversion table, so that a slightly harder test is not marked more harshly. This calculator uses a typical curve, so treat the result as an estimate: a real table could differ by a few tens of points.</p>
      </Panel>
    </div>
  );
}
