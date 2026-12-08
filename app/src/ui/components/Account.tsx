import { useState } from 'react';
import { checkPassword } from '../../core/account';
import { changePassword } from '../account';
import { useApp } from '../store';
import { Card, Pill } from './Bits';
import { Icon } from './Icon';

/** The signed-in student's account: whether progress has been saved to it, changing the password, and signing out. */
export function AccountCard() {
  const { account, signOut, sync, state } = useApp();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  if (!account) return null;

  // Signing out clears this device, so anything that has not reached the account yet would be lost.
  const unsaved = !!state.profile && sync.phase !== 'saved';

  async function change(e: React.FormEvent) {
    e.preventDefault();
    setNote(''); setError('');
    const ok = checkPassword(next, account!.username);
    if (!ok.ok) { setError(ok.error); return; }
    setBusy(true);
    const res = await changePassword(current, next);
    setBusy(false);
    if (!res.ok) { setError(res.error); return; }
    setCurrent(''); setNext('');
    setNote('Password changed. Other devices have been signed out.');
  }

  const status =
    sync.phase === 'saved' ? <Pill tone="good"><Icon name="check" size={14} /> Saved to your account</Pill>
    : sync.phase === 'error' ? <Pill tone="warn">Not saved yet</Pill>
    : state.profile ? <Pill>Saving…</Pill> : null;

  return (
    <Card>
      <div className="row between wrap gap"><h2><Icon name="people" /> Your account</h2>{status}</div>
      <p>Signed in as <b>{account.username}</b>.</p>
      <p className="muted small">Your progress is saved to your account, so it is there on any device you sign in on, and your teacher can follow it. The account holds a username and a password, and no email or real name.</p>
      {sync.phase === 'error' && <p className="small warn-text" role="status">{sync.error}</p>}

      <details className="restore-details">
        <summary>Change my password</summary>
        <form className="stack form" onSubmit={change} noValidate>
          <input type="text" value={account.username} autoComplete="username" readOnly hidden />
          <div className="fields">
            <label>Current password<input type="password" value={current} onChange={(e) => { setCurrent(e.target.value); setError(''); }} autoComplete="current-password" maxLength={128} required /></label>
            <label>New password<input type="password" value={next} onChange={(e) => { setNext(e.target.value); setError(''); }} autoComplete="new-password" maxLength={128} required /></label>
          </div>
          {error && <div className="err" role="alert">{error}</div>}
          <div><button type="submit" className="secondary" disabled={busy || !current || !next}>{busy ? 'Changing…' : 'Change password'}</button></div>
        </form>
      </details>
      {note && <p role="status">{note}</p>}
      <p className="muted small">Forgotten your password? Use the recovery code you saved when you created the account, or ask your teacher for a temporary password.</p>

      {leaving ? (
        <div className="banner warn">
          <Icon name="warn" />
          <div className="stack">
            <span>Your latest progress has not reached your account yet. Wait a moment for it to save, or sign out now and lose what is not saved.</span>
            <div className="row gap wrap">
              <button type="button" className="secondary" onClick={() => setLeaving(false)}>Stay signed in</button>
              <button type="button" className="danger" onClick={() => signOut()}>Sign out anyway</button>
            </div>
          </div>
        </div>
      ) : (
        <button type="button" className="secondary" onClick={() => (unsaved ? setLeaving(true) : signOut())}>Sign out</button>
      )}
    </Card>
  );
}
