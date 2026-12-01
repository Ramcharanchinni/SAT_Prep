// Spaced repetition (Leitner boxes): missed questions return after 1, 3, 7, then 14 days.
import type { ReviewItem } from './types';

const INTERVAL_DAYS = [1, 3, 7, 14];

export function scheduleReview(queue: ReviewItem[], questionId: string, correct: boolean, now = new Date()): ReviewItem[] {
  const existing = queue.find((r) => r.questionId === questionId);
  const rest = queue.filter((r) => r.questionId !== questionId);
  if (!existing && correct) return queue; // only missed questions enter the queue
  const box = existing ? (correct ? existing.box + 1 : 1) : 1;
  if (box > INTERVAL_DAYS.length) return rest; // graduated
  const due = new Date(now.getTime() + INTERVAL_DAYS[box - 1] * 86400000).toISOString();
  return [...rest, { questionId, box, due }];
}

/**
 * Reviews that are due now. Pass `has` to leave out questions that are not in the bank at the
 * moment (a content pack that has not loaded), so a count always matches what a session can show.
 */
export function dueReviews(queue: ReviewItem[], now = new Date(), has?: (questionId: string) => boolean): ReviewItem[] {
  return queue.filter((r) => new Date(r.due).getTime() <= now.getTime() && (!has || has(r.questionId)));
}
