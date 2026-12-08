// The expedition panorama: one mountain, five camps, and the student's flag at the stage they have reached.
// It is the app's signature picture. Every colour comes from the theme, so it repaints with the theme.
import type { Stage } from '../../core/types';

const W = 800;
const H = 340;
/** Where each camp sits. The route and the ridge both pass through these points. */
const CAMPS = [{ x: 150, y: 262 }, { x: 270, y: 214 }, { x: 390, y: 168 }, { x: 480, y: 112 }, { x: 560, y: 52 }];
const START = { x: 40, y: 296 };
const RIDGE = 'M0 302 L40 296 L150 262 L205 252 L270 214 L330 208 L390 168 L440 152 L480 112 L522 92 L560 52 L604 104 L650 140 L712 186 L800 226';
const MIDDLE = 'M0 250 L90 214 L180 244 L300 182 L380 226 L520 150 L640 196 L720 158 L800 190';
const FAR = 'M0 206 L80 158 L150 196 L240 124 L330 184 L420 134 L520 166 L640 104 L720 150 L800 118';
const closed = (top: string) => `${top} L${W} ${H} L0 ${H} Z`;
const PINES = [18, 62, 96, 640, 676, 726, 770];
const points = (list: { x: number; y: number }[]) => list.map((p) => `${p.x},${p.y}`).join(' ');

export function Scene({ stages, unlocked }: { stages: Stage[]; unlocked: number }) {
  const at = Math.min(Math.max(unlocked, 1), CAMPS.length);
  const here = CAMPS[at - 1];
  return (
    <svg className="scene" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" role="img"
      aria-label={`The climb: you are at camp ${at} of ${stages.length}, ${stages[at - 1]?.name}.`}>
      <rect className="scene-sky" width={W} height={H} />
      <circle className="scene-halo" cx="672" cy="70" r="46" />
      <circle className="scene-sun" cx="672" cy="70" r="28" />
      <g className="scene-cloud">
        <ellipse cx="318" cy="64" rx="44" ry="13" /><ellipse cx="292" cy="56" rx="22" ry="12" /><ellipse cx="336" cy="52" rx="26" ry="14" />
        <ellipse cx="742" cy="118" rx="38" ry="11" /><ellipse cx="724" cy="110" rx="20" ry="11" />
      </g>
      <path className="scene-far" d={closed(FAR)} />
      <path className="scene-middle" d={closed(MIDDLE)} />
      <path className="scene-ridge" d={closed(RIDGE)} />
      <path className="scene-ridge-line" d={RIDGE} />
      <path className="scene-snow" d="M560 52 L536 82 L548 77 L558 92 L570 75 L586 88 Z" />
      {PINES.map((x, i) => <path key={x} className="scene-pine" d={`M${x} ${H - 44 - (i % 3) * 6} l-13 34 h9 l-11 22 h30 l-11 -22 h9 z`} />)}
      <polyline className="scene-route" points={points([START, ...CAMPS])} />
      <polyline className="scene-route done" points={points([START, ...CAMPS.slice(0, at)])} />
      {CAMPS.map((c, i) => {
        const n = i + 1;
        const state = n < at ? 'done' : n === at ? 'cur' : 'todo';
        return (
          <g key={n} className={`scene-camp ${state}`}>
            {state === 'cur' && <circle className="scene-pulse" cx={c.x} cy={c.y} r="16" />}
            <circle cx={c.x} cy={c.y} r="16" />
            <text x={c.x} y={c.y + 5.5} textAnchor="middle">{n}</text>
            <text className="scene-alt" x={c.x + 24} y={c.y + 20}>{stages[i]?.targetRange[0]}</text>
          </g>
        );
      })}
      <g className="scene-flag" transform={`translate(${here.x}, ${here.y - 16})`}>
        <path d="M0 0V-30" />
        <path className="scene-flag-cloth" d="M0 -30 L24 -23 L0 -15 Z" />
      </g>
    </svg>
  );
}
