// The shape of a test. Everything a test contains is plain data, so a new test is a new file in src/data.

/** The four sections of the paper-format SAT, in the order they are taken. */
export type SectionId = 'reading' | 'writing' | 'math-nc' | 'math-calc';

export interface Passage {
  title: string;
  /** The italic line above a passage that says where it comes from. */
  intro: string;
  /**
   * One string per paragraph. In a Writing and Language passage, an underlined portion is
   * written [[3|its soil]], where 3 is the number of the question that asks about it.
   */
  paragraphs: string[];
  /** Reading passages are set in fixed lines with a number every five. Writing passages are not. */
  numbered: boolean;
}

interface QuestionBase {
  id: string;
  /**
   * The question. Maths goes between \( and \). A line reference is written {{lines:key}} or,
   * at the start of a sentence, {{Lines:key}}; `refs` says which words of the passage `key` points at.
   */
  prompt: string;
  /** key -> the exact words in the passage. The line numbers are worked out from them, never typed by hand. */
  refs?: Record<string, string>;
  /** The worked solution, one step per entry. May use maths and line references too. */
  explanation: string[];
}

export interface ChoiceQuestion extends QuestionBase {
  kind: 'choice';
  choices: [string, string, string, string];
  answer: 0 | 1 | 2 | 3;
}

/** A student-produced response: the student writes a number into four boxes. */
export interface GridQuestion extends QuestionBase {
  kind: 'grid';
  /** Every form that is marked right, for example ['9/4', '2.25']. Equal values are accepted too. */
  accepted: string[];
}

export type Question = ChoiceQuestion | GridQuestion;

export interface Section {
  id: SectionId;
  title: string;
  /** Time allowed, in minutes. */
  minutes: number;
  /** Only the two Math sections say anything about calculators. */
  calculator?: 'none' | 'permitted';
  directions: string;
  passage?: Passage;
  questions: Question[];
}

export interface TestDef {
  id: string;
  title: string;
  blurb: string;
  sections: Section[];
}

/** The real test's size: questions and minutes per section. Raw scores are converted on this scale. */
export const FULL_TEST: Record<SectionId, { title: string; questions: number; minutes: number }> = {
  reading: { title: 'Reading', questions: 52, minutes: 65 },
  writing: { title: 'Writing and Language', questions: 44, minutes: 35 },
  'math-nc': { title: 'Math: No Calculator', questions: 20, minutes: 25 },
  'math-calc': { title: 'Math: Calculator', questions: 38, minutes: 55 },
};
export const SECTION_ORDER: SectionId[] = ['reading', 'writing', 'math-nc', 'math-calc'];
