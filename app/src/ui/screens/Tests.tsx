import { useApp } from '../store';
import { Card } from '../components/Bits';
import { Icon } from '../components/Icon';

export function Tests() {
  const { state, go } = useApp();
  const history = [...state.tests].reverse().slice(0, 15);
  const label: Record<string, string> = { diagnostic: 'Placement check', checkpoint: 'Checkpoint', 'mock-rw': 'R&W mini-test', 'mock-math': 'Math mini-test' };
  return (
    <div className="page">
      <header className="page-head"><div><div className="eyebrow">Summit attempts</div><h1>Tests</h1><p className="muted">Timed, adaptive practice that works like test day.</p></div></header>
      <div className="grid2">
        <Card><h2><Icon name="book" /> Reading & Writing</h2><p className="muted small">2 adaptive modules · about 10 min each</p><button className="primary full" onClick={() => go({ name: 'mock', section: 'rw' })}>Start mini-test</button></Card>
        <Card><h2><Icon name="ruler" /> Math</h2><p className="muted small">2 adaptive modules · about 13 min each</p><button className="primary full" onClick={() => go({ name: 'mock', section: 'math' })}>Start mini-test</button></Card>
        <Card><h2><Icon name="compass" /> Placement check</h2><p className="muted small">About a dozen questions, easy to hard. Places you in the right stage.</p><button className="secondary full" onClick={() => go({ name: 'session', kind: 'diagnostic' })}>Retake placement</button></Card>
        <Card><h2><Icon name="flag" /> Stage checkpoint</h2><p className="muted small">Pass with 80%+ to unlock Stage {Math.min(5, state.unlockedStage + 1)}.</p><button className="secondary full" onClick={() => go({ name: 'session', kind: 'checkpoint', stage: state.unlockedStage })}>Stage {state.unlockedStage} checkpoint</button></Card>
      </div>
      <Card>
        <h2><Icon name="signpost" /> Official practice tests</h2>
        <p className="muted small">Every question in this course is original, written for practice. The real measure of your score is a full-length official test: the College Board offers them free in its Bluebook app, with free lessons on Khan Academy. Take one every few weeks.</p>
        <a className="secondary link-btn" href="https://satsuite.collegeboard.org/practice" target="_blank" rel="noopener noreferrer">Open the official practice page</a>
      </Card>
      <Card>
        <h2>History</h2>
        {!history.length && <p className="muted">No tests yet.</p>}
        <table className="table">
          <tbody>
            {history.map((t) => (
              <tr key={t.id}>
                <td>{new Date(t.at).toLocaleDateString()}</td>
                <td>{label[t.kind]}{t.stage ? ` ${t.stage}` : ''}</td>
                <td>{t.correct}/{t.total}</td>
                <td>{t.scaled ? `≈ ${t.scaled}` : t.passed === undefined ? '' : t.passed ? 'Passed' : 'Try again'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
