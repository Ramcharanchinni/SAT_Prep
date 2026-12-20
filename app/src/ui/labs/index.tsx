// Which lesson has which field lab. A skill with no entry here simply has no lab step.
import type { ReactNode } from 'react';
import { CENTRAL_LAB, INFERENCE_LAB, WORD_LAB_FOR_SKILL } from '../../content/labs';
import { MATH_LAB_FOR_SKILL, MATH_LABS } from '../../core/labs';
import { MathLabView } from './MathLabs';
import { JoinLab, SignpostLab, StatementLabView, SubjectLab } from './WordLabs';

const WORD_LABS: Record<string, { title: string; render: () => ReactNode }> = {
  join: { title: 'Join the clauses', render: () => <JoinLab /> },
  signposts: { title: 'Sort the signposts', render: () => <SignpostLab /> },
  subject: { title: 'Find the subject', render: () => <SubjectLab /> },
  central: {
    title: 'Main idea or detail?',
    render: () => (
      <StatementLabView lab={CENTRAL_LAB} copy={{
        title: 'Main idea or detail?',
        blurb: 'Read the short text, then label each statement: is it the main idea, a detail, or something the text never says?',
        takeaway: 'The main idea covers the whole text. A detail is true but covers one part. If you cannot point to the words that support a statement, it is not in the text, however sensible it sounds.',
      }} />
    ),
  },
  inference: {
    title: 'Must be true, or a step too far?',
    render: () => (
      <StatementLabView lab={INFERENCE_LAB} copy={{
        title: 'Must be true, or a step too far?',
        blurb: 'Read the short text, then decide for each statement: does it have to be true if the text is true, or does it go one step beyond?',
        takeaway: 'A good inference is forced by the text: if the text is true, it cannot be false. A statement that is only likely, or that explains why something happened when the text gives no reason, is a step too far.',
      }} />
    ),
  },
};

/** The lab for a skill's lesson, or null when the skill has none. */
export function labFor(skillId: string): { title: string; render: () => ReactNode } | null {
  const math = MATH_LAB_FOR_SKILL[skillId];
  if (math) return { title: MATH_LABS[math].title, render: () => <MathLabView id={math} /> };
  const word = WORD_LAB_FOR_SKILL[skillId];
  return word ? WORD_LABS[word] : null;
}
