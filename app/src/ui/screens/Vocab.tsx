// The vocabulary section of Reading and Writing: sets of words to study as cards and to test in a
// fill-the-blank quiz. A word is "known" after two right answers in a row.
import { useRef, useState } from 'react';
import { VOCAB_NEAR, VOCAB_SETS, VOCAB_WORDS } from '../../content';
import { buildVocabQuiz, isWordKnown, knownCount, recordVocab, VOCAB_KNOWN_AT, vocabChoices, type VocabSet, type VocabWord } from '../../core/vocab';
import { useApp } from '../store';
import { Bar, Card, Pill } from '../components/Bits';
import { Icon } from '../components/Icon';

type View = { kind: 'sets' } | { kind: 'cards'; set: VocabSet } | { kind: 'quiz'; title: string; words: VocabWord[]; run: number };

/** The sentence with its blank shown as a gap, or filled with the word once the answer is out. */
function Sentence({ word, filled }: { word: VocabWord; filled: boolean }) {
  const [before, after] = word.sentence.split('___');
  return <p className="vocab-sentence">{before}{filled ? <b className="vocab-fill">{word.word}</b> : <span className="vocab-gap" aria-label="blank" />}{after}</p>;
}

export function Vocab() {
  const { state, go } = useApp();
  const [view, setView] = useState<View>({ kind: 'sets' });
  const quiz = (title: string, words: VocabWord[]) => setView((v) => ({ kind: 'quiz', title, words, run: v.kind === 'quiz' ? v.run + 1 : 0 }));

  if (view.kind === 'cards') return <Cards set={view.set} onBack={() => setView({ kind: 'sets' })} onQuiz={() => quiz(view.set.title, view.set.words)} />;
  if (view.kind === 'quiz') return <Quiz key={view.run} title={view.title} words={view.words} onBack={() => setView({ kind: 'sets' })} onAgain={() => quiz(view.title, view.words)} />;

  const known = knownCount(state, VOCAB_WORDS);
  return (
    <div className="page">
      <button className="ghost" onClick={() => go({ name: 'courses' })}>← Courses</button>
      <header className="page-head">
        <div>
          <div className="row gap wrap"><Pill tone="rw">Reading &amp; Writing</Pill><Pill>{VOCAB_WORDS.length} words</Pill></div>
          <h1>Vocabulary</h1>
          <p className="muted">The words SAT passages and answer choices lean on. Study a set as cards, then fill the blanks. A word is yours after {VOCAB_KNOWN_AT} right answers in a row.</p>
        </div>
      </header>

      <Card>
        <div className="row between wrap gap">
          <div className="stack vocab-total">
            <h2><Icon name="book" /> {known} of {VOCAB_WORDS.length} words known</h2>
            <Bar value={known / VOCAB_WORDS.length} tone="good" />
          </div>
          <button className="primary" onClick={() => quiz('Mixed quiz', VOCAB_WORDS)}>Mixed quiz: 10 words</button>
        </div>
        <p className="muted small">The mixed quiz draws from every set and starts with the words you do not know yet.</p>
      </Card>

      <div className="course-grid">
        {VOCAB_SETS.map((set) => {
          const n = knownCount(state, set.words);
          return (
            <article key={set.id} className="course-card rw">
              <h3 className="course-name">{set.title}</h3>
              <p className="small muted">{set.blurb}</p>
              <div className="course-actions">
                <Bar value={n / set.words.length} tone="good" />
                <div className="small muted">{n} of {set.words.length} known</div>
                <div className="row gap wrap">
                  <button className="secondary" onClick={() => setView({ kind: 'cards', set })}>Study cards</button>
                  <button className={n === set.words.length ? 'secondary' : 'primary'} onClick={() => quiz(set.title, set.words)}>Quiz</button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

function Cards({ set, onBack, onQuiz }: { set: VocabSet; onBack: () => void; onQuiz: () => void }) {
  const { state } = useApp();
  const [at, setAt] = useState(0);
  const [open, setOpen] = useState(false);
  const word = set.words[at];
  const move = (to: number) => { setAt(to); setOpen(false); };
  return (
    <div className="page">
      <button className="ghost" onClick={onBack}>← Vocabulary</button>
      <header className="page-head"><div><div className="eyebrow">Study cards</div><h1>{set.title}</h1><p className="muted">Say the meaning to yourself first, then turn the card to check.</p></div></header>
      <Card className="vocab-card">
        <div className="row between gap wrap">
          <span className="mono small muted">Card {at + 1} of {set.words.length} · {word.part}</span>
          {isWordKnown(state, word.word) && <span className="lab-stamp">Known</span>}
        </div>
        <div className="vocab-word">{word.word}</div>
        {open ? (
          <div className="vocab-back reveal">
            <p className="vocab-meaning">{word.meaning}</p>
            <Sentence word={word} filled />
          </div>
        ) : (
          <button className="secondary" onClick={() => setOpen(true)}>Show the meaning</button>
        )}
        <div className="row gap between wrap">
          <button className="ghost" disabled={at === 0} onClick={() => move(at - 1)}>← Previous</button>
          {at < set.words.length - 1
            ? <button className="primary" onClick={() => move(at + 1)}>Next word →</button>
            : <button className="primary" onClick={onQuiz}>Quiz this set →</button>}
        </div>
      </Card>
      <div className="vocab-dots" role="group" aria-label="Words in this set">
        {set.words.map((w, i) => (
          <button key={w.word} className={`secondary tile ${i === at ? 'cur' : ''} ${isWordKnown(state, w.word) ? 'ok' : ''}`} aria-pressed={i === at} onClick={() => move(i)}>{w.word}</button>
        ))}
      </div>
    </div>
  );
}

function Quiz({ title, words, onBack, onAgain }: { title: string; words: VocabWord[]; onBack: () => void; onAgain: () => void }) {
  const { state, update } = useApp();
  // Chosen once, when the quiz opens, so the questions and their choices do not move as answers are recorded.
  const [items] = useState(() => buildVocabQuiz(words, state).map((word) => ({ word, choices: vocabChoices(word, VOCAB_WORDS, VOCAB_NEAR) })));
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [missed, setMissed] = useState<VocabWord[]>([]);
  const shownAt = useRef(Date.now());

  if (at >= items.length) {
    const right = items.length - missed.length;
    return (
      <div className="page">
        <button className="ghost" onClick={onBack}>← Vocabulary</button>
        <header className="page-head"><div><div className="eyebrow">Quiz finished</div><h1>{title}</h1></div></header>
        <Card>
          <div className="row gap wrap tryit-done" role="status">
            <span className="lab-stamp">{right} of {items.length}</span>
            <p>{missed.length === 0 ? 'Every blank filled correctly.' : 'The words below are worth another look. They will come first in your next quiz.'}</p>
          </div>
          {missed.length > 0 && (
            <dl className="vocab-list">
              {missed.map((w) => <div key={w.word}><dt>{w.word}</dt><dd>{w.meaning}</dd></div>)}
            </dl>
          )}
          <div className="row gap wrap end">
            <button className="secondary" onClick={onBack}>Back to the sets</button>
            <button className="primary" onClick={onAgain}>Quiz again</button>
          </div>
        </Card>
      </div>
    );
  }

  const { word, choices } = items[at];
  const pick = (choice: string) => {
    if (picked) return;
    const correct = choice === word.word;
    setPicked(choice);
    if (!correct) setMissed((m) => [...m, word]);
    update((s) => recordVocab(s, word.word, correct, (Date.now() - shownAt.current) / 1000));
  };
  const next = () => { setAt(at + 1); setPicked(null); shownAt.current = Date.now(); };
  const correct = picked === word.word;
  return (
    <div className="page">
      <button className="ghost" onClick={onBack}>← Vocabulary</button>
      <header className="page-head"><div><div className="eyebrow">Fill the blank</div><h1>{title}</h1></div></header>
      <Card className="vocab-card">
        <span className="mono small muted">Word {at + 1} of {items.length}</span>
        <Sentence word={word} filled={!!picked} />
        <div className="lab-tiles" role="group" aria-label="Choices for the blank">
          {choices.map((c) => (
            <button key={c} className={`secondary tile ${picked ? (c === word.word ? 'ok' : c === picked ? 'no' : '') : ''}`} disabled={!!picked} onClick={() => pick(c)}>{c}</button>
          ))}
        </div>
        {picked && (
          <>
            <p className={`lab-verdict reveal ${correct ? '' : 'no'}`} role="status">
              <Icon name={correct ? 'check' : 'cross'} size={18} />
              <span>{correct ? 'Right. ' : `Not "${picked}". `}<b>{word.word}</b> means {word.meaning}.</span>
            </p>
            <div className="row end"><button className="primary" onClick={next}>{at === items.length - 1 ? 'See how you did' : 'Next word →'}</button></div>
          </>
        )}
      </Card>
    </div>
  );
}
