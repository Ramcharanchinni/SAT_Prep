// Render checks: every page must draw without throwing, and must show the controls the test relies on.
// Runs in Node with stand-ins for the browser's window and storage (effects do not run when rendering to text).
import { beforeEach, describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { DIAGNOSTIC as T } from '../src/data/diagnostic';
import { answer, begin, grade, start, submitSection, type Session } from '../src/lib/session';
import { SECTION_ORDER } from '../src/lib/types';

const store = new Map<string, string>();
const g = globalThis as unknown as Record<string, unknown>;
g.localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); }, removeItem: (k: string) => { store.delete(k); } };
g.window = { location: { hash: '' }, addEventListener() {}, removeEventListener() {}, scrollTo() {} };

async function render(hash: string) {
  (g.window as { location: { hash: string } }).location.hash = hash;
  const { App } = await import('../src/App');
  return renderToString(<App />);
}
/** A sitting that has reached the given section and is on its first question. */
function reach(sectionIndex: number): Session {
  let s = begin(start(T, 'full', SECTION_ORDER));
  for (let i = 0; i < sectionIndex; i++) s = begin(submitSection(s, T));
  return s;
}
const sitting = (s: Session) => store.set('classic-sat:session', JSON.stringify(s));

describe('pages', () => {
  beforeEach(() => store.clear());

  it('the landing page explains the format and offers the three ways to start', async () => {
    const html = await render('');
    for (const text of ['Take Full Practice Test', 'Section Drills', 'Score Calculator', 'Evidence-Based Reading and Writing', '400–1600', 'Writing and Language']) expect(html, text).toContain(text);
    expect(html).not.toContain('test in progress');
  });
  it('the landing page offers to resume a test that is under way', async () => {
    sitting(answer(reach(0), 'r1', '0'));
    expect(await render('')).toContain('Resume Test');
  });
  it('section drills offer the two Math sections as a toggle', async () => {
    const html = await render('#/drills');
    for (const text of ['Reading', 'Writing and Language', 'No-Calculator', 'Calculator Permitted', 'Start drill']) expect(html, text).toContain(text);
  });
  it('the score calculator shows a total and both section scores', async () => {
    const html = await render('#/calculator');
    for (const text of ['Total score', 'Reading test score', 'out of', '52', '44', '58']) expect(html, text).toContain(text);
  });
  it('results say so when there are none', async () => {
    expect(await render('#/results')).toContain('No results yet');
  });
});

describe('the test screen', () => {
  beforeEach(() => store.clear());

  it('shows a cover page before the clock starts', async () => {
    sitting(start(T, 'full', SECTION_ORDER));
    const html = await render('#/test');
    for (const text of ['Begin Section', 'Directions', 'Reading Test']) expect(html, text).toContain(text);
  });
  it('Reading: top bar, numbered passage, choices, flag and strike-through', async () => {
    sitting(reach(0));
    const html = await render('#/test');
    for (const text of ['Reading Test', 'Time remaining', 'Pause', 'Submit', 'Flag for Review', 'Strike-through', 'Marguerite had expected the shop to', 'type="radio"', 'most nearly means']) expect(html, text).toContain(text);
    expect(html).toMatch(/Line<\/span>5/);                      // the first line number is labelled, as in a booklet
    expect(html).not.toContain('{{');                          // every line reference was filled in
    expect(html).toContain('Test paused');                     // a sitting reloaded from storage comes back paused
  });
  it('Writing: the passage carries numbered, underlined portions', async () => {
    sitting(reach(1));
    const html = await render('#/test');
    for (const text of ['Writing and Language Test', 'NO CHANGE', 'id="portion-1"', 'id="portion-5"', 'underline']) expect(html, text).toContain(text);
    expect(html).not.toContain('[[');
  });
  it('Math without a calculator: typeset maths and the notice', async () => {
    sitting(reach(2));
    const html = await render('#/test');
    for (const text of ['No calculator in this section', 'class="katex"', '<math']) expect(html, text).toContain(text);
  });
  it('Math with a calculator: the four answer boxes', async () => {
    sitting(reach(3));
    const html = await render('#/test');
    for (const text of ['Calculator permitted in this section', 'Answer box 1 of 4', 'Answer box 4 of 4']) expect(html, text).toContain(text);
    expect(html).not.toContain('type="radio"');
  });
});

describe('the score report', () => {
  beforeEach(() => store.clear());

  it('shows scaled scores and explains every question', async () => {
    let s = reach(0);
    s = answer(s, 'r1', '0');
    while (s.phase !== 'done') s = submitSection(begin(s), T);
    const attempt = grade(T, s);
    store.set('classic-sat:history', JSON.stringify([attempt]));
    const html = await render(`#/results/${attempt.id}`);
    for (const text of ['Estimated total score', 'Evidence-Based Reading and Writing', 'Answer review', 'Your answer', 'Correct answer', 'Step-by-step explanation', 'No answer', 'Past scores']) expect(html, text).toContain(text);
    expect(html).toContain(String(attempt.scores!.total));
    expect((html.match(/Step-by-step explanation/g) ?? []).length).toBe(15);
  });
});
