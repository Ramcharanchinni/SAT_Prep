import { DOMAINS, SKILLS, VOCAB_WORDS } from '../../content';
import { knownCount } from '../../core/vocab';
import { buildCourses, criticalCourses, criticalReason, type Course } from '../../core/courses';
import { useApp } from '../store';
import { Bar, Card, Pill } from '../components/Bits';
import { Icon } from '../components/Icon';

const sectionName = (s: 'math' | 'rw') => (s === 'math' ? 'Math' : 'Reading & Writing');

/** The courses portal: one course per SAT subject, with the student's most critical subjects first. */
export function Courses() {
  const { state, go } = useApp();
  const courses = buildCourses(state, DOMAINS, SKILLS);
  const critical = criticalCourses(courses);
  const criticalIds = new Set(critical.map((c) => c.domain.id));

  // Every card has the same parts in the same order, and its buttons sit on the bottom edge,
  // so the buttons in a row of cards line up however long the titles are.
  const card = (c: Course, rank?: number) => (
    <article key={c.domain.id} className={`course-card ${c.domain.section} ${rank ? 'critical' : ''}`}>
      <div className="row between gap wrap">
        <Pill tone={c.domain.section}>{sectionName(c.domain.section)}</Pill>
        {rank ? <Pill tone="warn"><Icon name="target" size={14} /> Priority {rank}</Pill> : criticalIds.has(c.domain.id) ? <Pill tone="warn">Priority</Pill> : null}
      </div>
      <h3 className="course-name">{c.domain.name}</h3>
      <p className="small muted">{rank ? criticalReason(c) : c.domain.description}</p>
      <div className="course-actions">
        <Bar value={c.progress} tone="good" />
        <div className="small muted">{Math.round(c.progress * 100)}% complete · {c.masteredCount} of {c.modules.length} skills mastered</div>
        <button className={rank ? 'primary' : 'secondary'} onClick={() => go({ name: 'subject', domainId: c.domain.id })}>{c.progress > 0 ? 'Continue course' : 'Open course'}</button>
        {rank && c.next && (
          <button className="ghost next-btn" title={`Next lesson: ${c.next.skill.name}`} onClick={() => go({ name: 'lesson', skillId: c.next!.skill.id })}>
            <Icon name="book" size={18} /><span>Next: {c.next.skill.name}</span>
          </button>
        )}
      </div>
    </article>
  );

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <div className="eyebrow">Eight subjects</div>
          <h1>Courses</h1>
          <p className="muted">One course for each subject the SAT tests. Start with your priority subjects: that is where the most points are.</p>
        </div>
      </header>

      <Card className="exam-map">
        <h2><Icon name="map" /> The test, drawn to scale</h2>
        <p className="muted small">Each block is as wide as its share of the section. The dark bar along its bottom edge is how much you have mastered. Pick a block to open that course.</p>
        {(['math', 'rw'] as const).map((sec) => (
          <div key={sec} className="exam-row">
            <div className="eyebrow">{sectionName(sec)}</div>
            <div className="exam-strip">
              {courses.filter((c) => c.domain.section === sec).sort((a, b) => b.domain.examWeight - a.domain.examWeight).map((c) => (
                <button key={c.domain.id} className={`exam-seg ${sec}`} style={{ flexGrow: Math.round(c.domain.examWeight * 100) }} onClick={() => go({ name: 'subject', domainId: c.domain.id })}>
                  <span className="exam-fill" style={{ width: `${Math.round(c.mastery * 100)}%` }} />
                  <b>{c.domain.name}</b>
                  <small>{Math.round(c.domain.examWeight * 100)}% of section · {Math.round(c.mastery * 100)}% mastered</small>
                </button>
              ))}
            </div>
          </div>
        ))}
      </Card>

      {critical.length > 0 && (
        <Card className="critical-box">
          <h2><Icon name="target" /> Your priority subjects</h2>
          <p className="muted small">Ranked by how much of the test each subject is worth and how much you still have to gain in it. The order updates as you practise.</p>
          <div className="course-grid">{critical.map((c, i) => card(c, i + 1))}</div>
        </Card>
      )}

      {(['math', 'rw'] as const).map((sec) => (
        <Card key={sec}>
          <h2><Icon name={sec === 'math' ? 'ruler' : 'book'} /> {sectionName(sec)} courses</h2>
          <div className="course-grid">
            {courses.filter((c) => c.domain.section === sec).sort((a, b) => b.domain.examWeight - a.domain.examWeight).map((c) => card(c))}
          </div>
          {sec === 'rw' && (
            <div className="row between wrap gap vocab-entry">
              <div className="stack">
                <h3 className="course-name"><Icon name="book" /> Vocabulary</h3>
                <p className="small muted">{VOCAB_WORDS.length} words that SAT passages and answer choices lean on, as study cards and fill-the-blank quizzes. {knownCount(state, VOCAB_WORDS)} known so far.</p>
              </div>
              <button className="primary" onClick={() => go({ name: 'vocab' })}>Open vocabulary</button>
            </div>
          )}
        </Card>
      ))}

      <Card>
        <div className="row between wrap gap">
          <div className="stack"><h2><Icon name="mountain" /> The five-stage climb</h2><p className="muted small">The same skills in the order they unlock, with a checkpoint at the end of each stage.</p></div>
          <button className="secondary" onClick={() => go({ name: 'course' })}>Open the stage map</button>
        </div>
      </Card>
    </div>
  );
}
