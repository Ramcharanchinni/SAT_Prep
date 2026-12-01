import type { ReactNode } from 'react';
import type { PlayerResult } from '../components/QuestionPlayer';
import { POINTS } from '../../core/rank';
import { Card, Multiline, Pill } from '../components/Bits';
import { Icon } from '../components/Icon';

const L = ['A', 'B', 'C', 'D'];

function show(r: PlayerResult): string {
  if (!r.response) return '— (not answered)';
  return r.question.type === 'mcq' ? `${L[Number(r.response)]}. ${r.question.choices[Number(r.response)]}` : r.response;
}
function correctText(r: PlayerResult): string {
  const q = r.question;
  return q.type === 'mcq' ? `${L[q.answer]}. ${q.choices[q.answer]}` : q.answer[0];
}

export function Results({ title, results, headline, children, onDone }: { title: string; results: PlayerResult[]; headline?: ReactNode; children?: ReactNode; onDone: () => void }) {
  const correct = results.filter((r) => r.correct).length;
  // Every question the student actually answered earns trail points, right or wrong.
  const answered = results.filter((r) => r.response !== '').length;
  const earned = correct * POINTS.correct + (answered - correct) * POINTS.attempt;
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <div className="eyebrow">Trail report</div>
          <h1>{title}</h1>
          <p className="muted">{correct} of {results.length} correct ({results.length ? Math.round((correct / results.length) * 100) : 0}%)</p>
        </div>
        {earned > 0 && <Pill tone="brand"><Icon name="compass" size={14} /> +{earned} trail points</Pill>}
      </header>
      {headline && <Card className="headline">{headline}</Card>}
      {children}
      <Card>
        <h2>Review every question</h2>
        <p className="muted small">Top scorers review their mistakes AND their lucky guesses. Open each one to read the full explanation.</p>
        {results.map((r, i) => (
          <details key={i} className={`review-item ${r.correct ? 'ok' : 'no'}`}>
            <summary><Icon name={r.correct ? 'check' : 'cross'} size={16} label={r.correct ? 'Correct' : 'Incorrect'} /> Q{i + 1}. {r.question.prompt.slice(0, 90)}{r.question.prompt.length > 90 ? '…' : ''}</summary>
            {r.question.passage && <div className="passage small"><Multiline text={r.question.passage} /></div>}
            <p><b>Your answer:</b> {show(r)}</p>
            <p><b>Correct answer:</b> {correctText(r)}</p>
            {!r.correct && r.question.type === 'mcq' && r.response && r.question.whyWrong?.[Number(r.response)] && <p className="why">Why yours is wrong: {r.question.whyWrong[Number(r.response)]}</p>}
            <p className="explain-inline">{r.question.explanation}</p>
          </details>
        ))}
      </Card>
      <div className="row end"><button className="primary" onClick={onDone}>Done</button></div>
    </div>
  );
}
