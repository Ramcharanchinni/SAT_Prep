import { useRef, useState } from 'react';
import { clearState, defaultState, importState } from '../../core/storage';
import { validateBreakInterval, validateDailyMinutes } from '../../core/guardrails';
import { useApp } from '../store';
import { Card, Modal } from '../components/Bits';
import { SharingCard } from '../components/Sharing';
import { ThemePicker } from '../components/ThemePicker';
import { clearIdentity, loadIdentity, removeRemote } from '../sync';

export function Settings() {
  const { state, update, replace, go } = useApp();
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

  async function wipe() {
    setConfirmWipe(false);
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
      <header className="page-head"><div><h1>Settings</h1></div></header>
      <Card>
        <h2>Study plan</h2>
        <label>Daily goal (minutes)
          <input type="number" min={10} max={120} value={p.dailyMinutes} onChange={(e) => update((s) => ({ ...s, profile: { ...s.profile!, dailyMinutes: validateDailyMinutes(Number(e.target.value)) } }))} />
        </label>
        <label>Target score
          <select value={p.targetScore} onChange={(e) => update((s) => ({ ...s, profile: { ...s.profile!, targetScore: Number(e.target.value) } }))}>
            {[1200, 1300, 1400, 1450, 1500, 1550, 1600].map((t) => <option key={t}>{t}</option>)}
          </select>
        </label>
        <label>Test date
          <input type="date" value={p.testDate ?? ''} onChange={(e) => update((s) => ({ ...s, profile: { ...s.profile!, testDate: e.target.value || undefined } }))} />
        </label>
      </Card>
      <Card>
        <h2>Colour theme</h2>
        <p className="muted small">Pick the colours you like. You can change them any time.</p>
        <ThemePicker />
      </Card>
      <Card>
        <h2>Reading and wellbeing</h2>
        <label>Break reminder every (20–50 minutes)
          <input type="number" min={20} max={50} value={state.settings.breakEveryMinutes} onChange={(e) => update((s) => ({ ...s, settings: { ...s.settings, breakEveryMinutes: validateBreakInterval(Number(e.target.value)) } }))} />
        </label>
        <label className="check"><input type="checkbox" checked={!!state.settings.largeText} onChange={(e) => update((s) => ({ ...s, settings: { ...s.settings, largeText: e.target.checked } }))} /> Larger text</label>
        <label className="check"><input type="checkbox" checked={state.settings.lateNightReminder} onChange={(e) => update((s) => ({ ...s, settings: { ...s.settings, lateNightReminder: e.target.checked } }))} /> Late-night sleep reminder (after 10 pm)</label>
      </Card>
      <SharingCard />
      <Card>
        <h2>Your data</h2>
        <p className="muted small">Your progress is saved on this device. It is sent to a class server only if you turn on sharing above. You can also move it by hand: export here and import the file on another device.</p>
        <div className="row gap wrap">
          <button className="secondary" onClick={exportData}>Export my progress</button>
          <button className="secondary" onClick={() => fileRef.current?.click()}>Import progress</button>
          <button className="danger" onClick={() => setConfirmWipe(true)}>Delete all data</button>
        </div>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden aria-label="Progress file to import" onChange={(e) => pickFile(e.target.files?.[0])} />
        {msg && <p role="status">{msg}</p>}
        <button className="ghost" onClick={() => { navigator.clipboard?.writeText(location.href); setMsg('App link copied. Open it on your phone and choose "Add to Home Screen" to install it.'); }}>Install on phone</button>
      </Card>
      {confirmWipe && (
        <Modal title="Delete all progress?" actions={<>
          <button className="secondary" onClick={() => setConfirmWipe(false)}>Keep my progress</button>
          <button className="danger" onClick={wipe}>Delete everything</button>
        </>}>
          <p>This removes your profile, mastery, badges and test history from this device, and from the class server if you shared it. It cannot be undone. Export your progress first if you might want it back.</p>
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
