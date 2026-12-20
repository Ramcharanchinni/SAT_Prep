import { DOMAINS, QUESTIONS, reviewableAt, SKILLS, STAGES } from '../../content';
import { isLateNight, overDailyGoal } from '../../core/guardrails';
import { isMastered, mastery } from '../../core/mastery';
import { dailyQuests, weekStrip } from '../../core/quests';
import { rankOf } from '../../core/rank';
import { recommend } from '../../core/recommender';
import { dueReviews } from '../../core/review';
import { estimateReady, estimateTotal, MIN_ANSWERS_FOR_ESTIMATE } from '../../core/scoring';
import { streakDays, todayKey } from '../../core/storage';
import { gradePace, todayPlan } from '../../core/today';
import { useApp } from '../store';
import { Altimeter } from '../components/Altimeter';
import { Bar, Card, Pill, Ring } from '../components/Bits';
import { Icon } from '../components/Icon';
import { Scene } from '../components/Scene';
import { Tour } from '../components/Tour';

/** Basecamp: where the student is on the climb, what to do today, and how high they have got. */
export function Home() {
  const { state, go, update } = useApp();
  const p = state.profile!;
  const now = new Date();
  // Counts and the plan only include questions a review session can show now: in the bank, and from a stage that is open.
  const reviewable = reviewableAt(state.unlockedStage);
  const plan = todayPlan(state, SKILLS, DOMAINS, now, reviewable);
  const pace = gradePace(p.grade, state.unlockedStage);
  const startToday = () => {
    if (plan.kind === 'review') go({ name: 'session', kind: 'review' });
    else if (plan.kind === 'practice') go({ name: 'session', kind: 'practice', skillId: plan.skill.id });
    else go({ name: 'tests' });
  };
  const est = estimateTotal(state, QUESTIONS);
  const ready = estimateReady(state);
  const recs = recommend(state, SKILLS, DOMAINS);
  const due = dueReviews(state.review, now, reviewable).length;
  const today = state.studyLog[todayKey()] ?? 0;
  const streak = streakDays(state.studyLog);
  const stage = STAGES[state.unlockedStage - 1];
  const gap = Math.max(0, p.targetScore - est.total);
  const weeksLeft = p.testDate ? Math.max(0, Math.ceil((new Date(p.testDate).getTime() - Date.now()) / (7 * 86400000))) : null;
  const quests = dailyQuests(state, now);
  const questsDone = quests.filter((q) => q.done).length;
  const rank = rankOf(state);
  const week = weekStrip(state.studyLog, now);

  return (
    <div className="page home">
      <section className="hero">
        <div className="hero-art"><Scene stages={STAGES} unlocked={state.unlockedStage} /></div>
        <div className="hero-side">
          <div className="eyebrow">Basecamp</div>
          <h1>Hi, {p.nickname}</h1>
          <p>Grade {p.grade} · Goal {p.targetScore} · Stage {stage.id}: {stage.name}</p>
          <div className="status">
            <span className="status-icon"><Icon name="compass" size={22} /></span>
            <div className="status-body">
              <b>{rank.name}</b>
              <span className="small">{rank.points} trail points{rank.next ? ` · ${rank.next.at - rank.points} to ${rank.next.name}` : ' · top rank'}</span>
              <Bar value={rank.progress} tone="good" />
            </div>
          </div>
          <div className="status">
            <span className="status-icon"><Icon name={streak ? 'flame' : 'sprout'} size={22} /></span>
            <div className="status-body">
              <b>{streak ? `${streak}-day streak` : 'Start your streak today'}</b>
              <div className="week" role="img" aria-label={`Days studied in the last week: ${week.filter((d) => d.studied).length} of 7`}>
                {week.map((d) => <span key={d.key} className={`day ${d.studied ? 'on' : ''} ${d.today ? 'today' : ''}`}>{d.letter}</span>)}
              </div>
            </div>
          </div>
          <button className="secondary" onClick={() => go({ name: 'course' })}><Icon name="map" size={18} /> Open the route</button>
        </div>
      </section>

      {state.settings.lateNightReminder && isLateNight() && (
        <div className="banner info"><Icon name="moon" /> It's late. Sleep is when your brain stores what you learned. A short review is fine, then get some rest!</div>
      )}
      {overDailyGoal(today, p.dailyMinutes) && (
        <div className="banner good"><Icon name="check" /> You've gone well past today's goal. Great effort! Rest helps it stick, so consider stopping here.</div>
      )}

      {!state.settings.tourSeen && <Tour onDone={() => update((s) => ({ ...s, settings: { ...s.settings, tourSeen: true } }))} />}

      <div className="home-grid">
        <Card className="quest-card">
          <div className="row between gap wrap">
            <h2><Icon name="signpost" /> Today's leg</h2>
            <Pill tone={questsDone === quests.length ? 'good' : 'brand'}>{questsDone} of {quests.length} done</Pill>
          </div>
          <div className="next-step">
            <div className="eyebrow">{today >= p.dailyMinutes ? 'Goal reached. Want a little more?' : today > 0 ? 'Keep going' : 'Your next step'}</div>
            <h3>{plan.title}</h3>
            <p>{plan.detail}</p>
          </div>
          <ul className="quests">
            {quests.map((q) => (
              <li key={q.id} className={q.done ? 'done' : ''}>
                <span className="quest-mark"><Icon name={q.done ? 'check' : q.icon} size={16} label={q.done ? 'Done' : 'To do'} /></span>
                <span className="quest-title">{q.title}</span>
                <span className="quest-count">{q.progress}/{q.target}</span>
              </li>
            ))}
          </ul>
          <button className="start-btn" onClick={startToday}>{plan.kind === 'rest' ? 'Go to tests' : today > 0 ? 'Continue' : "Start today's session"}</button>
        </Card>

        <Card className="dial-card">
          <h2><Icon name="chart" /> Estimated score</h2>
          <Altimeter value={est.total} goal={p.targetScore} stages={STAGES} ready={ready} ceiling={est.ceiling} />
          {ready ? (
            <>
              <div className="big-score">{est.total}{est.atCeiling ? '+' : ''}</div>
              <div className="row gap wrap dial-pills"><Pill tone="rw">R&W {est.rw.score}{est.rw.atCeiling ? '+' : ''}</Pill><Pill tone="math">Math {est.math.score}{est.math.atCeiling ? '+' : ''}</Pill></div>
              {est.limit === 'untested'
                ? <div className="small muted">Your score is held here until you answer harder questions right the first time you meet them. Look for Level 4 and 5 in practice, or reach the harder module of a mini-test.</div>
                : est.settled
                  ? <div className="small muted">You have met nearly every question in {est.rw.settled && est.math.settled ? 'this course' : est.math.settled ? 'Math' : 'Reading and Writing'}. Only first tries count, so this number will hardly move until new questions arrive. A full-length official practice test shows where you are now.</div>
                : est.limit === 'course'
                  ? <div className="small muted">You have reached the top of what this course can measure. Take a full-length official practice test to see your real level.</div>
                  : <div className="small muted">{gap > 0 ? `${gap} points to your ${p.targetScore} goal` : 'At or above your goal!'} · confidence: {est.confidence}</div>}
              <div className="small muted">Counts your first try at each question only.{est.ceiling < 1600 ? ` This course can measure up to about ${est.ceiling}.` : ' An official practice test is still the best measure.'}</div>
            </>
          ) : (
            <>
              <div className="big-score">—</div>
              <div className="small muted">Answer {MIN_ANSWERS_FOR_ESTIMATE - state.attempts.length} more questions (or take the placement check) to unlock your score estimate.</div>
            </>
          )}
          {weeksLeft !== null && <div className="small muted"><Icon name="calendar" size={14} /> {weeksLeft} weeks until your test</div>}
        </Card>

        <Card>
          <h2><Icon name="target" /> Next waypoints</h2>
          <p className="muted small">Ranked by exam weight × how much you still have to gain. This is where the points are.</p>
          <ul className="waypoints">
            {recs.map((r) => {
              const st = state.skills[r.skill.id];
              return (
                <li key={r.skill.id} className={`waypoint ${r.domain.section}`}>
                  <Ring value={mastery(st, r.skill.topLevel)} done={isMastered(st, r.skill.topLevel)} />
                  <div className="waypoint-main">
                    <b>{r.skill.name}</b>
                    <span className="small muted">{r.domain.name} · {r.reason}</span>
                  </div>
                  <div className="waypoint-actions">
                    <button className="secondary" onClick={() => go({ name: 'lesson', skillId: r.skill.id })}><Icon name="book" size={18} /> Learn</button>
                    <button className="primary" onClick={() => go({ name: 'session', kind: 'practice', skillId: r.skill.id })}><Icon name="pencil" size={18} /> Practice</button>
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>

        <Card className="upkeep-card">
          <h2><Icon name="loop" /> Trail upkeep</h2>
          <div className="big-num">{due} due</div>
          <p className="small muted">Missed questions come back until they stick. Clearing them is the fastest way to gain points.</p>
          <button className="secondary full" disabled={!due} onClick={() => go({ name: 'session', kind: 'review' })}>Review missed questions</button>
          <div className={`banner ${pace.status === 'catch-up' ? 'info' : 'good'}`}><Icon name={pace.status === 'catch-up' ? 'compass' : pace.status === 'ahead' ? 'bolt' : 'check'} /> {pace.message}</div>
        </Card>
      </div>
    </div>
  );
}
