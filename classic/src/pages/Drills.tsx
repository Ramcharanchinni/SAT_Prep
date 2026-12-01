// Section drills: sit one section by itself, against its own clock.
import { Ban, BookOpen, Calculator, PenLine, Sigma } from 'lucide-react';
import { useState } from 'react';
import { btn, cx, Eyebrow } from '../components/ui';
import type { SectionId, TestDef } from '../lib/types';

export function Drills({ test, onStart }: { test: TestDef; onStart: (sections: SectionId[]) => void }) {
  // Math has two parts, and the student chooses which one to drill.
  const [math, setMath] = useState<'math-nc' | 'math-calc'>('math-nc');
  const section = (id: SectionId) => test.sections.find((s) => s.id === id)!;
  const size = (id: SectionId) => `${section(id).questions.length} questions · ${section(id).minutes} minutes`;

  return (
    <div>
      <Eyebrow>Section drills</Eyebrow>
      <h1 className="mt-3 font-serif text-3xl font-bold tracking-tight sm:text-4xl">Practise one section at a time.</h1>
      <p className="mt-3 max-w-prose text-lg leading-relaxed text-quiet">A drill is timed like the real section and is marked as soon as you submit it. Drills show a raw score and a full review; scaled scores come from a full test.</p>

      <div className="mt-8 grid gap-5 md:grid-cols-3">
        <Card icon={<BookOpen size={22} aria-hidden="true" />} title="Reading" meta={size('reading')} text="One long passage with numbered lines. Questions ask what the passage says, what it implies and which lines prove it." onStart={() => onStart(['reading'])} />
        <Card icon={<PenLine size={22} aria-hidden="true" />} title="Writing and Language" meta={size('writing')} text="A passage with underlined portions to revise for grammar, punctuation, word choice and the flow of ideas." onStart={() => onStart(['writing'])} />
        <Card icon={<Sigma size={22} aria-hidden="true" />} title="Math" meta={size(math)} text={math === 'math-nc' ? 'Multiple-choice algebra done by hand, with no calculator.' : 'Questions where you work out a number and enter it in the answer boxes.'} onStart={() => onStart([math])}>
          <div role="radiogroup" aria-label="Which Math section" className="mt-4 grid grid-cols-2 rounded-sm border border-rule p-0.5 text-sm font-semibold">
            {([['math-nc', 'No-Calculator', <Ban key="i" size={15} aria-hidden="true" />], ['math-calc', 'Calculator Permitted', <Calculator key="i" size={15} aria-hidden="true" />]] as const).map(([id, label, icon]) => (
              <button key={id} type="button" role="radio" aria-checked={math === id} onClick={() => setMath(id)} className={cx('flex min-h-10 items-center justify-center gap-1.5 rounded-xs px-2 py-1.5 leading-tight', math === id ? 'bg-navy text-white' : 'text-ink hover:bg-navy-wash')}>
                {icon}{label}
              </button>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

function Card({ icon, title, meta, text, onStart, children }: { icon: React.ReactNode; title: string; meta: string; text: string; onStart: () => void; children?: React.ReactNode }) {
  return (
    <section className="flex flex-col rounded-sm border border-rule bg-sheet p-5">
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-sm bg-navy-wash text-navy">{icon}</span>
        <div><h2 className="font-serif text-lg font-bold leading-tight">{title}</h2><p className="text-xs font-semibold uppercase tracking-wider text-quiet">{meta}</p></div>
      </div>
      <p className="mt-4 text-sm leading-relaxed text-quiet">{text}</p>
      {children}
      {/* Pushed to the bottom, so the three buttons line up whatever the cards hold. */}
      <div className="mt-auto pt-5"><button type="button" className={cx(btn.primary, 'w-full')} onClick={onStart}>Start drill</button></div>
    </section>
  );
}
