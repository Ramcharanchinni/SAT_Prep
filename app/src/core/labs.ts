// Field labs: the hands-on step in a lesson, where a student moves a control and sees the maths respond.
// This file holds the maths and the tasks, as pure functions, so a test can prove that every task
// can actually be cleared with the lab's own controls and is not already cleared when the lab opens.

/** A slider. With `values`, the slider steps through that list instead of a regular range. */
export interface Control {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  start: number;
  values?: number[];
  unit?: string;
}

export type LabState = Record<string, number>;
export interface Task { text: string; done: (s: LabState) => boolean; }
export interface MathLab {
  id: 'line' | 'crossing' | 'parabola' | 'growth' | 'balance' | 'triangle' | 'circle';
  title: string;
  /** One sentence saying what to do. */
  blurb: string;
  controls: Control[];
  tasks: Task[];
  /** What the student should carry away, shown once every task is cleared. */
  takeaway: string;
}

const same = (a: number, b: number) => Math.abs(a - b) < 1e-9;

/** Every value a control can take, in order. */
export function controlValues(c: Control): number[] {
  if (c.values) return c.values;
  const n = Math.round((c.max - c.min) / c.step);
  return Array.from({ length: n + 1 }, (_, i) => Math.round((c.min + i * c.step) * 1000) / 1000);
}
export const startState = (lab: MathLab): LabState => Object.fromEntries(lab.controls.map((c) => [c.key, c.start]));

// ---------- the maths ----------

/** Where the line y = mx + b crosses the x-axis, or null for a flat line. */
export function xIntercept(m: number, b: number): number | null {
  return same(m, 0) ? null : -b / m;
}

export type Crossing = { kind: 'one'; x: number; y: number } | { kind: 'none' } | { kind: 'same' };
/** How the lines y = m1·x + b1 and y = m2·x + b2 meet. */
export function crossing(m1: number, b1: number, m2: number, b2: number): Crossing {
  if (same(m1, m2)) return same(b1, b2) ? { kind: 'same' } : { kind: 'none' };
  const x = (b2 - b1) / (m1 - m2);
  return { kind: 'one', x, y: m1 * x + b1 };
}

/** The x-intercepts of y = a(x − h)² + k, smallest first: none, one or two. */
export function parabolaZeros(a: number, h: number, k: number): number[] {
  const q = -k / a; // (x − h)² must equal this
  if (same(q, 0)) return [h];
  if (q < 0) return [];
  const d = Math.sqrt(q);
  return [h - d, h + d];
}
/** y = a(x − h)² + k written as ax² + bx + c. */
export const parabolaStandard = (a: number, h: number, k: number) => ({ a, b: -2 * a * h, c: a * h * h + k });

export const mean = (v: number[]) => v.reduce((x, y) => x + y, 0) / v.length;
export function median(v: number[]): number {
  const s = [...v].sort((x, y) => x - y);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}
export const range = (v: number[]) => Math.max(...v) - Math.min(...v);

const rad = (deg: number) => (deg * Math.PI) / 180;
/** The legs of a right triangle with the given hypotenuse and acute angle, and the three ratios. */
export function rightTriangle(angle: number, hypotenuse = 10) {
  const sin = Math.sin(rad(angle));
  const cos = Math.cos(rad(angle));
  return { opposite: hypotenuse * sin, adjacent: hypotenuse * cos, sin, cos, tan: sin / cos };
}

/** (x − h)² + (y − k)² = r² written as x² + y² + Dx + Ey + F = 0. */
export const circleGeneral = (h: number, k: number, r: number) => ({ D: -2 * h, E: -2 * k, F: h * h + k * k - r * r });

// ---------- the labs ----------

/** The fixed values in the balance lab; the student moves one more. */
export const BALANCE_FIXED = [1, 3, 5, 7, 9, 11];
/** The dashed line in the line lab, and the fixed line in the crossing lab. */
export const GUIDE_LINE = { m: 0.5, b: -4 };
export const FIXED_LINE = { m: 1, b: 1 };
/** The amount the growth lab starts from. */
export const GROWTH_START = 100;
const balance = (s: LabState) => [...BALANCE_FIXED, s.v];

