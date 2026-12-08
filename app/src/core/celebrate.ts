// Works out what is worth celebrating between two versions of the learner's state.
import type { AppState, Skill } from './types';
import { badges, newlyEarned } from './badges';
import { isMastered } from './mastery';
import { rankOf } from './rank';
import { goalReachedToday } from './today';

export interface Celebration { id: string; icon: string; title: string; detail: string; big?: boolean; }

export function celebrations(before: AppState, after: AppState, skills: Skill[], now = new Date()): Celebration[] {
  const out: Celebration[] = [];
  if (after.unlockedStage > before.unlockedStage) {
    out.push({ id: `stage-${after.unlockedStage}`, icon: 'flag', title: `Stage ${after.unlockedStage} unlocked!`, detail: 'New skills are open on your course map.', big: true });
  }
  const rank = rankOf(after);
  if (rank.level > rankOf(before).level) {
    out.push({ id: `rank-${rank.level}`, icon: 'compass', title: `New rank: ${rank.name}`, detail: 'Every question you try moves you up the trail.', big: true });
  }
  for (const s of skills) {
    if (isMastered(after.skills[s.id], s.topLevel) && !isMastered(before.skills[s.id], s.topLevel)) {
      out.push({ id: `mastered-${s.id}`, icon: 'star', title: 'Skill mastered!', detail: s.name, big: true });
    }
  }
  if (goalReachedToday(after, now) && !goalReachedToday(before, now)) {
    out.push({ id: 'goal', icon: 'target', title: 'Daily goal done!', detail: 'That is today\'s study goal. Nice work showing up.' });
  }
  for (const b of newlyEarned(badges(before, skills, now), badges(after, skills, now))) {
    out.push({ id: `badge-${b.id}`, icon: b.icon, title: `Badge earned: ${b.name}`, detail: b.how });
  }
  return out;
}
