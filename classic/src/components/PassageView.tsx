// A passage, shown the way a test booklet prints it.
// Reading passages are set in fixed lines with a number every five, so "line 23" means the same
// words on every screen. Writing passages flow normally and carry numbered, underlined portions.
import { Fragment, useMemo } from 'react';
import { layout } from '../lib/passage';
import type { Passage } from '../lib/types';
import { cx } from './ui';

interface Props {
  passage: Passage;
  /** Line numbers the current question points at; they are marked in the margin. */
  marked?: Set<number>;
  /** In a Writing passage, the number of the underlined portion the current question asks about. */
  focus?: number;
}

export function PassageView({ passage, marked, focus }: Props) {
  const lines = useMemo(() => (passage.numbered ? layout(passage.paragraphs) : []), [passage]);
  return (
    <article className="font-serif">
      <h2 className="font-sans text-xs font-semibold uppercase tracking-widest text-quiet">{passage.title}</h2>
      <p className={cx('mt-3 text-sm leading-relaxed text-quiet', passage.numbered ? 'italic' : 'text-center text-lg font-bold not-italic text-ink')}>{passage.intro}</p>

      {passage.numbered ? (
        // Each row is one printed line. The text never re-wraps; a very narrow screen scrolls sideways instead.
        <div className="mt-5 overflow-x-auto pb-2">
          <div className="mx-auto w-max text-[14px] leading-[1.75] sm:text-[15.5px]">
            {lines.map((line) => (
              <div key={line.n} className={cx('grid grid-cols-[2.9rem_auto] border-l-4', marked?.has(line.n) ? 'border-navy bg-mark' : 'border-transparent')}>
                <span className="select-none pr-2 text-right font-sans text-[11px] font-semibold leading-[2.2] text-quiet sm:leading-[2.45]" aria-hidden={line.n % 5 !== 0}>
                  {line.n % 5 === 0 && (line.n === 5 ? <><span className="mr-0.5 font-normal italic">Line</span>5</> : line.n)}
                </span>
                <span className={cx('whitespace-pre pr-3', line.indent && 'pl-[1.6em]')}>{line.text}</span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="mt-5 space-y-4 text-[15px] leading-[1.9] sm:text-base">
          {passage.paragraphs.map((text, i) => <p key={i} className="indent-6">{underlined(text, focus)}</p>)}
        </div>
      )}
    </article>
  );
}

/** Turns [[3|its soil]] into an underlined portion with its question number in a small box. */
function underlined(text: string, focus?: number) {
  return text.split(/(\[\[\d+\|[^\]]+\]\])/g).map((part, i) => {
    const m = /^\[\[(\d+)\|([^\]]+)\]\]$/.exec(part);
    if (!m) return <Fragment key={i}>{part}</Fragment>;
    const n = Number(m[1]);
    return (
      <span key={i} id={`portion-${n}`} className={cx('rounded-xs', n === focus && 'bg-mark')}>
        <span className="mr-1 inline-block min-w-5 rounded-xs border border-ink px-1 text-center indent-0 align-baseline font-sans text-[11px] font-bold leading-4 not-italic" aria-label={`Question ${n}`}>{n}</span>
        <span className="underline decoration-ink decoration-1 underline-offset-4">{m[2]}</span>
      </span>
    );
  });
}
