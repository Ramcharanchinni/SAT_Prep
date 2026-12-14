// The seven maths field labs. The rules and tasks are in core/labs.ts; this file only draws them.
import { useState, type ReactNode } from 'react';
import {
  BALANCE_FIXED, circleGeneral, crossing, FIXED_LINE, GROWTH_START, GUIDE_LINE, MATH_LABS, mean, median, parabolaStandard,
  parabolaZeros, range, rightTriangle, startState, xIntercept, type LabState, type MathLab,
} from '../../core/labs';
import { Graph } from './Graph';
import { LabShell, num, Readouts, Slider } from './Shell';

// ---------- writing equations the way the lessons do ----------

/** "+ 3", "− 3" or nothing, for a term that follows another. */
const plus = (n: number, tail = '') => (n === 0 ? '' : ` ${n < 0 ? '−' : '+'} ${num(Math.abs(n))}${tail}`);
/** A coefficient in front of a variable: 1 disappears, −1 becomes a bare minus. */
const coef = (n: number) => (n === 1 ? '' : n === -1 ? '−' : num(n));
const lineEq = (m: number, b: number) => (m === 0 ? `y = ${num(b)}` : `y = ${coef(m)}x${plus(b)}`);
/** "(x − 2)" or "(x + 2)" or plain "x" for a shift of h. */
const shifted = (v: string, h: number) => (h === 0 ? v : `(${v} ${h < 0 ? '+' : '−'} ${num(Math.abs(h))})`);
const point = (x: number, y: number) => `(${num(x)}, ${num(y)})`;

// ---------- what each lab draws ----------

function LineView({ s }: { s: LabState }) {
  const xi = xIntercept(s.m, s.b);
  return (
    <>
      <Graph label={`The line ${lineEq(s.m, s.b)}, and a dashed guide line ${lineEq(GUIDE_LINE.m, GUIDE_LINE.b)}.`}>
        {(p) => (
          <>
            <path className="g-ghost" d={p.curve((x) => GUIDE_LINE.m * x + GUIDE_LINE.b)} />
            <path className="g-line" d={p.curve((x) => s.m * x + s.b)} />
            {/* The slope triangle: one across, then m up or down. */}
            {s.m !== 0 && <path className="g-step" d={`M${p.x(0)} ${p.y(s.b)}H${p.x(1)}V${p.y(s.b + s.m)}`} />}
            {xi !== null && Math.abs(xi) <= 6 && <circle className="g-dot alt" cx={p.x(xi)} cy={p.y(0)} r="5" />}
            <circle className="g-dot" cx={p.x(0)} cy={p.y(s.b)} r="6" />
          </>
        )}
      </Graph>
      <Readouts rows={[
        ['Your line', <b className="mono">{lineEq(s.m, s.b)}</b>],
        ['Slope', s.m === 0 ? 'flat: it neither rises nor falls' : `${s.m > 0 ? 'rises' : 'falls'} ${num(Math.abs(s.m))} for every 1 across`],
        ['Crosses the y-axis at', point(0, s.b)],
        ['Crosses the x-axis at', xi === null ? (s.b === 0 ? 'every point: the line is the x-axis' : 'nowhere: a flat line never reaches it') : point(xi, 0)],
      ]} />
    </>
  );
}

function CrossingView({ s }: { s: LabState }) {
  const c = crossing(FIXED_LINE.m, FIXED_LINE.b, s.m, s.b);
  return (
    <>
      <Graph label={`The fixed line ${lineEq(FIXED_LINE.m, FIXED_LINE.b)} and your line ${lineEq(s.m, s.b)}.`}>
        {(p) => (
          <>
            <path className="g-line fixed" d={p.curve((x) => FIXED_LINE.m * x + FIXED_LINE.b)} />
            <path className="g-line" d={p.curve((x) => s.m * x + s.b)} />
            {c.kind === 'one' && Math.abs(c.x) <= 6 && Math.abs(c.y) <= 6 && <circle className="g-dot" cx={p.x(c.x)} cy={p.y(c.y)} r="6" />}
          </>
        )}
      </Graph>
      <Readouts rows={[
        ['Fixed line', <b className="mono">{lineEq(FIXED_LINE.m, FIXED_LINE.b)}</b>],
        ['Your line', <b className="mono">{lineEq(s.m, s.b)}</b>],
        ['Points they share', c.kind === 'one' ? `one: ${point(c.x, c.y)}` : c.kind === 'none' ? 'none: the lines are parallel' : 'all of them: it is the same line'],
        ['Solutions of the system', c.kind === 'one' ? 'exactly one' : c.kind === 'none' ? 'no solution' : 'infinitely many'],
      ]} />
    </>
  );
}

