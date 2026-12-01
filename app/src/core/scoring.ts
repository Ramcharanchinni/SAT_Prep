// Score estimation: converts per-skill mastery into an estimated 200–800 section score,
// weighting each domain by its share of the real exam.
import type { AppState, Domain, Section, Skill } from './types';
import { mastery } from './mastery';

export type Confidence = 'low' | 'medium' | 'high';
export interface SectionEstimate { section: Section; score: number; confidence: Confidence; }

/** An estimate is shown only after this many answers, so nobody sees a score built on no evidence. */
export const MIN_ANSWERS_FOR_ESTIMATE = 10;

export function estimateReady(state: AppState): boolean {
  return state.attempts.length >= MIN_ANSWERS_FOR_ESTIMATE;
}

export function estimateSection(section: Section, state: AppState, domains: Domain[], skills: Skill[]): SectionEstimate {
  const ds = domains.filter((d) => d.section === section);
  let weighted = 0;
  let totalWeight = 0;
  let attempts = 0;
  for (const d of ds) {
    const sk = skills.filter((s) => s.domainId === d.id);
    if (!sk.length) continue;
    const avg = sk.reduce((a, s) => a + mastery(state.skills[s.id]), 0) / sk.length;
    attempts += sk.reduce((a, s) => a + (state.skills[s.id]?.attempts ?? 0), 0);
    weighted += d.examWeight * avg;
    totalWeight += d.examWeight;
  }
  const m = totalWeight ? weighted / totalWeight : 0;
  const score = roundTo10(200 + 600 * m);
  const confidence = attempts < 15 ? 'low' : attempts < 60 ? 'medium' : 'high';
  return { section, score, confidence };
}

export function estimateTotal(state: AppState, domains: Domain[], skills: Skill[]) {
  const rw = estimateSection('rw', state, domains, skills);
  const math = estimateSection('math', state, domains, skills);
  // The total is only as trustworthy as its weaker half.
  const order: Confidence[] = ['low', 'medium', 'high'];
  const confidence = order[Math.min(order.indexOf(rw.confidence), order.indexOf(math.confidence))];
  return { rw, math, total: rw.score + math.score, confidence };
}

/** Scaled score for a two-module adaptive mini-test. Routing to the harder module raises the ceiling. */
export function scaleAdaptiveTest(m1Correct: number, m1Total: number, m2Correct: number, m2Total: number, route: 'easier' | 'harder'): number {
  const p1 = m1Total ? m1Correct / m1Total : 0;
  const p2 = m2Total ? m2Correct / m2Total : 0;
  const [lo, hi] = route === 'harder' ? [450, 800] : [200, 600];
  const raw = 0.4 * p1 + 0.6 * p2;
  return roundTo10(lo + (hi - lo) * raw);
}

export const ROUTING_THRESHOLD = 0.6; // ≥60% on module 1 → harder module 2

export function roundTo10(n: number): number {
  return Math.max(200, Math.min(800, Math.round(n / 10) * 10));
}
