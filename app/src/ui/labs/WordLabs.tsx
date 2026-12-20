// The Reading and Writing field labs: tap, sort and decide. The sentences and verdicts are in content/labs.ts.
import { useState, type ReactNode } from 'react';
import {
  JOIN_MARKS, JOIN_ROUNDS, SIGNPOST_JOBS, SIGNPOSTS, SUBJECT_ITEMS, type JoinMark, type StatementLab,
} from '../../content/labs';
import { Icon } from '../components/Icon';
import { LabShell } from './Shell';

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** A right-or-wrong note under whatever the student just tried. */
function Verdict({ ok, children }: { ok: boolean; children: ReactNode }) {
  return (
    <p className={`lab-verdict reveal ${ok ? 'ok' : 'no'}`} role="status">
      <Icon name={ok ? 'check' : 'cross'} size={18} /><span>{children}</span>
    </p>
  );
}

// ---------- Join the clauses ----------

export function JoinLab() {
  const [round, setRound] = useState(0);
  // For each pair, the marks the student has tried so far.
  const [tried, setTried] = useState<JoinMark[][]>(() => JOIN_ROUNDS.map(() => []));
  const [last, setLast] = useState<JoinMark | null>(null);
  const r = JOIN_ROUNDS[round];
  const works = (i: number) => JOIN_MARKS.filter((m) => JOIN_ROUNDS[i].verdicts[m.id].ok).map((m) => m.id);
  const found = (i: number) => works(i).filter((m) => tried[i].includes(m)).length;
  const cleared = (i: number) => found(i) === works(i).length;
  const pick = (m: JoinMark) => {
    setLast(m);
    setTried((was) => was.map((list, i) => (i === round && !list.includes(m) ? [...list, m] : list)));
  };
  const go = (i: number) => { setRound(i); setLast(null); };
  const mark = last ? JOIN_MARKS.find((m) => m.id === last)! : null;
  const joined = mark ? `${r.left}${mark.shows}${mark.id === 'period' ? ` ${capital(r.right)}` : ` ${r.right}`}.` : null;
  return (
    <LabShell title="Join the clauses" blurb="Two parts of a sentence, and six ways to join them. Try the marks and find every one that works. The reason appears each time."
      takeaway="First ask whether each side could stand alone as a sentence. Two complete sentences take a period, a semicolon, or a comma with a joining word, and never a comma alone. A colon comes after a complete sentence and announces what explains it."
      tasks={JOIN_ROUNDS.map((_, i) => ({ text: `Pair ${i + 1}: find ${works(i).length === 1 ? 'the one join that works' : `all ${works(i).length} joins that work`}.`, done: cleared(i) }))}>
      <div className="lab-stage">
        <div className="join-pair" aria-label={`Pair ${round + 1} of ${JOIN_ROUNDS.length}`}>
          <span className="join-part">{r.left}</span>
          <span className="join-gap" aria-hidden="true">{mark ? (mark.shows || '∅') : '?'}</span>
          <span className="join-part">{r.right}</span>
        </div>
        <div className="lab-tiles" role="group" aria-label="Ways to join the two parts">
          {JOIN_MARKS.map((m) => {
            const was = tried[round].includes(m.id);
            const ok = r.verdicts[m.id].ok;
            return (
              <button key={m.id} type="button" className={`secondary tile ${was ? (ok ? 'ok' : 'no') : ''} ${last === m.id ? 'cur' : ''}`} onClick={() => pick(m.id)} aria-pressed={last === m.id}>
                <span className="tile-mark" aria-hidden="true">{m.shows.trim() || '∅'}</span>{m.label}
              </button>
            );
          })}
        </div>
        {mark && joined && (
          <>
            <p className="join-result">{joined}</p>
            <Verdict ok={r.verdicts[mark.id].ok}>{r.verdicts[mark.id].why}</Verdict>
          </>
        )}
        <div className="row gap between lab-pager">
          <span className="mono small">Pair {round + 1} of {JOIN_ROUNDS.length} · {found(round)} of {works(round).length} found</span>
          <div className="row gap">
            <button type="button" className="ghost" disabled={round === 0} onClick={() => go(round - 1)}>← Previous pair</button>
            <button type="button" className={cleared(round) ? 'primary' : 'secondary'} disabled={round === JOIN_ROUNDS.length - 1} onClick={() => go(round + 1)}>Next pair →</button>
          </div>
        </div>
      </div>
    </LabShell>
  );
}

