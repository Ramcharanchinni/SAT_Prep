import type { ReactNode } from 'react';

export function Bar({ value, tone }: { value: number; tone?: 'good' | 'warn' | 'bad' }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  const t = tone ?? (pct >= 80 ? 'good' : pct >= 50 ? 'warn' : 'bad');
  return (
    <div className="bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <div className={`bar-fill ${t}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`card ${className}`}>{children}</section>;
}

export function Pill({ children, tone = 'neutral' }: { children: ReactNode; tone?: string }) {
  return <span className={`pill ${tone}`}>{children}</span>;
}

export function Modal({ title, children, actions }: { title: string; children: ReactNode; actions: ReactNode }) {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={title}>
      <div className="modal">
        <h2>{title}</h2>
        <div>{children}</div>
        <div className="row gap end wrap modal-actions">{actions}</div>
      </div>
    </div>
  );
}

export function Multiline({ text }: { text: string }) {
  return <>{text.split('\n').map((l, i) => <p key={i} className="passage-line">{l}</p>)}</>;
}


/** Decorative only. Positions are fixed per piece so renders are stable; CSS hides it for reduced motion. */
export function Confetti({ pieces = 26 }: { pieces?: number }) {
  return (
    <div className="confetti" aria-hidden="true">
      {Array.from({ length: pieces }, (_, i) => (
        <span key={i} className={`c${i % 5}`} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 9) * 0.12}s`, animationDuration: `${2.2 + (i % 5) * 0.35}s` }} />
      ))}
    </div>
  );
}

/** Step dots for lessons and the walkthrough. */
export function Dots({ total, current }: { total: number; current: number }) {
  return (
    <div className="dots" role="img" aria-label={`Step ${current + 1} of ${total}`}>
      {Array.from({ length: total }, (_, i) => <span key={i} className={i === current ? 'cur' : i < current ? 'done' : ''} />)}
    </div>
  );
}
