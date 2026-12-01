import { useEffect, useState } from 'react';
import { makeSyncCode } from '../../core/sync';
import { useApp } from '../store';
import { clearIdentity, copyText, ensureIdentity, loadIdentity, pullState, removeRemote, saveIdentity, serverAvailable } from '../sync';
import { Card, Modal, Pill } from './Bits';
import { Icon } from './Icon';

/** True, false, or null while the check is still running. */
export function useServerAvailable(): boolean | null {
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => {
    let live = true;
    serverAvailable().then((v) => { if (live) setOk(v); });
    return () => { live = false; };
  }, []);
  return ok;
}

/** Brings progress across from another device using its sync code. */
export function RestoreFromCode({ onRestored }: { onRestored?: () => void }) {
  const { replace } = useApp();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function restore() {
    setBusy(true); setError('');
    const res = await pullState(code);
    setBusy(false);
    if (!res.ok) { setError(res.error); return; }
    if (!res.state.profile) { setError('That code has no profile saved with it.'); return; }
    saveIdentity(res.identity);
    replace({ ...res.state, settings: { ...res.state.settings, syncEnabled: true } });
    setCode('');
    onRestored?.();
  }

  return (
    <div className="restore">
      <label>Sync code from your other device
        <input value={code} onChange={(e) => { setCode(e.target.value); setError(''); }} autoComplete="off" spellCheck={false} placeholder="Paste the code here" />
      </label>
      {error && <div className="err" role="alert">{error}</div>}
      <button className="secondary" disabled={busy || !code.trim()} onClick={restore}>{busy ? 'Looking…' : 'Bring my progress here'}</button>
    </div>
  );
}

export function SharingCard() {
  const { state, update, sync, account, server } = useApp();
  const available = useServerAvailable();
  const on = !!state.settings.syncEnabled;
  const [showCode, setShowCode] = useState(false);
  const [note, setNote] = useState('');
  const [confirmRemove, setConfirmRemove] = useState(false);
  const identity = loadIdentity();

  function toggle(next: boolean) {
    setNote('');
    if (next) { try { ensureIdentity(); } catch { setNote('Sharing could not be set up in this browser. Your progress is still saved on this device.'); return; } }
    update((s) => ({ ...s, settings: { ...s.settings, syncEnabled: next } }));
  }

  async function removeFromServer() {
    setConfirmRemove(false);
    const ok = await removeRemote();
    if (!ok) { setNote('Could not reach the class server, so nothing was deleted there. Try again when you are connected.'); return; }
    clearIdentity();
    setShowCode(false);
    update((s) => ({ ...s, settings: { ...s.settings, syncEnabled: false } }));
    setNote('Your data was deleted from the class server. Your progress on this device is untouched.');
  }

  // With accounts, saving to the server is part of signing in, and moving devices is done by signing in there.
  if (account || server?.login) return null;

  const status =
    !on ? null
    : sync.phase === 'saved' ? <Pill tone="good"><Icon name="check" size={14} /> Saved to the class server</Pill>
    : sync.phase === 'error' ? <Pill tone="warn">Not saved yet</Pill>
    : <Pill>Saving…</Pill>;

  return (
    <Card>
      <div className="row between wrap gap"><h2><Icon name="people" /> Share progress</h2>{status}</div>
      {available === false && !on && <p className="muted small">No class server was found, so progress stays on this device only. Ask your teacher for the class link if you expected one.</p>}
      {(available || on) && (
        <>
          <p className="muted small">Turn this on to let your teacher or parent follow your progress. It sends your nickname, grade, goal and results to your class server. It never sends a real name, email or location.</p>
          <label className="check"><input type="checkbox" checked={on} onChange={(e) => toggle(e.target.checked)} /> Share my progress with my teacher or parent</label>
        </>
      )}
      {on && sync.phase === 'error' && <p className="small warn-text" role="status">{sync.error}</p>}
      {on && identity && (
        <div className="sync-code">
          <p className="muted small">Using a second device? Copy this sync code and paste it there. Treat it like a password: anyone with the code can see and change your progress.</p>
          {showCode && <code className="code-box">{makeSyncCode(identity)}</code>}
          <div className="row gap wrap">
            <button className="secondary" onClick={() => setShowCode(!showCode)}>{showCode ? 'Hide code' : 'Show my sync code'}</button>
            {showCode && <button className="ghost" onClick={() => { copyText(makeSyncCode(identity)).then((ok) => setNote(ok ? 'Sync code copied.' : 'Could not copy. Select the code and copy it by hand.')); }}>Copy</button>}
          </div>
        </div>
      )}
      {available && (
        <details className="restore-details">
          <summary>Bring progress from another device</summary>
          <p className="muted small">This replaces the progress on this device with the progress saved under the code.</p>
          <RestoreFromCode onRestored={() => setNote('Progress restored from the class server.')} />
        </details>
      )}
      {identity && <button className="ghost" onClick={() => setConfirmRemove(true)}>Delete my data from the class server</button>}
      {note && <p role="status">{note}</p>}
      {confirmRemove && (
        <Modal title="Delete your data from the class server?" actions={<>
          <button className="secondary" onClick={() => setConfirmRemove(false)}>Cancel</button>
          <button className="danger" onClick={removeFromServer}>Delete from server</button>
        </>}>
          <p>Your teacher or parent will no longer see your progress, and sharing will be turned off. Everything on this device stays as it is.</p>
        </Modal>
      )}
    </Card>
  );
}
