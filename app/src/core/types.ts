// Core domain model. Pure TypeScript with no UI imports, so the same module can be
// shared by the web app, a React Native app, and a Node backend.

export type Section = 'rw' | 'math';
export type StageId = 1 | 2 | 3 | 4 | 5;
export type Difficulty = 1 | 2 | 3 | 4 | 5;

export interface Stage {
  id: StageId;
  name: string;
  gradeBand: string;
  targetRange: [number, number]; // total-score band this stage prepares for
  goal: string;
}

export interface Domain {
  id: string;
  section: Section;
  name: string;
  /** Approximate share of the section's questions on the digital SAT (0–1). */
  examWeight: number;
  description: string;
}

export interface WorkedExample {
  problem: string;
  steps: string[];
  answer: string;
}

export interface Lesson {
  overview: string;
  keyIdeas: string[];
  strategy: string[];
  workedExample: WorkedExample;
  traps: string[];
  eliteTip: string;
}

export interface Skill {
  id: string;
  domainId: string;
  name: string;
  stage: StageId; // stage where the skill is introduced
  prerequisites: string[];
  lesson: Lesson;
  /**
   * The hardest level among this skill's questions in the bank right now. The content index sets it
   * and keeps it current as packs load. It decides how high a rating counts as mastering the skill.
   */
  topLevel?: Difficulty;
}

interface QuestionBase {
  id: string;
  skillId: string;
  difficulty: Difficulty;
  passage?: string;
  prompt: string;
  /** Ordered from gentle nudge to near-solution. */
  hints: string[];
  /** Full step-by-step solution shown after an attempt. */
  explanation: string;
}

export interface McqQuestion extends QuestionBase {
  type: 'mcq';
  choices: [string, string, string, string];
  answer: 0 | 1 | 2 | 3;
  /** Optional per-choice reason a distractor is wrong (index-aligned). */
  whyWrong?: (string | null)[];
}

/** Student-produced response (grid-in). `answer` lists accepted forms; numeric equivalents also accepted. */
export interface SprQuestion extends QuestionBase {
  type: 'spr';
  answer: string[];
}

export type Question = McqQuestion | SprQuestion;

// ---------- Learner state ----------

export interface Profile {
  nickname: string;
  grade: 9 | 10 | 11 | 12;
  targetScore: number;
  dailyMinutes: number;
  testDate?: string; // ISO date
  createdAt: string;
}

export interface SkillState {
  rating: number; // Elo-style ability estimate for the skill
  attempts: number;
  correct: number;
  lastPracticed?: string;
}

export interface ReviewItem {
  questionId: string;
  box: number; // Leitner box 1..4
  due: string; // ISO date-time
}

export interface AttemptRecord {
  questionId: string;
  skillId: string;
  correct: boolean;
  hintsUsed: number;
  seconds: number;
  at: string;
}

export interface TestResult {
  id: string;
  kind: 'diagnostic' | 'checkpoint' | 'mock-rw' | 'mock-math';
  stage?: StageId;
  correct: number;
  total: number;
  scaled?: number;
  passed?: boolean;
  route?: 'easier' | 'harder';
  at: string;
}

export interface Settings {
  breakEveryMinutes: number; // wellbeing guardrail (20–50)
  lateNightReminder: boolean;
  /** True once the first-run walkthrough has been shown. */
  tourSeen?: boolean;
  /** Accessibility: scales all text up by 12.5%. */
  largeText?: boolean;
  /** Colour theme id from core/themes.ts. Older saves may hold 'bright' or 'dark'; normalizeTheme maps them. */
  theme?: string;
  /** Opt-in: copy progress to the class server so a teacher or parent can follow it. */
  syncEnabled?: boolean;
}

export interface AppState {
  schemaVersion: number;
  profile?: Profile;
  unlockedStage: StageId;
  skills: Record<string, SkillState>;
  review: ReviewItem[];
  attempts: AttemptRecord[];
  tests: TestResult[];
  studyLog: Record<string, number>; // yyyy-mm-dd -> minutes
  /** Skill ids whose lesson the student has read to the end. Absent in older saves. */
  lessonsDone?: string[];
  /**
   * The credit earned the FIRST time each question was answered: 0 wrong, 1 right with no hints, in between
   * for right with hints. The score estimate is built from this alone. Absent in older saves.
   */
  firstTries?: Record<string, number>;
  /** Vocabulary: for each word, how many times in a row it has been picked correctly in a quiz. Absent in older saves. */
  vocab?: Record<string, number>;
  settings: Settings;
}
