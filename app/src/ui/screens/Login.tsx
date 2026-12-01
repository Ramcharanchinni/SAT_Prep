import { useState } from 'react';
import { STAGES } from '../../content';
import { checkPassword, checkUsername } from '../../core/account';
import { recover, register, signIn, type SignedIn } from '../account';
import { Card } from '../components/Bits';
import { Icon } from '../components/Icon';
import { Scene } from '../components/Scene';
import { copyText } from '../sync';
import { useApp } from '../store';

type Mode = 'in' | 'new' | 'recover';

/**
 * Sign in, create an account, or get back in with a recovery code.
 * An account is a username and a password and nothing else: no email, no real name.
 */
export function Login() {
  const { completeSignIn, sessionEnded, server, account } = useApp();
  const [mode, setMode] = useState<Mode>('in');
  const [username, setUsername] = useState(sessionEnded && account ? account.username : '');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  // A new recovery code must be seen and saved before the student goes on; it is never shown again.
  const [pending, setPending] = useState<SignedIn | null>(null);
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState('');

  const pick = (m: Mode) => { setMode(m); setError(''); setPassword(''); };

  async function finish(session: SignedIn) {
    const done = await completeSignIn(session);
    if (!done.ok) setError(done.error);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (mode !== 'in') {
      const u = checkUsername(username);
      if (!u.ok) { setError(u.error); return; }
      const p = checkPassword(password, u.value);
      if (!p.ok) { setError(p.error); return; }
    }
    setBusy(true);
    const res = mode === 'new' ? await register(username, password) : mode === 'recover' ? await recover(username, code, password) : await signIn(username, password);
    if (!res.ok) { setBusy(false); setError(res.error); return; }
    if (res.session.recoveryCode) { setBusy(false); setPending(res.session); return; }
    await finish(res.session);
    setBusy(false);
  }

  if (pending) {
    return (
      <div className="onboard">
        <Card>
          <h2><Icon name="key" /> Save your recovery code</h2>
          <p>This code is the only way to get back in if you forget your password. There is no email reset, because we never ask for your email.</p>
          <code className="code-box recovery-code">{pending.recoveryCode}</code>
          <p className="small muted">Write it down or keep it in a password manager. It works once: if you use it, you get a new one. It will not be shown again.</p>
          <div className="row gap wrap">
            <button type="button" className="secondary" onClick={() => copyText(pending.recoveryCode ?? '').then((ok) => setCopied(ok ? 'Copied.' : 'Could not copy. Select the code and copy it by hand.'))}>Copy the code</button>
            {copied && <span className="small" role="status">{copied}</span>}
          </div>
          <label className="check"><input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} /> I have saved my recovery code somewhere safe.</label>
          {error && <div className="err" role="alert">{error}</div>}
          <div className="row end"><button type="button" className="primary" disabled={!saved || busy} onClick={async () => { setBusy(true); await finish(pending); setBusy(false); }}>{busy ? 'Opening…' : 'Continue'}</button></div>
        </Card>
      </div>
    );
  }

  const title = mode === 'in' ? 'Sign in' : mode === 'new' ? 'Create your account' : 'Use your recovery code';
  return (
    <div className="onboard">
      <section className="hero welcome">
        <div className="hero-art"><Scene stages={STAGES} unlocked={1} /></div>
        <div className="hero-side">
          <div className="eyebrow">Five camps to the summit</div>
          <h1>SAT Ascend</h1>
          <p>A step-by-step climb from 9th-grade foundations to a <b>1500+</b> SAT score.</p>
        </div>
      </section>

      <Card>
        {mode !== 'recover' && (
          <div className="tabs" role="tablist" aria-label="Sign in or create an account">
            <button type="button" role="tab" aria-selected={mode === 'in'} className={mode === 'in' ? 'on' : ''} onClick={() => pick('in')}>Sign in</button>
            <button type="button" role="tab" aria-selected={mode === 'new'} className={mode === 'new' ? 'on' : ''} onClick={() => pick('new')}>Create account</button>
          </div>
        )}
        <h2><Icon name={mode === 'recover' ? 'key' : 'lock'} /> {title}</h2>
        {sessionEnded && mode === 'in' && <div className="banner info"><Icon name="lock" /> You were signed out. Sign in again to carry on. The work on this device is safe.</div>}
        {server && !server.available && <div className="banner warn"><Icon name="warn" /> You are offline. You need a connection to sign in.</div>}

        <form className="stack form" onSubmit={submit} noValidate>
          <label>Username
            <input value={username} onChange={(e) => { setUsername(e.target.value); setError(''); }} autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={20} required />
          </label>
          {mode === 'new' && <p className="small muted">Make one up, like <b>mathfox</b>. Do not use your real name, email or phone number.</p>}
          {mode === 'recover' && (
            <label>Recovery code
              <input value={code} onChange={(e) => { setCode(e.target.value); setError(''); }} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="XXXXX-XXXXX-XXXXX-XXXXX" required />
            </label>
          )}
          <label>{mode === 'recover' ? 'New password' : 'Password'}
            <input type="password" value={password} onChange={(e) => { setPassword(e.target.value); setError(''); }} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} maxLength={128} required />
          </label>
          {mode !== 'in' && <p className="small muted">At least 8 characters. A short sentence is easy to remember and hard to guess.</p>}
          {error && <div className="err" role="alert">{error}</div>}
          <div className="row gap wrap between">
            {mode === 'recover'
              ? <button type="button" className="ghost" onClick={() => pick('in')}>← Back to sign in</button>
              : <button type="button" className="ghost" onClick={() => pick('recover')}>Forgot your password?</button>}
            <button type="submit" className="primary" disabled={busy || !username.trim() || !password}>{busy ? 'One moment…' : mode === 'in' ? 'Sign in' : mode === 'new' ? 'Create account' : 'Set new password'}</button>
          </div>
        </form>
      </Card>

      <p className="muted small center">
        <Icon name="lock" size={14} /> An account is a username and a password. We never ask for your real name, email, school or location. If you are under 13, use this app with a parent or guardian.
      </p>
      <p className="muted small center">SAT® is a trademark registered by the College Board, which is not affiliated with and does not endorse this app. All practice questions are original.</p>
    </div>
  );
}
