import { DOMAINS, SKILLS } from '../../content';
import { badges } from '../../core/badges';
import { mastery } from '../../core/mastery';
import { estimateTotal } from '../../core/scoring';
import { todayKey } from '../../core/storage';
import { useApp } from '../store';
import { Bar, Card } from '../components/Bits';
import { Icon } from '../components/Icon';

export function Progress() {
  const { state } = useApp();
  const est = estimateTotal(state, DOMAINS, SKILLS);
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
  const all = badges(state, SKILLS);
  const earned = all.filter((b) => b.earned).length;

  return (
    <div className="page">
      <header className="page-head"><div><h1>Progress</h1><p className="muted">Estimated {est.total} · R&W {est.rw.score} · Math {est.math.score}</p></div></header>
      <div className="grid3">
        <Card><div className="muted small">Questions answered</div><div className="big-num">{total}</div></Card>
        <Card><div className="muted small">Accuracy</div><div className="big-num">{total ? Math.round((correct / total) * 100) : 0}%</div></Card>
        <Card><div className="muted small">Time studied</div><div className="big-num">{Math.round(minutes)} min</div></Card>
      </div>
      <Card>
        <h2>Last 14 days (minutes)</h2>
        <div className="spark" aria-label="Study minutes for the last 14 days">
          {days.map((d) => (
            <div key={d.k} className="spark-col" title={`${d.k}: ${Math.round(d.v)} min`}>
              <div className="spark-bar" style={{ height: `${(d.v / maxDay) * 100}%` }} />
              <small>{d.label}</small>
            </div>
          ))}
        </div>
      </Card>
      <Card>
        <div className="row between"><h2><Icon name="medal" /> Badges</h2><span className="muted small">{earned} of {all.length} earned</span></div>
        <div className="badge-grid">
          {all.map((b) => (
            <div key={b.id} className={`badge ${b.earned ? 'earned' : ''}`}>
              <div className="badge-icon"><Icon name={b.earned ? b.icon : 'lock'} size={26} /></div>
              <div className="badge-name">{b.name}</div>
              <div className="small muted">{b.earned ? 'Earned' : b.how}</div>
            </div>
          ))}
        </div>
      </Card>
      {DOMAINS.map((d) => {
        const sk = SKILLS.filter((s) => s.domainId === d.id);
        const avg = sk.reduce((a, s) => a + mastery(state.skills[s.id]), 0) / sk.length;
        return (
          <Card key={d.id}>
            <div className="row between"><h2><Icon name={d.section === 'math' ? 'ruler' : 'book'} /> {d.name}</h2><span className="muted small">{Math.round(d.examWeight * 100)}% of section</span></div>
            <Bar value={avg} />
            {sk.map((s) => {
              const st = state.skills[s.id];
              return (
                <div key={s.id} className="skill-row">
                  <span className="skill-row-name">{s.name}</span>
                  <span className="skill-row-bar"><Bar value={mastery(st)} /></span>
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
