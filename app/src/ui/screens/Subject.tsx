import { DOMAINS, questionsForSkill, SKILLS } from '../../content';
import { buildCourses, PRACTISED_AFTER, type CourseModule } from '../../core/courses';
import { useApp } from '../store';
import { Bar, Card, Pill, Ring, Stat } from '../components/Bits';
import { Icon } from '../components/Icon';

const STATUS: Record<CourseModule['status'], { label: string; tone: string }> = {
  locked: { label: 'Locked', tone: 'neutral' },
  new: { label: 'Not started', tone: 'neutral' },
  learning: { label: 'Lesson done', tone: 'math' },
  practising: { label: 'Practising', tone: 'warn' },
  mastered: { label: 'Mastered', tone: 'good' },
};

/** One subject course: its skills as waypoints on a trail, each with a lesson, practice and a mastery target. */
export function Subject({ domainId }: { domainId: string }) {
  const { state, go } = useApp();
  const course = buildCourses(state, DOMAINS, SKILLS).find((c) => c.domain.id === domainId);
  if (!course) return <div className="page"><p>Course not found.</p><button className="primary" onClick={() => go({ name: 'courses' })}>Back to courses</button></div>;
  const { domain, modules } = course;
  const section = domain.section === 'math' ? 'Math' : 'Reading & Writing';
  const step = (done: boolean, label: string) => (
    <span className={`mod-step ${done ? 'done' : ''}`}><Icon name={done ? 'check' : 'target'} size={14} label={done ? 'Done' : 'To do'} /> {label}</span>
  );

  return (
    <div className="page">
      <button className="ghost" onClick={() => go({ name: 'courses' })}>← Courses</button>
      <header className="page-head">
        <div>
          <div className="row gap wrap"><Pill tone={domain.section}>{section}</Pill><Pill>About {Math.round(domain.examWeight * 100)}% of the section</Pill></div>
          <h1>{domain.name}</h1>
          <p className="muted">{domain.description}</p>
        </div>
      </header>

      <div className="grid3">
        <Stat icon="chart" tone="sky" label="Course progress"><div className="big-num">{Math.round(course.progress * 100)}%</div><Bar value={course.progress} tone="good" /></Stat>
        <Stat icon="star" tone="mint" label="Skills mastered"><div className="big-num">{course.masteredCount} / {modules.length}</div><div className="small muted">{course.unlockedCount} unlocked so far</div></Stat>
        <Stat icon="pencil" tone="accent" label="Mixed practice">
          <p className="small">8 questions across this subject, starting with your weakest skills.</p>
          <button className="primary full" disabled={course.unlockedCount === 0} onClick={() => go({ name: 'session', kind: 'course', domainId })}>Start mixed practice</button>
        </Stat>
      </div>

      <Card>
        <h2><Icon name="map" /> Modules</h2>
        <p className="muted small">Each module has three steps: read the lesson, answer at least {PRACTISED_AFTER} questions, and reach mastery.</p>
        <ol className="waypoints trail">
          {modules.map((m, i) => {
            const locked = m.status === 'locked';
            return (
              <li key={m.skill.id} className={`waypoint ${domain.section} ${m.status}`}>
                {locked
                  ? <span className="ring locked" role="img" aria-label="Locked"><span><Icon name="lock" size={16} /></span></span>
                  : <Ring value={m.mastery} done={m.mastered} label={`Module ${i + 1}, ${Math.round(m.mastery * 100)}% mastery`}>{m.mastered ? <Icon name="check" size={18} /> : i + 1}</Ring>}
                <div className="waypoint-main">
                  <b>{m.skill.name}</b>
                  {locked ? (
                    <span className="small muted">Unlocks at Stage {m.skill.stage}. Pass the Stage {m.skill.stage - 1} checkpoint to open it.</span>
                  ) : (
                    <>
                      <span className="row gap wrap mod-steps">
                        {step(m.lessonDone, 'Lesson')}
                        {step(m.practised, `Practice (${Math.min(m.attempts, PRACTISED_AFTER)}/${PRACTISED_AFTER})`)}
                        {step(m.mastered, `Mastery (${Math.round(m.mastery * 100)}%)`)}
                      </span>
                      <span className="small muted">{questionsForSkill(m.skill.id).length} questions · Stage {m.skill.stage}</span>
                    </>
                  )}
                </div>
                <Pill tone={STATUS[m.status].tone}>{STATUS[m.status].label}</Pill>
                {!locked && (
                  <div className="waypoint-actions">
                    <button className={m.lessonDone ? 'secondary' : 'primary'} onClick={() => go({ name: 'lesson', skillId: m.skill.id })}><Icon name="book" size={18} /> {m.lessonDone ? 'Review lesson' : 'Start lesson'}</button>
                    <button className={m.lessonDone ? 'primary' : 'secondary'} onClick={() => go({ name: 'session', kind: 'practice', skillId: m.skill.id })}><Icon name="pencil" size={18} /> Practice</button>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </Card>
    </div>
  );
}