// ---------- Sort the signposts ----------

export function SignpostLab() {
  const [at, setAt] = useState(0);
  const [misses, setMisses] = useState(0);
  const [answer, setAnswer] = useState<string | null>(null);
  const done = at >= SIGNPOSTS.length;
  const s = SIGNPOSTS[Math.min(at, SIGNPOSTS.length - 1)];
  const right = answer === s.job;
  const choose = (job: string) => {
    if (answer !== null && right) return;
    setAnswer(job);
    if (job !== s.job) setMisses((m) => m + 1);
  };
  const next = () => { setAt(at + 1); setAnswer(null); };
  const again = () => { setAt(0); setMisses(0); setAnswer(null); };
  return (
    <LabShell title="Sort the signposts" blurb="A transition is a signpost: it tells the reader which way the next sentence goes. Send each one to the job it does."
      takeaway="Name the relationship between the two sentences before you look at the choices. Words in the same family still differ: nevertheless means in spite of that, by contrast compares two things, and instead swaps one for another."
      tasks={[
        { text: `Sort all ${SIGNPOSTS.length} signposts.`, done },
        { text: 'Finish with no more than two misses.', done: done && misses <= 2 },
      ]}>
      <div className="lab-stage">
        {done ? (
          <div className="lab-finish">
            <p><b>All {SIGNPOSTS.length} sorted, with {misses} {misses === 1 ? 'miss' : 'misses'}.</b></p>
            <button type="button" className="secondary" onClick={again}>Sort them again</button>
          </div>
        ) : (
          <>
            <div className="signpost" aria-live="polite"><span className="signpost-board">{s.word},</span><span className="signpost-post" aria-hidden="true" /></div>
            <div className="lab-tiles" role="group" aria-label="What job does this transition do?">
              {SIGNPOST_JOBS.map((j) => (
                <button key={j.id} type="button" className={`secondary tile ${answer === j.id ? (right ? 'ok' : 'no') : ''}`} onClick={() => choose(j.id)} disabled={answer !== null && right}>{j.label}</button>
              ))}
            </div>
            {answer !== null && (right
              ? <Verdict ok>{s.note}</Verdict>
              : <Verdict ok={false}>Not that one. Try the sentence "It rained all night. {s.word}, …" and ask which way it turns.</Verdict>)}
            <div className="row gap between lab-pager">
              <span className="mono small">{at + 1} of {SIGNPOSTS.length} · {misses} {misses === 1 ? 'miss' : 'misses'}</span>
              <button type="button" className="primary" disabled={!right} onClick={next}>{at === SIGNPOSTS.length - 1 ? 'Finish' : 'Next signpost →'}</button>
            </div>
          </>
        )}
      </div>
    </LabShell>
  );
}

// ---------- Find the subject ----------

