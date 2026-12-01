// The four answer boxes of a student-produced response question.
// Each box takes one character: a digit, a decimal point or a fraction bar.
import { useRef } from 'react';
import { GRID_BOXES, readGrid } from '../lib/gridin';
import { cx } from './ui';

/** `value` is the four boxes as one string, with a space for an empty box. */
export function GridIn({ value, onChange, disabled }: { value: string; onChange: (value: string) => void; disabled?: boolean }) {
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  const chars = Array.from({ length: GRID_BOXES }, (_, i) => (value[i] && value[i] !== ' ' ? value[i] : ''));
  const typed = chars.join('');
  const check = typed ? readGrid(typed) : null;

  function set(i: number, ch: string) {
    const next = [...chars];
    next[i] = ch;
    const joined = next.map((c) => c || ' ').join('');
    onChange(joined.trim() ? joined : '');
  }
  function onKey(i: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace' && !chars[i] && i > 0) { e.preventDefault(); set(i - 1, ''); boxes.current[i - 1]?.focus(); }
    if (e.key === 'ArrowLeft' && i > 0) boxes.current[i - 1]?.focus();
    if (e.key === 'ArrowRight' && i < GRID_BOXES - 1) boxes.current[i + 1]?.focus();
  }
  function onInput(i: number, raw: string) {
    const ch = raw.replace(/[^0-9./]/g, '').slice(-1); // keep the last allowed character typed
    set(i, ch);
    if (ch && i < GRID_BOXES - 1) boxes.current[i + 1]?.focus();
  }

  return (
    <fieldset disabled={disabled} className="m-0 border-0 p-0">
      <legend className="mb-2 text-sm font-semibold">Your answer</legend>
      <div className="flex gap-2">
        {chars.map((ch, i) => (
          <input
            key={i} ref={(el) => { boxes.current[i] = el; }} value={ch} inputMode="decimal" autoComplete="off" maxLength={2}
            aria-label={`Answer box ${i + 1} of ${GRID_BOXES}`}
            onChange={(e) => onInput(i, e.target.value)} onKeyDown={(e) => onKey(i, e)} onFocus={(e) => e.target.select()}
            className="size-12 rounded-sm border-2 border-rule bg-sheet text-center font-sans text-xl font-semibold tabular-nums text-ink focus:border-navy sm:size-14 sm:text-2xl"
          />
        ))}
      </div>
      <p role="status" className={cx('mt-2 min-h-5 text-sm', check && !check.ok ? 'font-medium text-bad' : 'text-quiet')}>
        {!check ? 'Use digits, a decimal point or a fraction bar, for example 80, 2.25 or 9/4.' : check.ok ? <>Recorded as <b className="font-semibold text-ink">{check.text}</b>.</> : check.error}
      </p>
    </fieldset>
  );
}