export const MATH_LABS: Record<MathLab['id'], MathLab> = {
  line: {
    id: 'line', title: 'Line lab',
    blurb: 'Move the two sliders and watch the line y = mx + b. The slope m tilts it; the intercept b slides it up and down.',
    controls: [
      { key: 'm', label: 'Slope m', min: -4, max: 4, step: 0.5, start: 1 },
      { key: 'b', label: 'y-intercept b', min: -6, max: 6, step: 1, start: 0 },
    ],
    tasks: [
      { text: 'Make the line climb 2 for every 1 across, starting from (0, −3).', done: (s) => same(s.m, 2) && same(s.b, -3) },
      { text: 'Make a falling line through (0, 4) and (2, 0).', done: (s) => same(s.m, -2) && same(s.b, 4) },
      { text: 'Make your line parallel to the dashed line, crossing the y-axis at 1.', done: (s) => same(s.m, GUIDE_LINE.m) && same(s.b, 1) },
      { text: 'Make a flat line through (0, 2).', done: (s) => same(s.m, 0) && same(s.b, 2) },
    ],
    takeaway: 'm is the rate: how far the line rises for each step across. b is where it starts, on the y-axis. Parallel lines share the same m, and a flat line has m = 0.',
  },
  crossing: {
    id: 'crossing', title: 'Crossing lab',
    blurb: 'The dark line y = x + 1 stays put. Move your line and see how many points the two lines share: that is how many solutions the system has.',
    controls: [
      { key: 'm', label: 'Slope of your line', min: -3, max: 3, step: 0.5, start: -1 },
      { key: 'b', label: 'y-intercept of your line', min: -6, max: 6, step: 1, start: 2 },
    ],
    tasks: [
      { text: 'Make the two lines cross at (2, 3).', done: (s) => { const c = crossing(FIXED_LINE.m, FIXED_LINE.b, s.m, s.b); return c.kind === 'one' && same(c.x, 2) && same(c.y, 3); } },
      { text: 'Make a system with no solution.', done: (s) => crossing(FIXED_LINE.m, FIXED_LINE.b, s.m, s.b).kind === 'none' },
      { text: 'Make a system with infinitely many solutions.', done: (s) => crossing(FIXED_LINE.m, FIXED_LINE.b, s.m, s.b).kind === 'same' },
    ],
    takeaway: 'Different slopes: the lines cross once, so there is one solution. Same slope but different intercepts: parallel lines, no solution. Same slope and same intercept: one line drawn twice, infinitely many solutions.',
  },
  parabola: {
    id: 'parabola', title: 'Parabola lab',
    blurb: 'This is y = a(x − h)² + k. The sliders h and k move the vertex; a makes the curve wider, narrower or upside down.',
    controls: [
      { key: 'a', label: 'a (shape)', min: 0, max: 5, step: 1, start: 1, values: [-2, -1, -0.5, 0.5, 1, 2] },
      { key: 'h', label: 'h (left and right)', min: -4, max: 4, step: 1, start: 0 },
      { key: 'k', label: 'k (up and down)', min: -5, max: 5, step: 1, start: 1 },
    ],
    tasks: [
      { text: 'Put the vertex at (2, −3) with the parabola opening upward.', done: (s) => same(s.h, 2) && same(s.k, -3) && s.a > 0 },
      { text: 'Make the parabola touch the x-axis at exactly one point.', done: (s) => parabolaZeros(s.a, s.h, s.k).length === 1 },
      { text: 'Make a parabola that opens downward and never reaches the x-axis.', done: (s) => s.a < 0 && parabolaZeros(s.a, s.h, s.k).length === 0 },
      { text: 'Give it zeros at x = 1 and x = 5.', done: (s) => { const z = parabolaZeros(s.a, s.h, s.k); return z.length === 2 && same(z[0], 1) && same(z[1], 5); } },
    ],
    takeaway: 'In vertex form the vertex is (h, k), read straight from the equation. The zeros sit the same distance either side of x = h. Whether there are two, one or none depends on which side of the x-axis the vertex is and which way the curve opens.',
  },
  growth: {
    id: 'growth', title: 'Growth lab',
    blurb: 'Start with 100. Each step multiplies the amount by the factor you choose. The dashed line adds the same amount every step instead.',
    controls: [{ key: 'b', label: 'Factor each step', min: 0.5, max: 2, step: 0.05, start: 1.1 }],
    tasks: [
      { text: 'Make the amount grow by 50% each step.', done: (s) => same(s.b, 1.5) },
      { text: 'Make the amount after 2 steps exactly 144.', done: (s) => same(GROWTH_START * s.b * s.b, 144) },
      { text: 'Make it shrink by 20% each step.', done: (s) => same(s.b, 0.8) },
      { text: 'Make the amount halve each step.', done: (s) => same(s.b, 0.5) },
    ],
    takeaway: 'Growing by r% means multiplying by 1 + r/100 each step; shrinking by r% means multiplying by 1 − r/100. When the amount grows, the same percent is a bigger and bigger amount, which is why the curve pulls away from the straight line. When it shrinks, the same percent is a smaller and smaller amount, so the curve flattens out and never reaches zero.',
  },
  balance: {
    id: 'balance', title: 'Balance lab',
    blurb: 'Six values stay where they are. Slide the seventh and watch what it does to the mean and to the median.',
    controls: [{ key: 'v', label: 'The value you control', min: 0, max: 30, step: 1, start: 15 }],
    tasks: [
      { text: 'Slide your value until the mean equals the median.', done: (s) => same(mean(balance(s)), median(balance(s))) },
      { text: 'Push your value out to 27 and compare how far the mean and the median have moved.', done: (s) => same(s.v, 27) },
      { text: 'Make the range exactly 20.', done: (s) => same(range(balance(s)), 20) },
    ],
    takeaway: 'One far-off value drags the mean toward it, because the mean uses every value. The median only cares about the middle of the list, so it barely moves. That is why the median is the better "typical value" when there is an outlier.',
  },
  triangle: {
    id: 'triangle', title: 'Triangle lab',
    blurb: 'A right triangle with a hypotenuse of 10. Change angle A and watch the two legs, and the sine, cosine and tangent of A.',
    controls: [{ key: 'A', label: 'Angle A', min: 5, max: 85, step: 5, start: 20, unit: '°' }],
    tasks: [
      { text: 'Find the angle where the two legs are equal.', done: (s) => same(s.A, 45) },
      { text: 'Make sin A exactly 0.5.', done: (s) => same(s.A, 30) },
      { text: 'Set A so that cos A equals sin 25°.', done: (s) => same(s.A, 65) },
      { text: 'Make the side opposite A about 8.66 long.', done: (s) => same(s.A, 60) },
    ],
    takeaway: 'The other acute angle is 90° − A. Its cosine is the sine of A, and its sine is the cosine of A: sin A = cos(90° − A) and cos A = sin(90° − A). At 45° the legs match; at 30° and 60° the short leg is exactly half the hypotenuse.',
  },
  circle: {
    id: 'circle', title: 'Circle lab',
    blurb: 'This is (x − h)² + (y − k)² = r². The sliders h and k move the centre; r changes the radius.',
    controls: [
      { key: 'h', label: 'h (centre, across)', min: -5, max: 5, step: 1, start: 0 },
      { key: 'k', label: 'k (centre, up)', min: -5, max: 5, step: 1, start: 0 },
      { key: 'r', label: 'r (radius)', min: 1, max: 6, step: 1, start: 2 },
    ],
    tasks: [
      { text: 'Make a circle with centre (2, −1) and radius 3.', done: (s) => same(s.h, 2) && same(s.k, -1) && same(s.r, 3) },
      { text: 'Centre it at (3, 4) and make it pass through the origin.', done: (s) => same(s.h, 3) && same(s.k, 4) && same(s.r, 5) },
      { text: 'Centre it at (−2, 3) and make it just touch the x-axis.', done: (s) => same(s.h, -2) && same(s.k, 3) && same(s.r, 3) },
    ],
    takeaway: 'The centre is (h, k), with the signs opposite to the ones you see in the equation, and the right side is the radius squared. The radius is the distance from the centre to any point on the circle, including a point where it touches an axis.',
  },
};

/** Which skill each maths lab belongs to. */
export const MATH_LAB_FOR_SKILL: Record<string, MathLab['id']> = {
  'm-lin-func': 'line', 'm-systems': 'crossing', 'm-quadratics': 'parabola', 'm-exponential': 'growth',
  'm-stats': 'balance', 'm-right-tri': 'triangle', 'm-circles': 'circle',
};
