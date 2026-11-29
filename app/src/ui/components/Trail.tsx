// The course drawn as a climb: five camps on one ridge, with a flag at the student's current stage.
// This is the app's signature picture; the score ranges are the "altitudes".
import type { Stage } from '../../core/types';

const CAMPS = [
  { x: 42, y: 150 }, { x: 122, y: 122 }, { x: 206, y: 96 }, { x: 288, y: 64 }, { x: 344, y: 26 },
];
const RIDGE = 'M0 178 L0 164 L42 150 L84 140 L122 122 L160 128 L206 96 L246 104 L288 64 L318 48 L344 26 L372 62 L400 96 L400 178 Z';
const FAR = 'M0 178 L0 132 L50 96 L96 124 L150 70 L210 118 L262 84 L300 110 L400 60 L400 178 Z';

export function Trail({ stages, unlocked }: { stages: Stage[]; unlocked: number }) {
  const here = CAMPS[Math.min(unlocked, CAMPS.length) - 1];
  const done = CAMPS.slice(0, unlocked).map((c) => `${c.x},${c.y}`).join(' ');
  const all = CAMPS.map((c) => `${c.x},${c.y}`).join(' ');
  return (
    <figure className="trail">
      <svg viewBox="0 0 400 180" role="img" aria-label={`Your climb: you are at stage ${unlocked} of ${stages.length}, ${stages[unlocked - 1]?.name}.`}>
        <circle className="trail-sun" cx="60" cy="38" r="18" />
        <path className="trail-far" d={FAR} />
        <path className="trail-ridge" d={RIDGE} />
        <path className="trail-snow" d="M344 26 L326 44 L336 41 L343 50 L351 40 L362 47 Z" />
        <polyline className="trail-path" points={all} />
        <polyline className="trail-path done" points={done} />
        {CAMPS.map((c, i) => {
          const n = i + 1;
          const state = n < unlocked ? 'done' : n === unlocked ? 'cur' : 'todo';
          return (
            <g key={n} className={`trail-camp ${state}`}>
              <circle cx={c.x} cy={c.y} r="11" />
              <text x={c.x} y={c.y + 4.5} textAnchor="middle">{n}</text>
            </g>
          );
        })}
        <g className="trail-flag" transform={`translate(${here.x}, ${here.y - 11})`}>
          <path d="M0 0V-22" />
          <path className="trail-flag-cloth" d="M0 -22 L16 -17 L0 -11 Z" />
        </g>
      </svg>
      <ol className="trail-legend">
        {stages.map((s) => (
          <li key={s.id} className={s.id < unlocked ? 'done' : s.id === unlocked ? 'cur' : ''}>
            <b>{s.id}. {s.name}</b>
            <span>{s.targetRange[0]}–{s.targetRange[1]}</span>
          </li>
        ))}
      </ol>
    </figure>
  );
}
