import { describe, expect, it } from 'vitest';
import { VOCAB_NEAR, VOCAB_SETS, VOCAB_WORDS } from '../src/content';
import { areNear, buildVocabQuiz, isWordKnown, knownCount, recordVocab, VOCAB_KNOWN_AT, VOCAB_MAX_RUN, vocabChoices } from '../src/core/vocab';
import { defaultState, migrate } from '../src/core/storage';

const seeded = (seed = 1) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

describe('vocabulary content', () => {
  it('has eight sets of ten words, with no word twice', () => {
    expect(VOCAB_SETS).toHaveLength(8);
    for (const set of VOCAB_SETS) expect(set.words, set.id).toHaveLength(10);
    expect(new Set(VOCAB_SETS.map((s) => s.id)).size).toBe(8);
    expect(new Set(VOCAB_WORDS.map((w) => w.word)).size).toBe(VOCAB_WORDS.length);
  });
  it('gives every word a meaning and one sentence with exactly one blank, which does not contain the word itself', () => {
    for (const w of VOCAB_WORDS) {
      expect(w.word, w.word).toMatch(/^[a-z]+$/);
      expect(w.meaning.length, w.word).toBeGreaterThan(5);
      expect(w.meaning.toLowerCase(), w.word).not.toContain(w.word);
      expect(w.sentence.split('___'), w.word).toHaveLength(2);
      expect(w.sentence.toLowerCase(), w.word).not.toMatch(new RegExp(`\\b${w.word}`));
      expect(w.sentence, w.word).toMatch(/[.!?"]$/);
      // "a" or "an" straight before the blank would rule choices in or out by their first letter.
      expect(w.sentence, w.word).not.toMatch(/\b(a|an|A|An) ___/);
    }
  });
  it('lists as near-synonyms only words that exist', () => {
    const words = new Set(VOCAB_WORDS.map((w) => w.word));
    for (const group of VOCAB_NEAR) for (const w of group) expect(words.has(w), w).toBe(true);
  });
});

describe('vocabulary quiz', () => {
  it('offers the word and three others of the same part of speech, none a near-synonym, for every word', () => {
    for (const w of VOCAB_WORDS) {
      for (const seed of [1, 2, 3, 4, 5]) {
        const choices = vocabChoices(w, VOCAB_WORDS, VOCAB_NEAR, seeded(seed));
        expect(new Set(choices).size, w.word).toBe(4);
        expect(choices, w.word).toContain(w.word);
        for (const c of choices) {
          expect(VOCAB_WORDS.find((x) => x.word === c)!.part, `${w.word} / ${c}`).toBe(w.part);
          expect(!!VOCAB_WORDS.find((x) => x.word === c)!.noObject, `${w.word} / ${c}`).toBe(!!w.noObject);
          if (c !== w.word) expect(areNear(c, w.word, VOCAB_NEAR), `${w.word} / ${c}`).toBe(false);
        }
      }
    }
  });
  it('leaves every word at least five possible wrong choices, so quizzes vary', () => {
    for (const w of VOCAB_WORDS) {
      const pool = VOCAB_WORDS.filter((x) => x.part === w.part && !!x.noObject === !!w.noObject && x.word !== w.word && !areNear(x.word, w.word, VOCAB_NEAR));
      expect(pool.length, w.word).toBeGreaterThanOrEqual(5);
    }
  });
  it('does not always put the answer in the same place', () => {
    const w = VOCAB_WORDS[0];
    const places = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((seed) => vocabChoices(w, VOCAB_WORDS, VOCAB_NEAR, seeded(seed)).indexOf(w.word)));
    expect(places.size).toBeGreaterThan(1);
  });
  it('a word is known after two right answers in a row, and a miss starts the count again', () => {
    let s = defaultState();
    s = recordVocab(s, 'candid', true, 5);
    expect(isWordKnown(s, 'candid')).toBe(false);
    s = recordVocab(s, 'candid', true, 5);
    expect(s.vocab?.candid).toBe(VOCAB_KNOWN_AT);
    expect(isWordKnown(s, 'candid')).toBe(true);
    s = recordVocab(s, 'candid', false, 5);
    expect(isWordKnown(s, 'candid')).toBe(false);
    for (let i = 0; i < 9; i++) s = recordVocab(s, 'candid', true, 5);
    expect(s.vocab?.candid).toBe(VOCAB_MAX_RUN);
    expect(knownCount(s, VOCAB_WORDS)).toBe(1);
  });
  it('counts quiz time toward the day, and leaves skills, the answer log and the score estimate alone', () => {
    const now = new Date('2026-03-04T10:00:00');
    const s = recordVocab(defaultState(), 'wry', true, 30, now);
    expect(s.studyLog['2026-03-04']).toBe(0.5);
    expect(s.attempts).toHaveLength(0);
    expect(s.skills).toEqual({});
    expect(s.firstTries).toEqual({});
  });
  it('a quiz starts with the words not yet known', () => {
    const set = VOCAB_SETS[0].words;
    let s = defaultState();
    for (const w of set.slice(0, 6)) { s = recordVocab(s, w.word, true, 3); s = recordVocab(s, w.word, true, 3); }
    const quiz = buildVocabQuiz(set, s, seeded(4), 4);
    expect(quiz.map((w) => w.word).sort()).toEqual(set.slice(6).map((w) => w.word).sort());
    expect(buildVocabQuiz(VOCAB_WORDS, defaultState(), seeded(2))).toHaveLength(10);
  });
  it('a damaged save cannot put anything but small whole numbers in the vocabulary record', () => {
    const s = migrate({ schemaVersion: 1, skills: {}, attempts: [], vocab: { candid: 2, wry: 99, grave: 'yes', novel: 1.5, sound: -1 } });
    expect(s.vocab).toEqual({ candid: 2 });
    expect(migrate({ schemaVersion: 1, skills: {}, attempts: [] }).vocab).toEqual({});
  });
});
