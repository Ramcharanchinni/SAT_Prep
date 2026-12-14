import { useEffect, useRef, useState } from 'react';
import { clearState, defaultState, importState } from '../../core/storage';
import { validateBreakInterval, validateDailyMinutes } from '../../core/guardrails';
import { useApp } from '../store';
import { BUILT_IN_COUNT, QUESTIONS } from '../../content';
import { Card, Modal } from '../components/Bits';
import { Icon } from '../components/Icon';
import { AccountCard } from '../components/Account';
import { SharingCard } from '../components/Sharing';
import { ThemePicker } from '../components/ThemePicker';
import { deleteAccount } from '../account';
import { clearIdentity, copyText, loadIdentity, removeRemote } from '../sync';

/**
 * A number box that is checked when the student has finished typing, not on every key.
 * Checked on every key, a daily goal of 30 could not be changed to 45: the "4" alone was below
 * the minimum and was replaced before the "5" arrived.
 */
function NumberField({ value, min, max, fix, onCommit }: { value: number; min: number; max: number; fix: (n: number) => number; onCommit: (n: number) => void }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const commit = () => {
    const n = Number(text);
    const next = text.trim() === '' || !Number.isFinite(n) ? value : fix(n);
    setText(String(next));
    if (next !== value) onCommit(next);
  };
  return <input type="number" inputMode="numeric" min={min} max={max} value={text}
    onChange={(e) => setText(e.target.value)} onBlur={commit}
    onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />;
}

