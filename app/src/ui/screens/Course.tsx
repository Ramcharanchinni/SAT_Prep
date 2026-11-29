import { domainById, SKILLS, STAGES } from '../../content';
import { isMastered, mastery } from '../../core/mastery';
import { CHECKPOINT_PASS_RATE } from '../../core/guardrails';
import { prerequisitesMet } from '../../core/recommender';
import { useApp } from '../store';
import { Bar, Card, Pill } from '../components/Bits';
import { Icon } from '../components/Icon';

export function Course() {
  const { state, go } = useApp();
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Course map</h1>
          <p className="muted">Five stages, each building on the last. Pass a stage checkpoint ({Math.round(CHECKPOINT_PASS_RATE * 100)}%+) to unlock the next one.</p>
        </div>
      </header>
      {STAGES.map((stage) => {
        const locked = stage.id > state.unlockedStage;
        const skills = SKILLS.filter((s) => s.stage === stage.id);
        const best = state.tests.filter((t) => t.kind === 'checkpoint' && t.stage === stage.id).reduce((m, t) => Math.max(m, t.correct / t.total), 0);
        const passed = state.tests.some((t) => t.kind === 'checkpoint' && t.stage === stage.id && t.passed);
        return (
          <Card key={stage.id} className={locked ? 'locked' : ''}>
            <div className="row between wrap gap">
              <div>
                <h2><Icon name={locked ? 'lock' : passed ? 'check' : 'flag'} label={locked ? 'Locked' : passed ? 'Passed' : 'In progress'} /> Stage {stage.id}: {stage.name}</h2>
                <div className="muted small">{stage.gradeBand} · Target {stage.targetRange[0]}–{stage.targetRange[1]}</div>
              </div>
              {!locked && (
                <button className={passed ? 'secondary' : 'primary'} onClick={() => go({ name: 'session', kind: 'checkpoint', stage: stage.id })}>
                  {passed ? 'Retake checkpoint' : 'Take checkpoint'}{best ? ` (best ${Math.round(best * 100)}%)` : ''}
                </button>
              )}
            </div>
            <p>{stage.goal}</p>
            {locked ? (
              <p className="muted small">Pass the Stage {stage.id - 1} checkpoint to unlock these {skills.length} skills.</p>
            ) : (
              <div className="skill-grid">
                {skills.map((sk) => {
                  const st = state.skills[sk.id];
                  const m = mastery(st);
                  const ready = prerequisitesMet(sk, state);
                  const d = domainById.get(sk.domainId)!;
                  return (
                    <div key={sk.id} className={`skill-card ${d.section}`}>
                      <div className="row between gap">
                        <Pill tone={d.section === 'math' ? 'math' : 'rw'}>{d.section === 'math' ? 'Math' : 'R&W'}</Pill>
                        {isMastered(st) && <Pill tone="good">Mastered</Pill>}
                      </div>
                      <div className="skill-name">{sk.name}</div>
                      <div className="small muted">{d.name}</div>
                      <Bar value={m} />
                      <div className="small muted">{Math.round(m * 100)}% mastery · {st?.attempts ?? 0} answered</div>
                      {!ready && <div className="small warn-text">Tip: practice {sk.prerequisites.map((p) => SKILLS.find((x) => x.id === p)?.name).join(', ')} first.</div>}
                      <div className="row gap">
                        <button className="ghost" onClick={() => go({ name: 'lesson', skillId: sk.id })}><Icon name="book" size={18} /> Learn</button>
                        <button className="primary" onClick={() => go({ name: 'session', kind: 'practice', skillId: sk.id })}>Practice</button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        );
      })}
    </div>
  );
}
