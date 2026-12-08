// Shared pieces of the site's chrome: buttons, the page frame, and the small "booklet" panel.
import { GraduationCap } from 'lucide-react';
import type { ReactNode } from 'react';

export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ');

const base = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-sm px-5 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50';
export const btn = {
  primary: `${base} bg-navy text-white hover:bg-navy-deep`,
  secondary: `${base} border border-rule bg-sheet text-ink hover:border-navy hover:text-navy`,
  quiet: `${base} px-3 text-navy hover:bg-navy-wash`,
  danger: `${base} border border-bad bg-sheet text-bad hover:bg-bad-wash`,
};

export type Go = (hash: string) => void;

const LINKS: [label: string, hash: string][] = [['Home', '#/'], ['Section Drills', '#/drills'], ['Score Calculator', '#/calculator'], ['Results', '#/results']];

/** The frame around every page except the test itself, which hides the site's navigation. */
export function Shell({ route, children }: { route: string; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b-2 border-navy bg-sheet">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
          <a href="#/" className="flex items-center gap-3 text-ink no-underline">
            <span className="grid size-9 place-items-center rounded-sm bg-navy text-white"><GraduationCap size={22} aria-hidden="true" /></span>
            <span className="font-serif text-lg font-bold tracking-tight">Classic SAT Prep</span>
          </a>
          <nav aria-label="Main" className="flex flex-wrap gap-x-1 text-sm font-medium">
            {LINKS.map(([label, hash]) => {
              const here = route === hash.slice(2) || (hash === '#/results' && route.startsWith('results'));
              return <a key={hash} href={hash} aria-current={here ? 'page' : undefined} className={cx('rounded-sm px-3 py-2 no-underline', here ? 'bg-navy text-white' : 'text-ink hover:bg-navy-wash hover:text-navy')}>{label}</a>;
            })}
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-10">{children}</main>
      <footer className="border-t border-rule">
        <p className="mx-auto max-w-5xl px-4 py-5 text-xs leading-relaxed text-quiet sm:px-6">
          SAT® is a trademark registered by the College Board, which is not affiliated with and does not endorse this site. All passages and questions are original. Your answers and scores are kept in this browser only.
        </p>
      </footer>
    </div>
  );
}

/** A panel with a ruled heading, like a box in a test booklet. */
export function Panel({ title, children, className }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={cx('rounded-sm border border-rule bg-sheet', className)}>
      {title && <h2 className="border-b border-rule px-5 py-3 text-xs font-semibold uppercase tracking-widest text-quiet">{title}</h2>}
      <div className="p-5">{children}</div>
    </section>
  );
}

/** Small capitals above a page title. */
export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="text-xs font-semibold uppercase tracking-widest text-navy">{children}</p>;
}