export function SubjectLab() {
  const [at, setAt] = useState(0);
  const [tapped, setTapped] = useState<number | null>(null);
  const [verb, setVerb] = useState<string | null>(null);
  const [solved, setSolved] = useState<boolean[]>(() => SUBJECT_ITEMS.map(() => false));
  const item = SUBJECT_ITEMS[at];
  const found = tapped === item.subject;
  const rightVerb = verb === item.verbs[0];
  // The two verbs are offered in a fixed but varied order, so the right one is not always first.
  const verbs = at % 2 === 0 ? [item.verbs[0], item.verbs[1]] : [item.verbs[1], item.verbs[0]];
  const chooseVerb = (v: string) => {
    setVerb(v);
    if (v === item.verbs[0]) setSolved((was) => was.map((x, i) => x || i === at));
  };
  const go = (i: number) => { setAt(i); setTapped(null); setVerb(null); };
  return (
    <LabShell title="Find the subject" blurb="A verb agrees with its subject, and the subject is often not the nearest noun. Tap the one word the verb is about, then choose the verb."
      takeaway="Cross out the describing phrases (of the…, in the…, along with…, which…) and what is left is the subject. After there is or there are, look for the subject after the verb."
      tasks={SUBJECT_ITEMS.map((_, i) => ({ text: `Sentence ${i + 1}: find the subject and choose its verb.`, done: solved[i] }))}>
      <div className="lab-stage">
        <p className="subject-line" aria-label="Tap the subject of the missing verb">
          {item.words.map((w, i) => (w === '___'
            ? <span key={i} className="subject-blank">{rightVerb ? verb : '?'}</span>
            : <button key={i} type="button" className={`word ${tapped === i ? (i === item.subject ? 'ok' : 'no') : ''}`} onClick={() => { setTapped(i); setVerb(null); }} aria-pressed={tapped === i}>{w}</button>))}
        </p>
        {tapped !== null && !found && <Verdict ok={false}>The verb is not about "{item.words[tapped].replace(/[.,]/g, '')}". Cross out the phrases that only describe, and see what is left.</Verdict>}
        {found && (
          <>
            <Verdict ok>Yes: the verb is about "{item.words[item.subject].replace(/[.,]/g, '')}". Now choose the verb.</Verdict>
            <div className="lab-tiles" role="group" aria-label="Choose the verb">
              {verbs.map((v) => <button key={v} type="button" className={`secondary tile ${verb === v ? (v === item.verbs[0] ? 'ok' : 'no') : ''}`} onClick={() => chooseVerb(v)} aria-pressed={verb === v}>{v}</button>)}
            </div>
            {verb !== null && <Verdict ok={rightVerb}>{rightVerb ? item.why : `"${verb}" does not agree with "${item.words[item.subject].replace(/[.,]/g, '')}". Try the other one.`}</Verdict>}
          </>
        )}
        <div className="row gap between lab-pager">
          <span className="mono small">Sentence {at + 1} of {SUBJECT_ITEMS.length}</span>
          <div className="row gap">
            <button type="button" className="ghost" disabled={at === 0} onClick={() => go(at - 1)}>← Previous</button>
            <button type="button" className={solved[at] ? 'primary' : 'secondary'} disabled={at === SUBJECT_ITEMS.length - 1} onClick={() => go(at + 1)}>Next sentence →</button>
          </div>
        </div>
      </div>
    </LabShell>
  );
}

// ---------- Sort the statements ----------

interface StatementCopy { title: string; blurb: string; takeaway: string; }

export function StatementLabView({ lab, copy }: { lab: StatementLab; copy: StatementCopy }) {
  const [at, setAt] = useState(0);
  // The student's latest answer to each statement, by passage.
  const [picks, setPicks] = useState<(string | null)[][]>(() => lab.sets.map((s) => s.statements.map(() => null)));
  const set = lab.sets[at];
  const right = (si: number, i: number) => picks[si][i] === lab.sets[si].statements[i].tag;
  const cleared = (si: number) => lab.sets[si].statements.every((_, i) => right(si, i));
  const choose = (i: number, tag: string) => setPicks((was) => was.map((list, si) => (si === at ? list.map((p, j) => (j === i ? tag : p)) : list)));
  return (
    <LabShell title={copy.title} blurb={copy.blurb} takeaway={copy.takeaway}
      tasks={lab.sets.map((_, i) => ({ text: `Text ${i + 1}: label all ${lab.sets[i].statements.length} statements correctly.`, done: cleared(i) }))}>
      <div className="lab-stage">
        {set.intro && <p className="muted small">{set.intro}</p>}
        <p className="passage small">{set.passage}</p>
        <ol className="statements">
          {set.statements.map((st, i) => {
            const pick = picks[at][i];
            return (
              <li key={i}>
                <p>{st.text}</p>
                <div className="lab-tiles compact" role="group" aria-label="What kind of statement is this?">
                  {lab.tags.map((t) => <button key={t.id} type="button" className={`secondary tile ${pick === t.id ? (t.id === st.tag ? 'ok' : 'no') : ''}`} onClick={() => choose(i, t.id)} aria-pressed={pick === t.id}>{t.label}</button>)}
                </div>
                {pick !== null && <Verdict ok={pick === st.tag}>{pick === st.tag ? st.why : 'Look again. Find the words in the text that this statement would have to rest on.'}</Verdict>}
              </li>
            );
          })}
        </ol>
        <div className="row gap between lab-pager">
          <span className="mono small">Text {at + 1} of {lab.sets.length}</span>
          <div className="row gap">
            <button type="button" className="ghost" disabled={at === 0} onClick={() => setAt(at - 1)}>← Previous text</button>
            <button type="button" className={cleared(at) ? 'primary' : 'secondary'} disabled={at === lab.sets.length - 1} onClick={() => setAt(at + 1)}>Next text →</button>
          </div>
        </div>
      </div>
    </LabShell>
  );
}
