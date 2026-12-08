// Content packs: the validator, the growable question bank, and every pack shipped in public/content/packs.
import { describe, expect, it } from 'vitest';
import { addQuestions, BUILT_IN_COUNT, QUESTIONS, questionById, SKILLS } from '../src/content';
import { buildPractice } from '../src/core/adaptive';
import { checkManifest, checkPack, checkQuestion } from '../src/core/contentPack';
import { isSprCorrect } from '../src/core/guardrails';
import { defaultState } from '../src/core/storage';

// Node's file and path modules, loaded by name so the type-checker does not need Node's type package.
const node = async (name: string) => import(/* @vite-ignore */ ['node', name].join(':'));
const skillIds = new Set(SKILLS.map((s) => s.id));
const builtIn = new Set(QUESTIONS.map((q) => q.id));
const good = { id: 'x-1', skillId: 'm-lin-eq', difficulty: 2, type: 'mcq', prompt: 'What is 1 + 1?', choices: ['1', '2', '3', '4'], answer: 1, hints: ['Count up.'], explanation: '1 + 1 = 2.', whyWrong: ['Too small.', null, 'Too big.', 'Too big.'] };

describe('question validation', () => {
  it('accepts a well-formed question of each type', () => {
    expect(typeof checkQuestion(good, skillIds)).toBe('object');
    expect(typeof checkQuestion({ id: 'x-2', skillId: 'm-lin-eq', difficulty: 1, type: 'spr', prompt: 'What is 1/2 as a decimal?', answer: ['.5', '1/2'], hints: ['Divide.'], explanation: '1 ÷ 2 = 0.5.' }, skillIds)).toBe('object');
  });
  it('refuses anything malformed, with a reason', () => {
    const bad: [string, unknown][] = [
      ['unknown skill', { ...good, skillId: 'm-made-up' }],
      ['difficulty', { ...good, difficulty: 6 }],
      ['4 choices', { ...good, choices: ['1', '2', '3'] }],
      ['different', { ...good, choices: ['1', '2', '2', '4'] }],
      ['answer', { ...good, answer: 4 }],
      ['whyWrong', { ...good, whyWrong: ['a', 'b', 'c', 'd'] }],
      ['hints', { ...good, hints: [] }],
      ['explanation', { ...good, explanation: '' }],
      ['id', { ...good, id: '<script>alert(1)</script>' }],
      ['type', { ...good, type: 'essay' }],
      ['grid-in', { id: 'x-3', skillId: 'm-lin-eq', difficulty: 1, type: 'spr', prompt: 'p', answer: ['twelve'], hints: ['h'], explanation: 'e' }],
      ['not an object', 'just a string'],
    ];
    for (const [reason, q] of bad) {
      const res = checkQuestion(q, skillIds);
      expect(typeof res, reason).toBe('string');
      expect(res as string).toContain(reason);
    }
  });
  it('a pack cannot overwrite a built-in question or repeat an id', () => {
    const res = checkPack({ id: 'test', title: 'Test', released: '2026-11-28', questions: [{ ...good, id: 'q-lin-1' }, good, good] }, skillIds, builtIn);
    expect(typeof res).toBe('object');
    if (typeof res === 'object') { expect(res.accepted.map((q) => q.id)).toEqual(['x-1']); expect(res.rejected).toHaveLength(2); }
  });
  it('a broken pack or manifest is refused whole', () => {
    expect(typeof checkPack({ id: 'test', title: 'T', released: 'yesterday', questions: [good] }, skillIds, builtIn)).toBe('string');
    expect(typeof checkPack({ id: 'test', title: 'T', released: '2026-11-28', questions: [] }, skillIds, builtIn)).toBe('string');
    expect(typeof checkManifest({ version: '1', packs: [{ id: 'a', file: '../../etc/passwd.json' }] })).toBe('string');
    expect(typeof checkManifest({ version: '1', packs: [{ id: 'a', file: 'https://evil.example/x.json' }] })).toBe('string');
    expect(typeof checkManifest('nope')).toBe('string');
  });
});

