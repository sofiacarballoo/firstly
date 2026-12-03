import { useState, useRef, useEffect } from 'react';
import { useStore, logEvent } from '../store.js';
import { interviewTurn } from '../ai.js';
import { Btn, Card, Chip, Area, PageHead, Score, Loading, ErrorBox, Out } from '../ui.jsx';

const MODES = [
  { id: 'Behavioral (STAR-style questions)', label: '⭐ Behavioral' },
  { id: 'Tell me about yourself / why this role / why this company', label: '👋 Intro & motivation' },
  { id: 'Role-specific technical & situational questions for the target role', label: '🛠️ Role-specific' },
  { id: 'Mixed: a realistic first-round interview with a blend of everything', label: '🎲 Mixed' },
];

export default function Practice({ params }) {
  const s = useStore();
  const [mode, setMode] = useState(MODES[0].id);
  const [jobId, setJobId] = useState(params?.jobId || '');
  const [hist, setHist] = useState([]);      // api messages
  const [turns, setTurns] = useState([]);    // {q, a, fb}
  const [curQ, setCurQ] = useState('');
  const [answer, setAnswer] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const end = useRef(null);
  const job = s.jobs.find((j) => j.id === jobId);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [turns, curQ, busy]);

  const call = async (messages) => {
    setBusy(true); setErr('');
    try { return await interviewTurn(s.profile, mode, job, messages); }
    catch (e) { setErr(e.message); return null; } finally { setBusy(false); }
  };
  const start = async () => {
    const m = [{ role: 'user', content: 'START' }];
    const r = await call(m); if (!r) return;
    setHist([...m, { role: 'assistant', content: JSON.stringify(r) }]); setTurns([]); setCurQ(r.question);
  };
  const submit = async () => {
    const m = [...hist, { role: 'user', content: answer }];
    const r = await call(m); if (!r) return;
    setHist([...m, { role: 'assistant', content: JSON.stringify(r) }]);
    setTurns((t) => [...t, { q: curQ, a: answer, fb: r.feedback }]); setCurQ(r.question); setAnswer(''); logEvent('practice');
  };
  const started = hist.length > 0;
  const scores = turns.filter((t) => t.fb?.score).map((t) => t.fb.score);
  const avg = scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) : null;

  return (
    <>
      <PageHead emoji="🎤" title="Interview Practice" sub="A mock interviewer that asks real questions and gives honest, specific feedback on every answer." right={avg !== null && <Score value={avg} label="Session avg" />} />
      {!started ? (
        <Card>
          <h3>What do you want to practice?</h3>
          <div className="chips">{MODES.map((m) => <Chip key={m.id} active={mode === m.id} onClick={() => setMode(m.id)}>{m.label}</Chip>)}</div>
          <label className="field"><span>Practice for a specific job <em>(optional)</em></span>
            <select value={jobId} onChange={(e) => setJobId(e.target.value)}><option value="">General entry-level interview</option>{s.jobs.map((j) => <option key={j.id} value={j.id}>{j.company} — {j.title}</option>)}</select></label>
          <Btn onClick={start} disabled={busy}>▶ Start interview</Btn>
          {busy && <Loading text="Your interviewer is joining…" />}
          <ErrorBox error={err} />
        </Card>
      ) : (
        <div>
          {turns.map((t, i) => (
            <div key={i}>
              <div className="bubble q">{t.q}</div>
              <div className="bubble a">{t.a}</div>
              {t.fb && (
                <Card style={{ margin: '10px 0 18px' }}>
                  <div className="row between"><h3 style={{ margin: 0 }}>Feedback</h3>
                    <div className="starflags">{['situation', 'task', 'action', 'result'].map((k) => <span key={k} className={t.fb.star?.[k] ? 'y' : 'n'}>{k[0].toUpperCase()}</span>)}<span className="tag" style={{ margin: 0 }}>{t.fb.score}/10</span></div></div>
                  <div className="grid two" style={{ marginTop: 10 }}>
                    <div><b className="small">👍 Did well</b><ul className="checks">{t.fb.strengths?.map((x, j) => <li key={j}>{x}</li>)}</ul></div>
                    <div><b className="small">🔧 Improve</b><ul className="checks warn">{t.fb.improve?.map((x, j) => <li key={j}>{x}</li>)}</ul></div>
                  </div>
                  <p className="small" style={{ margin: '10px 0 4px', fontWeight: 800, color: 'var(--good)' }}>Stronger version</p>
                  <Out title="Stronger answer">{t.fb.rewrite}</Out>
                </Card>
              )}
            </div>
          ))}
          <div className="who">Interviewer</div>
          <div className="bubble q" style={{ fontWeight: 600 }}>{curQ}</div>
          {busy && <Loading text="Evaluating your answer…" />}
          <ErrorBox error={err} />
          {!busy && (
            <Card>
              <Area label="Your answer" hint="(type it like you'd say it — aim for 45-90 seconds)" rows={5} value={answer} onChange={(e) => setAnswer(e.target.value)} />
              <div className="row"><Btn onClick={submit} disabled={answer.trim().length < 15}>Submit answer</Btn><Btn kind="ghost" onClick={() => { setHist([]); setTurns([]); setCurQ(''); }}>End session</Btn></div>
            </Card>
          )}
          <div ref={end} />
        </div>
      )}
    </>
  );
}
