import { domainById, SKILLS, STAGES } from '../../content';
import { isMastered, mastery } from '../../core/mastery';
import { CHECKPOINT_PASS_RATE } from '../../core/guardrails';
import { prerequisitesMet } from '../../core/recommender';
import { useApp } from '../store';
import { Pill, Ring } from '../components/Bits';
import { Icon } from '../components/Icon';

/**
 * The route: the whole course as one trail down the page. Each stage is a camp, each skill a
 * waypoint with a ring that fills as mastery grows, and each checkpoint the gate to the next camp.
 */
export function Course() {
  const { state, go } = useApp();
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <div className="eyebrow">The route</div>
          <h1>Course map</h1>
          <p className="muted">Five stages, each building on the last. Pass a stage checkpoint ({Math.round(CHECKPOINT_PASS_RATE * 100)}%+) to unlock the next one.</p>
        </div>
      </header>
      <ol className="route">
        {STAGES.map((stage) => {
          const locked = stage.id > state.unlockedStage;
          const skills = SKILLS.filter((s) => s.stage === stage.id);
          const best = state.tests.filter((t) => t.kind === 'checkpoint' && t.stage === stage.id).reduce((m, t) => Math.max(m, t.correct / t.total), 0);
          const passed = state.tests.some((t) => t.kind === 'checkpoint' && t.stage === stage.id && t.passed);
          const current = stage.id === state.unlockedStage;
          return (
            <li key={stage.id} className={`route-stage ${locked ? 'locked' : passed ? 'passed' : 'open'} ${current ? 'current' : ''}`}>
              <div className="camp">
                <span className="camp-node"><Icon name={locked ? 'lock' : passed ? 'check' : 'tent'} size={22} label={locked ? 'Locked' : passed ? 'Passed' : 'In progress'} /></span>
                <div className="camp-info">
                  <div className="row gap wrap">
                    <span className="eyebrow">Camp {stage.id} · {stage.gradeBand} · Target {stage.targetRange[0]}–{stage.targetRange[1]}</span>
                    {current && <Pill tone="brand"><Icon name="flag" size={14} /> You are here</Pill>}
                  </div>
                  <h2>Stage {stage.id}: {stage.name}</h2>
                  <p>{stage.goal}</p>
                </div>
              </div>
              {locked ? (
                <p className="fog">Pass the Stage {stage.id - 1} checkpoint to unlock these {skills.length} skills.</p>
              ) : (
                <>
                  <ul className="waypoints">
                    {skills.map((sk) => {
                      const st = state.skills[sk.id];
                      const ready = prerequisitesMet(sk, state);
                      const d = domainById.get(sk.domainId)!;
                      return (
                        <li key={sk.id} className={`waypoint ${d.section}`}>
                          <Ring value={mastery(st, sk.topLevel)} done={isMastered(st, sk.topLevel)} />
                          <div className="waypoint-main">
                            <b>{sk.name}</b>
                            <span className="small muted">{d.section === 'math' ? 'Math' : 'R&W'} · {d.name} · {Math.round(mastery(st, sk.topLevel) * 100)}% mastery · {st?.attempts ?? 0} answered</span>
                            {!ready && <span className="small warn-text">Tip: practice {sk.prerequisites.map((p) => SKILLS.find((x) => x.id === p)?.name).join(', ')} first.</span>}
                          </div>
                          {isMastered(st, sk.topLevel) && <Pill tone="good">Mastered</Pill>}
                          <div className="waypoint-actions">
                            <button className="secondary" onClick={() => go({ name: 'lesson', skillId: sk.id })}><Icon name="book" size={18} /> Learn</button>
                            <button className="primary" onClick={() => go({ name: 'session', kind: 'practice', skillId: sk.id })}><Icon name="pencil" size={18} /> Practice</button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                  <div className="gate">
                    <span className="gate-node"><Icon name="flag" size={18} /></span>
                    <div className="waypoint-main">
                      <b>Stage {stage.id} checkpoint</b>
                      <span className="small muted">{passed ? 'Passed' : `10 questions. Score ${Math.round(CHECKPOINT_PASS_RATE * 100)}% to ${stage.id < 5 ? `open Camp ${stage.id + 1}` : 'finish the climb'}`}{best ? ` · best ${Math.round(best * 100)}%` : ''}.</span>
                    </div>
                    <button className={passed ? 'secondary' : 'primary'} onClick={() => go({ name: 'session', kind: 'checkpoint', stage: stage.id })}>{passed ? 'Retake checkpoint' : 'Take checkpoint'}</button>
                  </div>
                </>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