describe('shipped packs', async () => {
  const fs = await node('fs');
  const dir = new URL('../public/content/', import.meta.url);
  const files: string[] = fs.readdirSync(new URL('packs/', dir)).filter((f: string) => f.endsWith('.json')).sort();
  const packs = files.map((f) => ({ file: f, raw: JSON.parse(fs.readFileSync(new URL(`packs/${f}`, dir), 'utf8')) }));

  it('there is at least one pack and the manifest matches the files exactly', async () => {
    expect(files.length).toBeGreaterThan(0);
    const { buildManifest } = await import(/* @vite-ignore */ new URL('../scripts/content-manifest.mjs', import.meta.url).href);
    expect(fs.readFileSync(new URL('manifest.json', dir), 'utf8'), 'run "npm run content:manifest"').toBe(buildManifest());
    const manifest = checkManifest(JSON.parse(fs.readFileSync(new URL('manifest.json', dir), 'utf8')));
    expect(typeof manifest).toBe('object');
  });

  it('every question in every pack passes validation, with no id used twice anywhere', () => {
    const taken = new Set(builtIn);
    for (const { file, raw } of packs) {
      const res = checkPack(raw, skillIds, taken);
      expect(typeof res, `${file}: ${res}`).toBe('object');
      if (typeof res !== 'object') continue;
      expect(res.rejected, `${file} has rejected questions`).toEqual([]);
      expect(`${res.id}.json`).toBe(file);
      for (const q of res.accepted) taken.add(q.id);
    }
  });

  it('Reading and Writing questions in packs use the real test\'s format: a 25 to 150 word passage, one blank, choices made of words', () => {
    const problems: string[] = [];
    for (const { raw } of packs) {
      for (const q of raw.questions.filter((x: { skillId: string }) => x.skillId.startsWith('rw-'))) {
        const words = String(q.passage ?? '').trim().split(/\s+/).filter(Boolean).length;
        if (words < 25 || words > 150) problems.push(`${q.id}: ${words} words`);
        if ((String(q.passage ?? '').match(/_{3,}/g) ?? []).length > 1) problems.push(`${q.id}: more than one blank`);
        for (const c of q.choices ?? []) if (!/[\p{L}\p{N}]/u.test(c) || /no punctuation/i.test(c)) problems.push(`${q.id}: the choice "${c}" has no words`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('every pack question explains each wrong choice, and grid-in answers agree with themselves', () => {
    for (const { raw } of packs) {
      for (const q of raw.questions) {
        if (q.type === 'mcq') { expect(q.whyWrong.filter((w: string | null) => w === null), q.id).toHaveLength(1); expect(q.whyWrong[q.answer], q.id).toBeNull(); }
        else for (const a of q.answer) expect(isSprCorrect(a, q.answer), q.id).toBe(true);
        expect(q.hints.length, q.id).toBeGreaterThanOrEqual(2);
        // Choices are re-ordered for each student, so no text may name a choice by letter or position.
        for (const t of [q.explanation, ...q.hints, ...(q.whyWrong ?? []).filter(Boolean)]) expect(/\b[Cc]hoice [A-D]\b|\b(first|second|third|fourth|last) choice\b/.test(t), `${q.id}: ${t}`).toBe(false);
      }
    }
  });
});

describe('growing the bank', () => {
  it('pack questions join the bank once and are used in practice', () => {
    const before = QUESTIONS.length;
    expect(before).toBe(BUILT_IN_COUNT);
    const q = checkQuestion({ ...good, id: 'x-new', difficulty: 1 }, skillIds);
    if (typeof q === 'string') throw new Error(q);
    expect(addQuestions([q])).toBe(1);
    expect(addQuestions([q])).toBe(0); // loading the same pack again changes nothing
    expect(QUESTIONS.length).toBe(before + 1);
    expect(questionById.get('x-new')?.prompt).toBe('What is 1 + 1?');
    const set = buildPractice('m-lin-eq', defaultState(), QUESTIONS, 5);
    expect(set).toHaveLength(5);
    expect(set.some((p) => p.id === 'x-new')).toBe(true);
  });
});

describe('service worker build stamp', async () => {
  const fs = await node('fs');
  const { PLACEHOLDER, stampSource } = await import(/* @vite-ignore */ new URL('../scripts/stamp-sw.mjs', import.meta.url).href);
  const source: string = fs.readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');

  it('the worker has exactly one place for the build id, and stamping fills it', () => {
    expect(source.split(PLACEHOLDER)).toHaveLength(2);
    const stamped: string = stampSource(source, 'abc123def456');
    expect(stamped).toContain("const BUILD = 'abc123def456';");
    expect(stamped).not.toContain(PLACEHOLDER);
  });
  it('stamping refuses a worker that lost its placeholder or gained a second one', () => {
    expect(() => stampSource('const BUILD = 1;', 'x')).toThrow();
    expect(() => stampSource(`${PLACEHOLDER} ${PLACEHOLDER}`, 'x')).toThrow();
  });
  it('question packs live in a cache that survives a new release', () => {
    expect(source).toContain("const CONTENT = 'sat-ascend-content';");
    expect(source).toMatch(/const keep = new Set\(\[SHELL, CONTENT\]\)/);
  });
});
