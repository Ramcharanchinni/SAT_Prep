// The frame every field lab sits in: what to do, the thing to play with, the tasks, and what to take away.
import type { ReactNode } from 'react';
import { controlValues, type Control } from '../../core/labs';
import { Icon } from '../components/Icon';

/** Minus signs and tidy decimals, the way the lessons write numbers. */
export function num(n: number, places = 2): string {
  const r = Math.round(n * 10 ** places) / 10 ** places;
  return String(Object.is(r, -0) ? 0 : r).replace('-', '−');
}

/** A slider with a step button on each side, so it works with a thumb, a mouse or the keyboard. */
export function Slider({ control, value, onChange }: { control: Control; value: number; onChange: (v: number) => void }) {
  const values = controlValues(control);
  const at = Math.max(0, values.findIndex((v) => Math.abs(v - value) < 1e-9));
  const set = (i: number) => onChange(values[Math.max(0, Math.min(values.length - 1, i))]);
  const id = `lab-${control.key}`;
  return (
    <div className="lab-slider">
      <label htmlFor={id}>{control.label}<output htmlFor={id}>{num(value)}{control.unit ?? ''}</output></label>
      <div className="lab-slider-row">
        <button type="button" className="secondary step-btn" onClick={() => set(at - 1)} disabled={at === 0} aria-label={`${control.label}: one step down`}>−</button>
        <input id={id} type="range" min={0} max={values.length - 1} step={1} value={at} onChange={(e) => set(Number(e.target.value))} aria-valuetext={`${num(value)}${control.unit ?? ''}`} />
        <button type="button" className="secondary step-btn" onClick={() => set(at + 1)} disabled={at === values.length - 1} aria-label={`${control.label}: one step up`}>+</button>
      </div>
    </div>
  );
}

/** Live facts about what is on screen, as label and value pairs. */
export function Readouts({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="lab-readouts">
      {rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
    </dl>
  );
}

interface ShellProps {
  title: string;
  blurb: string;
  /** Each task and whether it has been cleared. A cleared task stays cleared. */
  tasks: { text: string; done: boolean }[];
  takeaway: string;
  children: ReactNode;
}

export function LabShell({ title, blurb, tasks, takeaway, children }: ShellProps) {
  const cleared = tasks.filter((t) => t.done).length;
  const all = cleared === tasks.length;
  const next = tasks.findIndex((t) => !t.done);
  return (
    <div className="lab">
      <p className="lab-blurb">{blurb}</p>
      {/* The task in hand sits beside the controls, so on a phone nobody has to scroll down to the list to read it. */}
      {!all && <p className="lab-now"><b>Task {next + 1} of {tasks.length}</b><span>{tasks[next].text}</span></p>}
      <div className="lab-body">{children}</div>
      <div className="lab-tasks">
        <div className="lab-tasks-head"><b>Field tasks</b><span className="mono" aria-live="polite">{cleared} of {tasks.length} cleared</span></div>
        <ol>
          {tasks.map((t, i) => (
            <li key={i} className={t.done ? 'done' : ''}>
              <span className="task-mark" aria-hidden="true">{t.done ? <Icon name="check" size={16} /> : i + 1}</span>
              <span>{t.text}{t.done && <span className="sr-only"> (cleared)</span>}</span>
            </li>
          ))}
        </ol>
      </div>
      {all && (
        <div className="lab-takeaway reveal" role="status">
          <span className="lab-stamp">Cleared</span>
          <div><b>{title}: what to remember</b><p>{takeaway}</p></div>
        </div>
      )}
    </div>
  );
}
