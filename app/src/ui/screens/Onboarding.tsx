import { useState } from 'react';
import { sanitizeNickname, validateDailyMinutes, validateTargetScore } from '../../core/guardrails';
import { useApp } from '../store';
import { Card } from '../components/Bits';
import { Icon } from '../components/Icon';
import { RestoreFromCode, useServerAvailable } from '../components/Sharing';
import { Scene } from '../components/Scene';
import { ThemePicker } from '../components/ThemePicker';
import { STAGES } from '../../content';
import { ensureIdentity } from '../sync';

export function Onboarding() {
  const { update, go, account, signOut } = useApp();
  const [nickname, setNickname] = useState('');
  const [grade, setGrade] = useState<9 | 10 | 11 | 12>(9);
  const [target, setTarget] = useState(1500);
  const [minutes, setMinutes] = useState(30);
  const [testDate, setTestDate] = useState('');
  const [consent, setConsent] = useState(false);
  const [share, setShare] = useState(false);
  const server = useServerAvailable();
  const [error, setError] = useState('');

  function start(withDiagnostic: boolean) {
    const n = sanitizeNickname(nickname);
    if (!n.ok) { setError(n.error); return; }
    if (!consent) { setError('Please confirm the privacy notice to continue.'); return; }
    // Sharing is optional, so a problem setting it up must never stop a student from starting.
    let sharing = share;
    if (share) { try { ensureIdentity(); } catch { sharing = false; } }
    update((s) => ({
      ...s,
      settings: { ...s.settings, syncEnabled: sharing },
      profile: { nickname: n.value, grade, targetScore: validateTargetScore(target), dailyMinutes: validateDailyMinutes(minutes), testDate: testDate || undefined, createdAt: new Date().toISOString() },
    }));
    go(withDiagnostic ? { name: 'session', kind: 'diagnostic' } : { name: 'home' });
  }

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
        <h2>Set up your climb</h2>
        <label>Nickname (no real names or emails)
          <input value={nickname} onChange={(e) => { setNickname(e.target.value); setError(''); }} placeholder="e.g. MathFox" maxLength={20} />
        </label>
        <div className="grid2">
          <label>Grade
            <select value={grade} onChange={(e) => setGrade(Number(e.target.value) as 9 | 10 | 11 | 12)}>
              {[9, 10, 11, 12].map((g) => <option key={g} value={g}>Grade {g}</option>)}
            </select>
          </label>
          <label>Target score
            <select value={target} onChange={(e) => setTarget(Number(e.target.value))}>
              {[1200, 1300, 1400, 1450, 1500, 1550, 1600].map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </label>
          <label>Daily study goal
            <select value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
              {[15, 20, 30, 45, 60, 90].map((m) => <option key={m} value={m}>{m} minutes</option>)}
            </select>
          </label>
          <label>Test date (optional)
            <input type="date" value={testDate} onChange={(e) => setTestDate(e.target.value)} />
          </label>
        </div>
        <div className="pick-theme">
          <b>Pick your colours</b>
          <ThemePicker />
        </div>
        <div className="notice">
          <p><b><Icon name="lock" size={16} /> Privacy:</b> {account
            ? 'SAT Ascend saves your progress on this device and to your account, so it follows you to any device you sign in on and your teacher can follow it.'
            : 'SAT Ascend saves your progress on this device.'} We never ask for your real name, email, school or location.
          If you are under 13, use this app with a parent or guardian.</p>
          {server && !account && (
            <label className="check"><input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} /> Share my progress with my teacher or parent. This sends my nickname, grade, goal and results to the class server. (Optional, and you can change it in Settings.)</label>
          )}
          <label className="check"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> I understand and agree.</label>
        </div>
        {error && <div className="err">{error}</div>}
        <div className="row gap wrap end">
          <button className="secondary" onClick={() => start(false)}>Start at Stage 1</button>
          <button className="primary" onClick={() => start(true)}>Take 12-question placement check →</button>
        </div>
      </Card>
      {account && <p className="muted small center">Signed in as <b>{account.username}</b>. <button type="button" className="ghost small-btn" onClick={() => signOut()}>Not you? Sign out</button></p>}
      {server && !account && (
        <Card>
          <details className="restore-details">
            <summary>Already use SAT Ascend on another device?</summary>
            <p className="muted small">Open Settings there, show your sync code, and paste it here.</p>
            <RestoreFromCode />
          </details>
        </Card>
      )}
      <p className="muted small center">SAT® is a trademark registered by the College Board, which is not affiliated with and does not endorse this app. All practice questions are original.</p>
    </div>
  );
}
