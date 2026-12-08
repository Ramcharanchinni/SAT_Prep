// The score dial: the estimated total on the SAT's 400 to 1600 scale, drawn like an altimeter.
// The coloured bands are the five stages' target ranges, the needle is the estimate and the flag is the goal.
// The part of the scale above what the course's questions can measure is faded, with a mark where it begins.
import type { Stage } from '../../core/types';

const MIN = 400;
const MAX = 1600;
const CX = 130;
const CY = 132;
const R = 104;
const BAND = ['sky', 'mint', 'accent', 'coral', 'grape'];

/** A point on the dial. 400 is at the left end of the half circle and 1600 at the right. */
function at(score: number, radius: number): [number, number] {
  const t = Math.max(0, Math.min(1, (score - MIN) / (MAX - MIN)));
  const angle = Math.PI * (1 - t);
  return [CX + radius * Math.cos(angle), CY - radius * Math.sin(angle)];
}
const arc = (from: number, to: number, radius: number) => {
  const [x1, y1] = at(from, radius);
  const [x2, y2] = at(to, radius);
  return `M${x1.toFixed(1)} ${y1.toFixed(1)} A${radius} ${radius} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`;
};

export function Altimeter({ value, goal, stages, ready, ceiling = MAX }: { value: number; goal: number; stages: Stage[]; ready: boolean; ceiling?: number }) {
  const [nx, ny] = at(ready ? value : MIN, R - 26);
  const [gx, gy] = at(goal, R + 2);
  const [fx, fy] = at(goal, R + 22);
  const [lx1, ly1] = at(ceiling, R - 11);
  const [lx2, ly2] = at(ceiling, R + 11);
  const limited = ceiling < MAX;
  return (
    <svg className="dial" viewBox="0 0 260 150" role="img"
      aria-label={`${ready ? `Estimated score ${value} on a scale from ${MIN} to ${MAX}.` : 'No estimate yet.'} Your goal is ${goal}.${limited ? ` This course can measure up to about ${ceiling}.` : ''}`}>
      <path className="dial-track" d={arc(MIN, MAX, R)} />
      {stages.map((s, i) => <path key={s.id} className={`dial-band ${BAND[i % BAND.length]}`} d={arc(s.targetRange[0], s.targetRange[1], R)} />)}
      {limited && <path className="dial-beyond" d={arc(ceiling, MAX, R)} />}
      {limited && <path className="dial-limit" d={`M${lx1.toFixed(1)} ${ly1.toFixed(1)} L${lx2.toFixed(1)} ${ly2.toFixed(1)}`} />}
      {[400, 700, 1000, 1300, 1600].map((n) => {
        const [x1, y1] = at(n, R - 12);
        const [x2, y2] = at(n, R - 20);
        const [tx, ty] = at(n, R - 34);
        return (
          <g key={n}>
            <path className="dial-tick" d={`M${x1.toFixed(1)} ${y1.toFixed(1)} L${x2.toFixed(1)} ${y2.toFixed(1)}`} />
            <text className="dial-num" x={tx.toFixed(1)} y={(ty + 4).toFixed(1)} textAnchor="middle">{n}</text>
          </g>
        );
      })}
      <path className="dial-goal" d={`M${gx.toFixed(1)} ${gy.toFixed(1)} L${fx.toFixed(1)} ${fy.toFixed(1)}`} />
      <circle className="dial-goal-dot" cx={fx.toFixed(1)} cy={fy.toFixed(1)} r="5" />
      <path className={`dial-needle ${ready ? '' : 'idle'}`} d={`M${CX} ${CY} L${nx.toFixed(1)} ${ny.toFixed(1)}`} />
      <circle className="dial-hub" cx={CX} cy={CY} r="9" />
    </svg>
  );
}
