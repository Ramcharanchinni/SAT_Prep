// "Focus Now" recommender: prioritizes skills by exam weight × weakness × readiness,
// so learners spend most time on high-impact, under-mastered areas.
import type { AppState, Domain, Skill } from './types';
import { isMastered, mastery } from './mastery';

export interface Recommendation { skill: Skill; domain: Domain; priority: number; reason: string; }

export function prerequisitesMet(skill: Skill, state: AppState): boolean {
  return skill.prerequisites.every((p) => (state.skills[p]?.attempts ?? 0) >= 2);
}

export function recommend(state: AppState, skills: Skill[], domains: Domain[], now = new Date(), limit = 3): Recommendation[] {
  const dById = new Map(domains.map((d) => [d.id, d]));
  const recs: Recommendation[] = [];
  for (const skill of skills) {
    if (skill.stage > state.unlockedStage) continue;
    const domain = dById.get(skill.domainId)!;
    const st = state.skills[skill.id];
    const m = mastery(st, skill.topLevel);
    const weakness = 1 - m;
    const ready = prerequisitesMet(skill, state) ? 1 : 0.35;
    const days = st?.lastPracticed ? (now.getTime() - new Date(st.lastPracticed).getTime()) / 86400000 : 7;
    const staleness = Math.min(1, days / 7) * 0.3; // spaced-practice bonus
    const currentStageBoost = skill.stage === state.unlockedStage ? 1.15 : 1;
    const priority = (domain.examWeight * 2 + 0.3) * (weakness + staleness) * ready * currentStageBoost * (isMastered(st, skill.topLevel) ? 0.4 : 1);
    let reason: string;
    if (!st) reason = `New skill. ${domain.name} is about ${Math.round(domain.examWeight * 100)}% of its section.`;
    else if (m < 0.5) reason = `Weak area (${Math.round(m * 100)}% mastery) in a high-impact domain.`;
    else if (days > 5) reason = `Not practiced in ${Math.round(days)} days. Review to keep it fresh.`;
    else reason = `Close to mastery (${Math.round(m * 100)}%). A few more reps will lock it in.`;
    recs.push({ skill, domain, priority, reason });
  }
  return recs.sort((a, b) => b.priority - a.priority).slice(0, limit);
}
