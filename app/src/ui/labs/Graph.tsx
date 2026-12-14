// A small coordinate plane drawn like a survey grid. Labs hand it a function that draws on top.
import type { ReactNode } from 'react';

const SIZE = 300;

export interface Plane {
  /** Turn a value on either axis into a position in the drawing. */
  x: (v: number) => number;
  y: (v: number) => number;
  /** The path of y = f(x) across the whole plane, lifting the pen where the curve leaves it. */
  curve: (f: (x: number) => number) => string;
}

interface Props {
  x?: [number, number];
  y?: [number, number];
  /** Spacing of the grid lines, and of the numbers along the axes. */
  every?: number;
  yEvery?: number;
  /** A sentence describing what the drawing shows, for screen readers. */
  label: string;
  children: (p: Plane) => ReactNode;
}

export function Graph({ x: [x0, x1] = [-6, 6], y: [y0, y1] = [-6, 6], every = 1, yEvery = every, label, children }: Props) {
  const x = (v: number) => ((v - x0) / (x1 - x0)) * SIZE;
  const y = (v: number) => SIZE - ((v - y0) / (y1 - y0)) * SIZE;
  const curve = (f: (v: number) => number) => {
    let d = '';
    let pen = false;
    const reach = (y1 - y0) * 1.5;
    for (let i = 0; i <= 160; i++) {
      const vx = x0 + ((x1 - x0) * i) / 160;
      const vy = f(vx);
      if (!Number.isFinite(vy) || vy > y1 + reach || vy < y0 - reach) { pen = false; continue; }
      d += `${pen ? 'L' : 'M'}${x(vx).toFixed(1)} ${y(vy).toFixed(1)}`;
      pen = true;
    }
    return d;
  };
  const ticks = (from: number, to: number, step: number) => {
    const out: number[] = [];
    for (let v = Math.ceil(from / step) * step; v <= to + 1e-9; v += step) out.push(Math.round(v * 1000) / 1000);
    return out;
  };
  const xs = ticks(x0, x1, every);
  const ys = ticks(y0, y1, yEvery);
  // The axes sit at zero when zero is in view, otherwise along the left and bottom edges.
  const ax = x(Math.min(Math.max(0, x0), x1));
  const ay = y(Math.min(Math.max(0, y0), y1));
  return (
    <svg className="lab-graph" viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={label}>
      <rect className="g-paper" width={SIZE} height={SIZE} />
      {xs.map((v) => <path key={`x${v}`} className="g-grid" d={`M${x(v).toFixed(1)} 0V${SIZE}`} />)}
      {ys.map((v) => <path key={`y${v}`} className="g-grid" d={`M0 ${y(v).toFixed(1)}H${SIZE}`} />)}
      <path className="g-axis" d={`M${ax.toFixed(1)} 0V${SIZE}M0 ${ay.toFixed(1)}H${SIZE}`} />
      {xs.filter((v, i) => v !== 0 && i % 2 === 0 && v !== x0 && v !== x1).map((v) => <text key={`xn${v}`} className="g-num" x={x(v)} y={Math.min(ay + 13, SIZE - 4)} textAnchor="middle">{String(v).replace('-', '−')}</text>)}
      {ys.filter((v, i) => v !== 0 && i % 2 === 0 && v !== y0 && v !== y1).map((v) => <text key={`yn${v}`} className="g-num" x={Math.max(ax - 5, 16)} y={y(v) + 3.5} textAnchor="end">{String(v).replace('-', '−')}</text>)}
      {children({ x, y, curve })}
    </svg>
  );
}
