import type { CSSProperties, ReactNode } from 'react';
import { Icon } from './Icon';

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

/** A small figure with a label and an icon. Used in rows of three, where every tile is the same height. */
export function Stat({ icon, tone = 'sky', label, children }: { icon: string; tone?: 'sky' | 'mint' | 'coral' | 'grape' | 'accent' | 'primary'; label: string; children: ReactNode }) {
  return (
    <Card className="stat">
      <div className="stat-head"><span className={`chip ${tone}`}><Icon name={icon} size={18} /></span>{label}</div>
      {children}
    </Card>
  );
}

/**
 * A waypoint marker: a ring that fills clockwise with mastery, with a short label in the middle.
 * `value` is 0 to 1. Pass `done` for the "mastered" look.
 */
export function Ring({ value, done, children, label }: { value: number; done?: boolean; children?: ReactNode; label?: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <span className={`ring ${done ? 'done' : ''}`} style={{ '--v': pct } as CSSProperties} role="img" aria-label={label ?? `${pct}% mastery`}>
      <span>{children ?? pct}</span>
    </span>
  );
}

// Patch outlines on a 72 by 72 grid. Each family of badge has its own shape, like patches on a pack.
const PATCH_SHAPES = {
  circle: 'M36 3a33 33 0 1 1 0 66a33 33 0 1 1 0-66z',
  hex: 'M36 3 66 20v32L36 69 6 52V20z',
  shield: 'M36 3 66 14v24c0 16-14 26-30 31C20 64 6 54 6 38V14z',
  diamond: 'M36 3 69 36 36 69 3 36z',
  peak: 'M36 3 68 27 56 66H16L4 27z',
} as const;
export type PatchShape = keyof typeof PATCH_SHAPES;

/** A badge drawn as a stitched patch. Locked patches are blank with a lock. */
export function Patch({ shape, icon, earned }: { shape: PatchShape; icon: string; earned: boolean }) {
  const d = PATCH_SHAPES[shape];
  return (
    <span className={`patch ${earned ? 'earned' : ''}`} data-shape={shape}>
      <svg viewBox="0 0 72 72" width="72" height="72" aria-hidden="true" focusable="false">
        <path className="patch-edge" d={d} />
        <path className="patch-fill" d={d} transform="translate(36 36) scale(.88) translate(-36 -36)" />
        <path className="patch-stitch" d={d} transform="translate(36 36) scale(.74) translate(-36 -36)" />
      </svg>
      <Icon name={earned ? icon : 'lock'} size={26} />
    </span>
  );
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
