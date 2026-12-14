import { DOMAINS, QUESTIONS, SKILLS } from '../../content';
import { badges } from '../../core/badges';
import { mastery } from '../../core/mastery';
import { RANKS, rankOf } from '../../core/rank';
import { estimateReady, estimateTotal, MIN_ANSWERS_FOR_ESTIMATE } from '../../core/scoring';
import { todayKey } from '../../core/storage';
import { useApp } from '../store';
import { Bar, Card, Patch, Stat, type PatchShape } from '../components/Bits';
import { Icon } from '../components/Icon';

/** Each family of badge has its own patch shape. */
function patchShape(id: string): PatchShape {
  if (id.startsWith('streak')) return 'shield';
  if (id.startsWith('master')) return 'hex';
  if (id.startsWith('stage')) return 'peak';
  if (id.startsWith('mock') || id === 'review-clear') return 'diamond';
  return 'circle';
}

const CHART = { w: 560, h: 120 };

/** The trail log: rank, study time drawn as an elevation profile, patches earned, and mastery by subject. */
export function Progress() {
  const { state } = useApp();
  const est = estimateTotal(state, QUESTIONS);
  const total = state.attempts.length;
  const correct = state.attempts.filter((a) => a.correct).length;
  const minutes = Object.values(state.studyLog).reduce((a, b) => a + b, 0);
  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (13 - i));
    const k = todayKey(d);
    return { k, v: state.studyLog[k] ?? 0, label: d.toLocaleDateString(undefined, { weekday: 'narrow' }) };
  });
  const maxDay = Math.max(10, ...days.map((d) => d.v));
  // The fortnight as an elevation profile: one point per day, joined into a ridge line.
  const base = CHART.h - 4;
  const pts = days.map((d, i) => [((i + 0.5) / days.length) * CHART.w, base - (d.v / maxDay) * (CHART.h - 16)] as const);
  const ridge = `M0 ${base} ${pts.map(([x, y]) => `L${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')} L${CHART.w} ${base}`;
  const all = badges(state, SKILLS);
  const earned = all.filter((b) => b.earned).length;
  const rank = rankOf(state);

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <div className="eyebrow">Trail log</div>
          <h1>Progress</h1>
          <p className="muted">
            {estimateReady(state)
              ? `Estimated ${est.total}${est.atCeiling ? '+' : ''} · R&W ${est.rw.score}${est.rw.atCeiling ? '+' : ''} · Math ${est.math.score}${est.math.atCeiling ? '+' : ''} · from first tries only${est.ceiling < 1600 ? `, up to about ${est.ceiling}` : ''}${est.settled && est.limit !== 'untested' ? ' · you have met nearly every question, so it will hardly move until new ones arrive' : ''}`
              : `Answer ${MIN_ANSWERS_FOR_ESTIMATE - total} more questions to unlock your score estimate.`}
          </p>
        </div>
      </header>

      <Card className="rank-card">
        <div className="row between gap wrap">
          <h2><Icon name="compass" /> Trail rank: {rank.name}</h2>
          <span className="muted small">{rank.points} trail points{rank.next ? ` · ${rank.next.at - rank.points} to ${rank.next.name}` : ''}</span>
        </div>
        <ol className="rank-steps">
          {RANKS.map((r, i) => (
            <li key={r.name} className={i < rank.level ? 'done' : i === rank.level ? 'cur' : ''}>
              <span className="rank-node">{i < rank.level ? <Icon name="check" size={14} label="Reached" /> : i + 1}</span>
              <b>{r.name}</b>
              <span className="small muted">{r.at}</span>
            </li>
          ))}
        </ol>
        <p className="small muted">You earn points for every question you try, every lesson you finish and every checkpoint you pass.</p>
      </Card>

      <div className="grid3">
        <Stat icon="pencil" tone="sky" label="Questions answered"><div className="big-num">{total}</div></Stat>
        <Stat icon="target" tone="mint" label="Accuracy"><div className="big-num">{total ? Math.round((correct / total) * 100) : 0}%</div></Stat>
        <Stat icon="stopwatch" tone="accent" label="Time studied"><div className="big-num">{Math.round(minutes)} min</div></Stat>
      </div>

      <Card>
        <h2><Icon name="chart" /> Last 14 days (minutes)</h2>
        <div className="profile" role="img" aria-label={`Study minutes for the last 14 days. Most in one day: ${Math.round(Math.max(...days.map((d) => d.v)))} minutes.`}>
          <svg viewBox={`0 0 ${CHART.w} ${CHART.h}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
            <path className="profile-fill" d={`${ridge} L${CHART.w} ${CHART.h} L0 ${CHART.h} Z`} />
            <path className="profile-line" d={ridge} />
          </svg>
          <div className="profile-days">
            {days.map((d, i) => (
              <span key={d.k} className={i === days.length - 1 ? 'today' : ''} title={`${d.k}: ${Math.round(d.v)} min`}><b>{Math.round(d.v) || ''}</b>{d.label}</span>
            ))}
          </div>
        </div>
      </Card>

      <Card>
        <div className="row between"><h2><Icon name="medal" /> Badges</h2><span className="muted small">{earned} of {all.length} earned</span></div>
        <div className="badge-grid">
          {all.map((b) => (
            <div key={b.id} className={`badge ${b.earned ? 'earned' : ''}`}>
              <Patch shape={patchShape(b.id)} icon={b.icon} earned={b.earned} />
              <div className="badge-name">{b.name}</div>
              <div className="small muted">{b.earned ? 'Earned' : b.how}</div>
            </div>
          ))}
        </div>
      </Card>

      {DOMAINS.map((d) => {
        const sk = SKILLS.filter((s) => s.domainId === d.id);
        const avg = sk.reduce((a, s) => a + mastery(state.skills[s.id], s.topLevel), 0) / sk.length;
        return (
          <Card key={d.id}>
            <div className="row between"><h2><Icon name={d.section === 'math' ? 'ruler' : 'book'} /> {d.name}</h2><span className="muted small">{Math.round(d.examWeight * 100)}% of section</span></div>
            <Bar value={avg} />
            {sk.map((s) => {
              const st = state.skills[s.id];
              return (
                <div key={s.id} className="skill-row">
                  <span className="skill-row-name">{s.name}</span>
                  <span className="skill-row-bar"><Bar value={mastery(st, s.topLevel)} /></span>
                  <span className="small muted">{st ? `${st.correct}/${st.attempts}` : '—'}</span>
                </div>
              );
            })}
          </Card>
        );
      })}
    </div>
  );
}