function ParabolaView({ s }: { s: LabState }) {
  const zeros = parabolaZeros(s.a, s.h, s.k);
  const std = parabolaStandard(s.a, s.h, s.k);
  const vertexForm = `y = ${coef(s.a)}${s.h === 0 ? 'x²' : `${shifted('x', s.h)}²`}${plus(s.k)}`;
  const standard = `y = ${coef(std.a)}x²${plus(std.b, 'x')}${plus(std.c)}`;
  return (
    <>
      <Graph label={`The parabola ${vertexForm}, with its vertex at ${point(s.h, s.k)}.`}>
        {(p) => (
          <>
            <path className="g-ghost" d={`M${p.x(s.h)} 0V300`} />
            <path className="g-line" d={p.curve((x) => s.a * (x - s.h) ** 2 + s.k)} />
            {zeros.filter((z) => Math.abs(z) <= 6).map((z) => <circle key={z} className="g-dot alt" cx={p.x(z)} cy={p.y(0)} r="5" />)}
            <circle className="g-dot" cx={p.x(s.h)} cy={p.y(s.k)} r="6" />
          </>
        )}
      </Graph>
      <Readouts rows={[
        ['Vertex form', <b className="mono">{vertexForm}</b>],
        ['Standard form', <span className="mono">{standard}</span>],
        ['Vertex', `${point(s.h, s.k)}, and it opens ${s.a > 0 ? 'upward' : 'downward'}`],
        ['Zeros (x-intercepts)', zeros.length === 0 ? 'none: the curve never reaches the x-axis' : zeros.length === 1 ? `one: x = ${num(zeros[0])}` : `two: x = ${num(zeros[0])} and x = ${num(zeros[1])}`],
      ]} />
    </>
  );
}

function GrowthView({ s }: { s: LabState }) {
  const added = GROWTH_START * (s.b - 1); // the straight line adds what the curve added in its first step
  const steps = [0, 1, 2, 3, 4, 5];
  const pct = Math.round((s.b - 1) * 100);
  // The vertical scale grows with the curve, in fixed sizes, so the drawing fills the sheet at every factor.
  const top = Math.max(GROWTH_START * s.b ** 5, GROWTH_START + added * 5, GROWTH_START);
  const yMax = [200, 400, 800, 1600, 3200].find((m) => m >= top) ?? 3200;
  return (
    <>
      <Graph x={[0, 5]} y={[0, yMax]} every={1} yEvery={yMax / 8} label={`An amount that starts at 100 and is multiplied by ${num(s.b)} each step, beside a straight line that adds ${num(added)} each step.`}>
        {(p) => (
          <>
            <path className="g-ghost" d={p.curve((x) => GROWTH_START + added * x)} />
            <path className="g-line" d={p.curve((x) => GROWTH_START * s.b ** x)} />
            {steps.map((t) => <circle key={t} className="g-dot" cx={p.x(t)} cy={p.y(GROWTH_START * s.b ** t)} r="5" />)}
          </>
        )}
      </Graph>
      <Readouts rows={[
        ['Rule', <b className="mono">amount = 100 × {num(s.b)}ᵗ</b>],
        ['Each step', pct === 0 ? 'no change' : `${pct > 0 ? 'grows' : 'shrinks'} by ${Math.abs(pct)}%`],
      ]} />
      <div className="table-scroll">
        <table className="data-table">
          <thead><tr><th scope="col">Step</th>{steps.map((t) => <th key={t} scope="col">{t}</th>)}</tr></thead>
          <tbody>
            <tr><th scope="row">× {num(s.b)} each step</th>{steps.map((t) => <td key={t}>{num(GROWTH_START * s.b ** t, 1)}</td>)}</tr>
            <tr><th scope="row">{added < 0 ? '−' : '+'} {num(Math.abs(added))} each step</th>{steps.map((t) => <td key={t}>{num(GROWTH_START + added * t, 1)}</td>)}</tr>
          </tbody>
        </table>
      </div>
    </>
  );
}