export function Settings() {
  const { state, update, replace, go, content, checkContent, account, signOut } = useApp();
  const [msg, setMsg] = useState('');
  const [confirmWipe, setConfirmWipe] = useState(false);
  const [pending, setPending] = useState<ReturnType<typeof defaultState> | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const p = state.profile!;

  function exportData() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'sat-ascend-progress.json';
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function pickFile(file: File | undefined) {
    if (!file) return;
    if (file.size > 5_000_000) { setMsg('That file is too large to be a progress export.'); return; }
    const res = importState(await file.text());
    if (fileRef.current) fileRef.current.value = '';
    if (!res.ok) { setMsg(res.error); return; }
    if (!res.state.profile) { setMsg('That export has no profile in it, so there is nothing to restore.'); return; }
    setMsg('');
    setPending(res.state);
  }

  async function installHelp() {
    const copied = await copyText(location.href);
    setMsg(copied
      ? 'App link copied. Open it on your phone and choose "Add to Home Screen" to install it.'
      : `Open ${location.href} on your phone and choose "Add to Home Screen" to install it.`);
  }

  async function wipe() {
    setConfirmWipe(false);
    // With an account, "delete all" deletes the account and everything saved to it, then signs out.
    if (account) {
      if (!(await deleteAccount())) { setMsg('Could not reach the server to delete your account, so nothing was deleted. Try again when you are connected.'); return; }
      await signOut();
      return;
    }
    // Delete the server copy too, so "delete all" means all. If the server cannot be reached, say so and stop.
    if (loadIdentity()) {
      if (!(await removeRemote())) { setMsg('Could not reach the class server to delete your data there, so nothing was deleted. Try again when you are connected.'); return; }
      clearIdentity();
    }
    clearState();
    replace(defaultState());
    go({ name: 'home' });
  }

  return (
    <div className="page">
      <header className="page-head"><div><div className="eyebrow">Your pack</div><h1>Settings</h1></div></header>
      <Card>
        <h2><Icon name="target" /> Study plan</h2>
        <div className="fields">
        <label>Grade
          <select value={p.grade} onChange={(e) => update((s) => ({ ...s, profile: { ...s.profile!, grade: Number(e.target.value) as 9 | 10 | 11 | 12 } }))}>
            {[9, 10, 11, 12].map((g) => <option key={g} value={g}>Grade {g}</option>)}
          </select>
        </label>
        <label>Daily goal (10–120 minutes)
          <NumberField value={p.dailyMinutes} min={10} max={120} fix={validateDailyMinutes} onCommit={(n) => update((s) => ({ ...s, profile: { ...s.profile!, dailyMinutes: n } }))} />
        </label>
        <label>Target score
          <select value={p.targetScore} onChange={(e) => update((s) => ({ ...s, profile: { ...s.profile!, targetScore: Number(e.target.value) } }))}>
            {[1200, 1300, 1400, 1450, 1500, 1550, 1600].map((t) => <option key={t}>{t}</option>)}
          </select>
        </label>
        <label>Test date
          <input type="date" value={p.testDate ?? ''} onChange={(e) => update((s) => ({ ...s, profile: { ...s.profile!, testDate: e.target.value || undefined } }))} />
        </label>
        </div>
      </Card>
      <Card>
        <h2><Icon name="star" /> Colour theme</h2>
        <p className="muted small">Pick the colours you like. The whole app changes at once, and you can switch any time.</p>
        <ThemePicker />
      </Card>
      <Card>
        <h2><Icon name="moon" /> Reading and wellbeing</h2>
        <div className="fields">
          <label>Break reminder every (20–50 minutes)
            <NumberField value={state.settings.breakEveryMinutes} min={20} max={50} fix={validateBreakInterval} onCommit={(n) => update((s) => ({ ...s, settings: { ...s.settings, breakEveryMinutes: n } }))} />
          </label>
        </div>
        <label className="check"><input type="checkbox" checked={!!state.settings.largeText} onChange={(e) => update((s) => ({ ...s, settings: { ...s.settings, largeText: e.target.checked } }))} /> Larger text</label>
        <label className="check"><input type="checkbox" checked={state.settings.lateNightReminder} onChange={(e) => update((s) => ({ ...s, settings: { ...s.settings, lateNightReminder: e.target.checked } }))} /> Late-night sleep reminder (after 10 pm)</label>
      </Card>
      <Card>
        <div className="row between wrap gap"><h2><Icon name="book" /> Question bank</h2><span className="muted small">{QUESTIONS.length} questions</span></div>
        <p className="muted small">New questions arrive in packs. The app looks for them when it opens, every few hours, and whenever you come back online.</p>
        {content.packs.length > 0 && (
          <ul className="pack-list">
            {content.packs.map((p) => <li key={p.id}><b>{p.title}</b><span className="muted small"> · {p.count} questions · added {p.released}</span></li>)}
          </ul>
        )}
        <div className="row gap wrap">
          <button className="secondary" disabled={content.phase === 'checking'} onClick={checkContent}>{content.phase === 'checking' ? 'Checking…' : 'Check for new questions'}</button>
          <span className="muted small" role="status">
            {content.phase === 'offline' ? 'Could not reach the question packs. You still have every question already on this device.'
              : content.phase === 'ready' && typeof navigator !== 'undefined' && navigator.onLine === false ? 'You are offline, so this is the saved copy. New questions will arrive when you reconnect.'
              : content.phase === 'ready' ? `Up to date. ${BUILT_IN_COUNT} built in, ${QUESTIONS.length - BUILT_IN_COUNT} from packs.` : ''}
          </span>
        </div>
      </Card>
      <AccountCard />
      <SharingCard />
      <Card>
        <h2><Icon name="lock" /> Your data</h2>
        <p className="muted small">{account
          ? 'Your progress is saved on this device and to your account. You can also keep a copy of your own: export it here.'
          : 'Your progress is saved on this device. It is sent to a class server only if you turn on sharing above. You can also move it by hand: export here and import the file on another device.'}</p>
        <div className="row gap wrap">
          <button className="secondary" onClick={exportData}>Export my progress</button>
          <button className="secondary" onClick={() => fileRef.current?.click()}>Import progress</button>
          <button className="secondary" onClick={installHelp}>Install on phone</button>
          <button className="danger" onClick={() => setConfirmWipe(true)}>{account ? 'Delete my account' : 'Delete all data'}</button>
        </div>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden aria-label="Progress file to import" onChange={(e) => pickFile(e.target.files?.[0])} />
        {msg && <p role="status">{msg}</p>}
      </Card>
      {confirmWipe && (
        <Modal title={account ? 'Delete your account?' : 'Delete all progress?'} actions={<>
          <button className="secondary" onClick={() => setConfirmWipe(false)}>Keep my progress</button>
          <button className="danger" onClick={wipe}>Delete everything</button>
        </>}>
          <p>{account
            ? `This deletes the account ${account.username} and everything saved to it: your profile, mastery, badges and test history, on the server and on this device. The username becomes free for someone else. It cannot be undone.`
            : 'This removes your profile, mastery, badges and test history from this device, and from the class server if you shared it. It cannot be undone. Export your progress first if you might want it back.'}</p>
        </Modal>
      )}
      {pending && (
        <Modal title="Replace progress on this device?" actions={<>
          <button className="secondary" onClick={() => setPending(null)}>Cancel</button>
          <button className="primary" onClick={() => { replace(pending); setPending(null); setMsg('Progress imported.'); }}>Import</button>
        </>}>
          <p>The file holds progress for <b>{pending.profile?.nickname}</b> with {pending.attempts.length} answered questions. It will replace the {state.attempts.length} answered questions saved here.</p>
        </Modal>
      )}
      <p className="muted small center">SAT® is a trademark registered by the College Board, which is not affiliated with and does not endorse this app.</p>
    </div>
  );
}
