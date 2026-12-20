import { DOMAINS, reviewableAt, SKILLS } from '../../content';
import { mastery } from '../../core/mastery';
import { dueReviews } from '../../core/review';
import { useApp } from '../store';
import { Bar, Card } from '../components/Bits';
import { Icon } from '../components/Icon';

export function PracticeHub() {
  const { state, go } = useApp();
  const due = dueReviews(state.review, new Date(), reviewableAt(state.unlockedStage)).length;
  return (
    <div className="page">
      <header className="page-head"><div><div className="eyebrow">On the trail</div><h1>Practice</h1><p className="muted">Pick any unlocked skill. Questions adapt to your level, aiming slightly above your current ability.</p></div></header>
      <Card>
        <div className="row between wrap gap">
          <div className="stack"><h2><Icon name="loop" /> Spaced review</h2><p className="muted small">Missed questions come back after 1, 3, 7 and 14 days, until you get them right.</p></div>
          <button className="primary" disabled={!due} onClick={() => go({ name: 'session', kind: 'review' })}>{due ? `Review ${due} due` : 'Nothing due'}</button>
        </div>
      </Card>
      <Card>
        <div className="row between wrap gap">
          <div className="stack"><h2><Icon name="book" /> Vocabulary</h2><p className="muted small">Study cards and fill-the-blank quizzes for the words Reading and Writing passages lean on.</p></div>
          <button className="secondary" onClick={() => go({ name: 'vocab' })}>Open vocabulary</button>
        </div>
      </Card>
      {(['math', 'rw'] as const).map((sec) => (
        <Card key={sec}>
          <h2><Icon name={sec === 'math' ? 'ruler' : 'book'} /> {sec === 'math' ? 'Math' : 'Reading & Writing'}</h2>
          {DOMAINS.filter((d) => d.section === sec).sort((a, b) => b.examWeight - a.examWeight).map((d) => (
            <div key={d.id} className="domain-block">
              <div className="row between"><b>{d.name}</b><span className="small muted">~{Math.round(d.examWeight * 100)}% of section {d.examWeight >= 0.3 ? '· high priority' : ''}</span></div>
              {SKILLS.filter((s) => s.domainId === d.id).map((s) => {
                const locked = s.stage > state.unlockedStage;
                return (
                  <div key={s.id} className={`skill-row ${locked ? 'locked' : ''}`}>
                    <span className="skill-row-name">{locked && <Icon name="lock" size={14} label="Locked" />} {s.name}</span>
                    <span className="skill-row-bar"><Bar value={mastery(state.skills[s.id], s.topLevel)} /></span>
                    <button className="secondary small-btn" disabled={locked} onClick={() => go({ name: 'session', kind: 'practice', skillId: s.id })}>Go</button>
                  </div>
                );
              })}
            </div>
          ))}
        </Card>
      ))}
    </div>
  );
}
