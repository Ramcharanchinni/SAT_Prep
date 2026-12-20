// Vocabulary: which words a student knows, and how a vocabulary quiz is put together.
// The words themselves are content (content/vocab.ts); nothing here depends on which words they are.
import type { AppState } from './types';
import { shuffle, type Rng } from './adaptive';
import { todayKey } from './storage';

export type PartOfSpeech = 'adjective' | 'verb' | 'noun';

export interface VocabWord {
  word: string;
  part: PartOfSpeech;
  /** A verb used with no object, such as "fluctuate". Absent for every other word. */
  noObject?: boolean;
  meaning: string;
  /** One sentence with the word left out as ___. The word fits exactly as written, with no ending added. */
  sentence: string;
}

export interface VocabSet {
  id: string;
  title: string;
  blurb: string;
  words: VocabWord[];
}

/** A word counts as known once it has been picked correctly this many times in a row. One right answer can be a guess. */
export const VOCAB_KNOWN_AT = 2;
/** The run of right answers is not counted past this: nothing more is learned from the number. */
export const VOCAB_MAX_RUN = 5;
export const VOCAB_QUIZ_SIZE = 10;

export const vocabRun = (state: AppState, word: string): number => state.vocab?.[word] ?? 0;
export const isWordKnown = (state: AppState, word: string): boolean => vocabRun(state, word) >= VOCAB_KNOWN_AT;
export const knownCount = (state: AppState, words: VocabWord[]): number => words.filter((w) => isWordKnown(state, w.word)).length;

/** Records one quiz answer. A right answer lengthens the word's run; a miss starts it again. The time counts toward the day's study. */
export function recordVocab(state: AppState, word: string, correct: boolean, seconds: number, now = new Date()): AppState {
  const day = todayKey(now);
  const spent = Math.max(1, Math.min(120, Math.round(seconds)));
  return {
    ...state,
    vocab: { ...(state.vocab ?? {}), [word]: correct ? Math.min(VOCAB_MAX_RUN, vocabRun(state, word) + 1) : 0 },
    studyLog: { ...state.studyLog, [day]: Math.round(((state.studyLog[day] ?? 0) + spent / 60) * 100) / 100 },
  };
}

/** True when two words are close enough in meaning that one could be argued to fill the other's blank. */
export function areNear(a: string, b: string, near: string[][]): boolean {
  return near.some((group) => group.includes(a) && group.includes(b));
}

/**
 * The four choices for a word's blank: the word and three others of the same part of speech (and,
 * for verbs, the same need for an object), so grammar alone does not give the answer away, and none of them a near-synonym of the answer.
 */
export function vocabChoices(word: VocabWord, all: VocabWord[], near: string[][], rng: Rng = Math.random): string[] {
  const others = shuffle(all.filter((w) => w.part === word.part && !!w.noObject === !!word.noObject && w.word !== word.word && !areNear(w.word, word.word, near)), rng).slice(0, 3);
  return shuffle([word.word, ...others.map((w) => w.word)], rng);
}

/** The words for one quiz: those not yet known come first, shortest run first, in a fresh order each time. */
export function buildVocabQuiz(words: VocabWord[], state: AppState, rng: Rng = Math.random, size = VOCAB_QUIZ_SIZE): VocabWord[] {
  return shuffle(words, rng).sort((a, b) => vocabRun(state, a.word) - vocabRun(state, b.word)).slice(0, size);
}
