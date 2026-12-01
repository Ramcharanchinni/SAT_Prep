// The app's own icon set: one stroke weight, drawn for this product, no emoji.
// Icons are decorative by default; pass `label` when an icon stands alone with no text beside it.
import type { ReactNode } from 'react';

const P: Record<string, ReactNode> = {
  tent: <><path d="M3 20h18" /><path d="M12 5 4 20" /><path d="m12 5 8 15" /><path d="m12 12-3 8" /><path d="m12 12 3 8" /><path d="M12 5V2.5l3 1-3 1" /></>,
  mountain: <><path d="m2 20 7-12 4 6 2-3 7 9z" /><path d="M9 8V3l4 1.5L9 6" /></>,
  pencil: <><path d="m4 20 1-5L16 4l4 4L9 19z" /><path d="m14 6 4 4" /></>,
  stopwatch: <><circle cx="12" cy="14" r="7" /><path d="M12 14v-4" /><path d="M10 3h4" /><path d="M12 3v4" /><path d="m18.5 7.5 1.5-1.5" /></>,
  chart: <><path d="M3 20h18" /><path d="m4 16 5-6 4 3 6-8" /><path d="M15 5h4v4" /></>,
  sliders: <><path d="M4 7h10" /><path d="M18 7h2" /><path d="M4 17h2" /><path d="M10 17h10" /><circle cx="16" cy="7" r="2" /><circle cx="8" cy="17" r="2" /></>,
  target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></>,
  loop: <><path d="M4 12a8 8 0 0 1 14-5" /><path d="M18 3v4h-4" /><path d="M20 12a8 8 0 0 1-14 5" /><path d="M6 21v-4h4" /></>,
  ruler: <><path d="M4 20V6l14 14z" /><path d="M8 16v-3" /><path d="M8 16h3" /></>,
  book: <><path d="M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2z" /><path d="M12 6v14" /></>,
  flag: <><path d="M5 21V4" /><path d="M5 4h12l-2.5 4 2.5 4H5" /></>,
  lock: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  check: <path d="m5 13 4 4L19 7" />,
  cross: <><path d="m6 6 12 12" /><path d="M18 6 6 18" /></>,
  bulb: <><path d="M9 18h6" /><path d="M10 21h4" /><path d="M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z" /></>,
  star: <path d="m12 3 2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 16.9l-5.4 2.9 1.1-6.1L3.2 9.4l6.1-.8z" />,
  medal: <><circle cx="12" cy="15" r="5" /><path d="M9 10 6 3h4l2 4 2-4h4l-3 7" /></>,
  flame: <path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z" />,
  boot: <><path d="M7 3h6v8l6 3c.7.3 1 1 1 2v4H5V3h2" /><path d="M5 17h15" /></>,
  crown: <><path d="M4 19h16" /><path d="m4 19-1-11 5 4 4-7 4 7 5-4-1 11" /></>,
  moon: <path d="M20 14A8 8 0 1 1 10 4a6.5 6.5 0 0 0 10 10z" />,
  compass: <><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5z" /></>,
  calendar: <><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16" /><path d="M8 3v4" /><path d="M16 3v4" /></>,
  people: <><circle cx="9" cy="8" r="3" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" /><circle cx="17" cy="9" r="2.5" /><path d="M16 14c3 0 5 2 5 5" /></>,
  bolt: <path d="M13 2 5 14h6l-1 8 8-12h-6z" />,
  sprout: <><path d="M12 21v-9" /><path d="M12 12c0-4-3-6-7-6 0 4 3 6 7 6z" /><path d="M12 15c0-3 2-5 6-5 0 3-2 5-6 5z" /></>,
  warn: <><path d="M12 4 2.5 20h19z" /><path d="M12 10v4" /><path d="M12 17v.5" /></>,
  key: <><circle cx="8" cy="15" r="4" /><path d="m11 12 9-9" /><path d="m16 7 3 3" /></>,
  map: <><path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2z" /><path d="M9 4v14" /><path d="M15 6v14" /></>,
  signpost: <><path d="M12 3v18" /><path d="M5 6h11l3 2.5-3 2.5H5z" /><path d="M8 21h8" /></>,
  pack: <><rect x="6" y="8" width="12" height="13" rx="3" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /><path d="M9 14h6" /></>,
  keyboard: <><rect x="3" y="6" width="18" height="12" rx="2" /><path d="M7 10h.5" /><path d="M11 10h.5" /><path d="M15 10h.5" /><path d="M8 14h8" /></>,
};

export type IconName = keyof typeof P;

export function Icon({ name, size = 20, label, className = '' }: { name: string; size?: number; label?: string; className?: string }) {
  return (
    <svg className={`icon ${className}`} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} focusable="false">
      {P[name] ?? P.star}
    </svg>
  );
}