function BalanceView({ s }: { s: LabState }) {
  const all = [...BALANCE_FIXED, s.v];
  const mu = mean(all);
  const med = median(all);
  const W = 300;
  const x = (v: number) => 12 + (v / 30) * (W - 24);
  // A value that lands on another sits above it, so both can be seen.
  const stacked = BALANCE_FIXED.includes(s.v);
  return (
    <>
      <svg className="lab-graph short" viewBox={`0 0 ${W} 120`} role="img" aria-label={`Seven values on a number line from 0 to 30. Your value is at ${s.v}. The mean is ${num(mu)} and the median is ${num(med)}.`}>
        <rect className="g-paper" width={W} height="120" />
        <path className="g-axis" d={`M${x(0)} 70H${x(30)}`} />
        {[0, 5, 10, 15, 20, 25, 30].map((t) => (
          <g key={t}><path className="g-axis" d={`M${x(t)} 66V74`} /><text className="g-num" x={x(t)} y="88" textAnchor="middle">{t}</text></g>
        ))}
        {/* The median is a flag above the line, the mean a balance point beneath it. */}
        <path className="g-flag" d={`M${x(med)} 70V26h16l-5 6 5 6h-16`} />
        <text className="g-tag" x={x(med)} y="20" textAnchor="middle">median</text>
        <path className="g-pivot" d={`M${x(mu)} 72l8 16h-16z`} />
        <text className="g-tag" x={x(mu)} y="112" textAnchor="middle">mean</text>
        {BALANCE_FIXED.map((v) => <circle key={v} className="g-dot fixed" cx={x(v)} cy="70" r="6" />)}
        <circle className="g-dot" cx={x(s.v)} cy={stacked ? 54 : 70} r="7" />
      </svg>
      <Readouts rows={[
        ['The values', [...all].sort((a, b) => a - b).join(', ')],
        ['Mean', <b className="mono">{num(mu)}</b>],
        ['Median', <b className="mono">{num(med)}</b>],
        ['Range', <span className="mono">{num(range(all))}</span>],
      ]} />
    </>
  );
}

function TriangleView({ s }: { s: LabState }) {
  const t = rightTriangle(s.A);
  const other = 90 - s.A;
  // The triangle is drawn to scale, with its right angle fixed in place so the side labels always have room.
  const k = 19;
  const bx = 212, by = 250, ay = by;
  const ax = bx - t.adjacent * k;
  const cy = by - t.opposite * k;
  const half = (s.A / 2) * (Math.PI / 180);
  return (
    <>
      <svg className="lab-graph" viewBox="0 0 300 300" role="img" aria-label={`A right triangle with a hypotenuse of 10 and angle A of ${s.A} degrees. The side opposite A is ${num(t.opposite)} and the side next to A is ${num(t.adjacent)}.`}>
        <rect className="g-paper" width="300" height="300" />
        <path className="g-shape" d={`M${ax.toFixed(1)} ${ay}L${bx} ${by}L${bx} ${cy.toFixed(1)}Z`} />
        <path className="g-axis" d={`M${bx - 12} ${by}v-12h12`} />
        <path className="g-step" d={`M${(ax + 30).toFixed(1)} ${ay}A30 30 0 0 0 ${(ax + 30 * t.cos).toFixed(1)} ${(ay - 30 * t.sin).toFixed(1)}`} />
        <text className="g-tag" x={(ax + 44 * Math.cos(half)).toFixed(1)} y={(ay - 44 * Math.sin(half) + 4).toFixed(1)} textAnchor="middle">A</text>
        <text className="g-tag" x={((ax + bx) / 2).toFixed(1)} y={ay + 18} textAnchor="middle">next to A: {num(t.adjacent)}</text>
        <text className="g-tag" x={bx + 8} y={((by + cy) / 2 - 3).toFixed(1)}>opposite</text>
        <text className="g-tag" x={bx + 8} y={((by + cy) / 2 + 11).toFixed(1)}>{num(t.opposite)}</text>
        <text className="g-tag" x={((ax + bx) / 2 - 10).toFixed(1)} y={((by + cy) / 2 - 10).toFixed(1)} textAnchor="end">10</text>
      </svg>
      <Readouts rows={[
        ['sin A = opposite / hypotenuse', <b className="mono">{num(t.sin, 3)}</b>],
        ['cos A = next to A / hypotenuse', <b className="mono">{num(t.cos, 3)}</b>],
        ['tan A = opposite / next to A', <b className="mono">{num(t.tan, 3)}</b>],
        ['The other acute angle', `${other}°, and sin ${other}° = ${num(t.cos, 3)}`],
      ]} />
    </>
  );
}

