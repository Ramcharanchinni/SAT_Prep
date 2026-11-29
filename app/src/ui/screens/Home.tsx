import { DOMAINS, SKILLS, STAGES } from '../../content';
import { isLateNight, overDailyGoal } from '../../core/guardrails';
import { recommend } from '../../core/recommender';
import { dueReviews } from '../../core/review';
import { estimateTotal } from '../../core/scoring';
import { streakDays, todayKey } from '../../core/storage';
import { gradePace, todayPlan } from '../../core/today';
import { useApp } from '../store';
import { Bar, Card, Pill } from '../components/Bits';
import { Icon } from '../components/Icon';
import { Trail } from '../components/Trail';
import { Tour } from '../components/Tour';

// Guardrail: don't show a misleading score before there is enough evidence.
const MIN_FOR_ESTIMATE = 10;

export function Home() {
  const { state, go, update } = useApp();
  const p = state.profile!;
  const plan = todayPlan(state, SKILLS, DOMAINS);
  const pace = gradePace(p.grade, state.unlockedStage);
  const startToday = () => {
    if (plan.kind === 'review') go({ name: 'session', kind: 'review' });
    else if (plan.kind === 'practice') go({ name: 'session', kind: 'practice', skillId: plan.skill.id });
    else go({ name: 'tests' });
  };
  const est = estimateTotal(state, DOMAINS, SKILLS);
  const recs = recommend(state, SKILLS, DOMAINS);
  const due = dueReviews(state.review).length;
  const today = state.studyLog[todayKey()] ?? 0;
  const streak = streakDays(state.studyLog);
  const stage = STAGES[state.unlockedStage - 1];
  const gap = Math.max(0, p.targetScore - est.total);
  const weeksLeft = p.testDate ? Math.max(0, Math.ceil((new Date(p.testDate).getTime() - Date.now()) / (7 * 86400000))) : null;

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Hi, {p.nickname}</h1>
          <p className="muted">Grade {p.grade} · Goal {p.targetScore} · Stage {stage.id}: {stage.name}</p>
        </div>
        <Pill tone="brand"><Icon name={streak ? 'flame' : 'sprout'} size={16} /> {streak ? `${streak}-day streak` : 'Start your streak today'}</Pill>
      </header>

      {state.settings.lateNightReminder && isLateNight() && (
        <div className="banner info"><Icon name="moon" /> It's late. Sleep is when your brain stores what you learned. A short review is fine, then get some rest!</div>
      )}
      {overDailyGoal(today, p.dailyMinutes) && (
        <div className="banner good"><Icon name="check" /> You've gone well past today's goal. Great effort! Rest helps it stick, so consider stopping here.</div>
      )}

      {!state.settings.tourSeen && <Tour onDone={() => update((s) => ({ ...s, settings: { ...s.settings, tourSeen: true } }))} />}

      <Card className="start-card">
        <div className="start-text">
          <div className="small start-kicker">{today >= p.dailyMinutes ? 'Goal reached. Want a little more?' : today > 0 ? 'Keep going' : 'Your next step'}</div>
          <h2>{plan.title}</h2>
          <p>{plan.detail}</p>
        </div>
        <button className="start-btn" onClick={startToday}>{plan.kind === 'rest' ? 'Go to tests →' : today > 0 ? 'Continue →' : "Start today's session →"}</button>
      </Card>

      <div className={`banner ${pace.status === 'catch-up' ? 'info' : 'good'}`}><Icon name={pace.status === 'catch-up' ? 'compass' : pace.status === 'ahead' ? 'bolt' : 'check'} /> {pace.message}</div>

      <div className="grid3">
        <Card className="score-card">
          <div className="muted small">Estimated score</div>
          {state.attempts.length < MIN_FOR_ESTIMATE ? (
            <>
              <div className="big-score">—</div>
              <div className="small muted">Answer {MIN_FOR_ESTIMATE - state.attempts.length} more questions (or take the placement check) to unlock your score estimate.</div>
            </>
          ) : (
            <>
              <div className="big-score">{est.total}</div>
              <div className="row gap wrap"><Pill>R&W {est.rw.score}</Pill><Pill>Math {est.math.score}</Pill></div>
              <div className="small muted">{gap > 0 ? `${gap} points to your ${p.targetScore} goal` : 'At or above your goal!'} · confidence: {est.rw.confidence}</div>
            </>
          )}
        </Card>
        <Card>
          <div className="muted small">Today</div>
          <div className="big-num">{Math.round(today)} / {p.dailyMinutes} min</div>
          <Bar value={today / p.dailyMinutes} tone="good" />
          {weeksLeft !== null && <div className="small muted"><Icon name="calendar" size={14} /> {weeksLeft} weeks until your test</div>}
        </Card>
        <Card>
          <div className="muted small">Spaced review</div>
          <div className="big-num">{due} due</div>
          <button className="secondary full" disabled={!due} onClick={() => go({ name: 'session', kind: 'review' })}>Review missed questions</button>
        </Card>
      </div>

      <Card>
        <h2><Icon name="target" /> More to work on</h2>
        <p className="muted small">Ranked by exam weight × how much you still have to gain. This is where the points are.</p>
        <div className="rec-list">
          {recs.map((r) => (
            <div key={r.skill.id} className="rec">
              <div>
                <div className="rec-title">{r.skill.name}</div>
                <div className="small muted">{r.domain.name} · {r.reason}</div>
              </div>
              <div className="row gap">
                <button className="ghost" onClick={() => go({ name: 'lesson', skillId: r.skill.id })}>Learn</button>
                <button className="primary" onClick={() => go({ name: 'session', kind: 'practice', skillId: r.skill.id })}>Practice</button>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <h2><Icon name="mountain" /> Your climb</h2>
        <Trail stages={STAGES} unlocked={state.unlockedStage} />
        <button className="primary" onClick={() => go({ name: 'course' })}>Continue the course →</button>
      </Card>
    </div>
  );
}
