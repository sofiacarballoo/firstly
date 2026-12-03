import { useState } from 'react';
import { update } from './store.js';
import { Btn, Modal } from './ui.jsx';

const SLIDES = [
  { ic: '🎮', t: 'Your job search is a game', d: 'Every action earns Sparks ⚡: applying, reaching out, practicing, posting. Level up from Beginner to Hired!, keep your streak alive and collect badges.' },
  { ic: '🧰', t: 'Everything for your first job', d: 'Track applications, get your resume scored, turn rough experiences into STAR stories, run mock interviews, keep your network alive and write LinkedIn posts. All of it already knows your profile.' },
  { ic: '🗓️', t: 'Let the AI plan your week', d: 'On Home, build a game plan from your goals and progress. Click a day to edit its tasks, add them to your calendar and set reminders.' },
  { ic: '🚀', t: 'Best first 3 moves', d: '1. Paste your resume in Resume Lab.\n2. Build one STAR story.\n3. Hit "Build my plan" on Home.' },
];

export default function Tour() {
  const [i, setI] = useState(0);
  const done = () => update({ toured: true });
  const s = SLIDES[i], last = i === SLIDES.length - 1;
  return (
    <Modal onClose={done}>
      <div style={{ textAlign: 'center', padding: '6px 4px 4px' }}>
        <div style={{ fontSize: 54 }}>{s.ic}</div>
        <h2 style={{ margin: '6px 0 8px' }}>{s.t}</h2>
        <p className="muted" style={{ whiteSpace: 'pre-line', lineHeight: 1.6, minHeight: 90 }}>{s.d}</p>
        <div className="tourdots">{SLIDES.map((_, j) => <i key={j} className={j === i ? 'on' : ''} />)}</div>
        <div className="row" style={{ justifyContent: 'center', marginTop: 14 }}>
          {i > 0 && <Btn kind="ghost" onClick={() => setI(i - 1)}>← Back</Btn>}
          <Btn onClick={() => (last ? done() : setI(i + 1))}>{last ? "Let's go!" : 'Next →'}</Btn>
          {!last && <Btn kind="ghost" small onClick={done}>Skip</Btn>}
        </div>
      </div>
    </Modal>
  );
}