function CircleView({ s }: { s: LabState }) {
  const g = circleGeneral(s.h, s.k, s.r);
  const standard = `${s.h === 0 ? 'x²' : `${shifted('x', s.h)}²`} + ${s.k === 0 ? 'y²' : `${shifted('y', s.k)}²`} = ${num(s.r * s.r)}`;
  const general = `x² + y²${plus(g.D, 'x')}${plus(g.E, 'y')}${plus(g.F)} = 0`;
  return (
    <>
      <Graph x={[-10, 10]} y={[-10, 10]} every={2} label={`A circle with centre ${point(s.h, s.k)} and radius ${s.r}.`}>
        {(p) => (
          <>
            <circle className="g-line" cx={p.x(s.h)} cy={p.y(s.k)} r={p.x(s.r) - p.x(0)} />
            <path className="g-step" d={`M${p.x(s.h)} ${p.y(s.k)}H${p.x(s.h + s.r)}`} />
            <circle className="g-dot" cx={p.x(s.h)} cy={p.y(s.k)} r="5" />
          </>
        )}
      </Graph>
      <Readouts rows={[
        ['Equation', <b className="mono">{standard}</b>],
        ['Multiplied out', <span className="mono">{general}</span>],
        ['Centre', point(s.h, s.k)],
        ['Radius', `${s.r}, so the right side is ${s.r}² = ${s.r * s.r}`],
      ]} />
    </>
  );
}

const VIEWS: Record<MathLab['id'], (p: { s: LabState }) => ReactNode> = {
  line: LineView, crossing: CrossingView, parabola: ParabolaView, growth: GrowthView, balance: BalanceView, triangle: TriangleView, circle: CircleView,
};

export function MathLabView({ id }: { id: MathLab['id'] }) {
  const lab = MATH_LABS[id];
  const [s, setS] = useState<LabState>(() => startState(lab));
  const [cleared, setCleared] = useState<boolean[]>(() => lab.tasks.map(() => false));
  // A task stays cleared once the student has reached it, so they can move on to the next.
  // It is ticked in the same step as the slider moves, so the drawing and the list never disagree.
  const move = (key: string, v: number) => {
    const next = { ...s, [key]: v };
    setS(next);
    setCleared((was) => was.map((c, i) => c || lab.tasks[i].done(next)));
  };
  const View = VIEWS[id];
  return (
    <LabShell title={lab.title} blurb={lab.blurb} takeaway={lab.takeaway} tasks={lab.tasks.map((t, i) => ({ text: t.text, done: cleared[i] }))}>
      <div className="lab-math">
        <div className="lab-stage"><View s={s} /></div>
        <div className="lab-controls">
          {lab.controls.map((c) => <Slider key={c.key} control={c} value={s[c.key]} onChange={(v) => move(c.key, v)} />)}
        </div>
      </div>
    </LabShell>
  );
}
