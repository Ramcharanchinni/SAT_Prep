import { useState } from 'react';
import { Dots, Modal } from './Bits';
import { Icon } from './Icon';

const STEPS = [
  { icon: 'book', title: 'Learn', text: 'Every skill has a short lesson. Go through it one step at a time, with a worked example you reveal as you go.' },
  { icon: 'pencil', title: 'Practice', text: 'Answer a few questions at a time. Ask for a hint when you are stuck, and read the explanation after each answer.' },
  { icon: 'mountain', title: 'Climb', text: 'Score 80% on a stage checkpoint to unlock the next stage. There are five stages on the way to 1500+.' },
];

/** First-run walkthrough. Shown once, then remembered in settings. */
export function Tour({ onDone }: { onDone: () => void }) {
  const [i, setI] = useState(0);
  const s = STEPS[i];
  const last = i === STEPS.length - 1;
  return (
    <Modal title="How SAT Ascend works" actions={<>
      {!last && <button className="ghost" onClick={onDone}>Skip</button>}
      {i > 0 && <button className="secondary" onClick={() => setI(i - 1)}>← Back</button>}
      <button className="primary" onClick={() => (last ? onDone() : setI(i + 1))}>{last ? "Let's go!" : 'Next →'}</button>
    </>}>
      <div className="tour-step" key={i}>
        <div className="tour-icon"><Icon name={s.icon} size={44} /></div>
        <h3>{i + 1}. {s.title}</h3>
        <p>{s.text}</p>
      </div>
      <Dots total={STEPS.length} current={i} />
    </Modal>
  );
}
