import Discover from './Discover.jsx';
import { useState, useEffect } from 'react';
import { useStore, update, uid, logEvent, daysSince, reward, resolveLinked } from '../store.js';
import { analyzeJob, writeJobDoc } from '../ai.js';
import Rate from '../Rate.jsx';
import { Btn, Card, Chip, Field, Area, PageHead, Modal, Tag, Score, Empty, useAI, Loading, ErrorBox, CopyBtn, Out } from '../ui.jsx';

const STATUSES = ['Saved', 'Applied', 'Interview', 'Offer', 'Rejected'];
const TONE = { Saved: '', Applied: 'accent', Interview: 'mid', Offer: 'good', Rejected: 'low' };

function JobModal({ job, onClose, go }) {
  const s = useStore();
  const [an, runAn] = useAI();
  const [doc, runDoc] = useAI();
  const [kind, setKind] = useState('');
  const setJob = (patch) => update((st) => ({ jobs: st.jobs.map((j) => (j.id === job.id ? { ...j, ...patch } : j)) }));
  const cur = s.jobs.find((j) => j.id === job.id);
  useEffect(() => { if (cur?.analysis) runAn(async () => cur.analysis); }, []); // eslint-disable-line
  if (!cur) return null;

  const move = (status) => {
    const patch = { status };
    if (status === 'Applied' && !cur.appliedAt) { patch.appliedAt = new Date().toISOString(); logEvent('apply'); }
    // Big milestones pay Sparks once per job (moving back and forth can't farm it)
    if (status === 'Interview' && !cur.xpInterview) { patch.xpInterview = true; logEvent('interview'); }
    if (status === 'Offer' && !cur.xpOffer) { patch.xpOffer = true; logEvent('offer'); }
    setJob(patch);
  };
  const DOCS = ['Cover letter', 'Follow-up email after applying', 'Thank-you email after interview', 'LinkedIn message to the recruiter'];
  const gen = (k) => { setKind(k); runDoc(() => writeJobDoc(s.profile, s.resume, cur, k, !!doc.data && kind === k)); if (k.startsWith('Follow-up')) { if (!cur.followedUp) reward('followup', { overdue: !!cur.appliedAt && daysSince(cur.appliedAt) > 7, penalized: !!cur.penalized }); setJob({ followedUp: true }); resolveLinked('job', cur.id); } };
  const a = an.data;

  return (
    <Modal onClose={onClose} wide>
      <h2 style={{ fontSize: 22, margin: '0 30px 2px 0' }}>{cur.title}</h2>
      <p className="muted" style={{ marginBottom: 12 }}>{cur.company}{cur.appliedAt ? ` · applied ${daysSince(cur.appliedAt)}d ago` : ''}</p>
      <div className="chips">{STATUSES.map((st) => <Chip key={st} active={cur.status === st} onClick={() => move(st)}>{st}</Chip>)}</div>

      <Area label="Notes" rows={2} value={cur.notes || ''} onChange={(e) => setJob({ notes: e.target.value })} placeholder="Recruiter name, referral, deadlines…" />
      <Area label="Job description" hint="(paste it — powers every AI tool below)" rows={4} value={cur.jd || ''} onChange={(e) => setJob({ jd: e.target.value })} />

      <div className="row" style={{ margin: '4px 0 12px' }}>
        <Btn onClick={() => runAn(async () => { const r = await analyzeJob(s.profile, s.resume, cur, !!an.data); setJob({ analysis: r }); return r; })} disabled={an.loading}>🔍 {a ? 'Re-analyze' : 'Analyze my fit'}</Btn>
        {cur.status === 'Interview' && <Btn kind="accent" onClick={() => { onClose(); go('practice', { jobId: cur.id }); }}>🎤 Mock interview for this</Btn>}
      </div>
      {an.loading && <Loading text="Comparing you to the role…" />}
      <ErrorBox error={an.error} />
      {a && (
        <div className="stack" style={{ marginBottom: 16 }}>
          <Rate feature="job_fit" /><div className="row"><Score value={a.fit} label="Fit" /><p style={{ flex: 1, minWidth: 200, fontWeight: 600 }}>{a.headline}</p></div>
          <div className="grid two">
            <Card><h3>✅ Why you</h3><ul className="checks">{a.whyYou?.map((x, i) => <li key={i}>{x}</li>)}</ul></Card>
            <Card><h3>⚠️ Watch-outs</h3><ul className="checks warn">{a.risks?.map((x, i) => <li key={i}>{x}</li>)}</ul></Card>
            <Card><h3>💬 Emphasize</h3><ul className="clean">{a.talkingPoints?.map((x, i) => <li key={i}>{x}</li>)}</ul></Card>
            <Card><h3>🙋 Ask them</h3><ul className="clean">{a.questionsToAsk?.map((x, i) => <li key={i}>{x}</li>)}</ul></Card>
          </div>
          <Card><h3>➡️ Next steps</h3><ul className="clean">{a.nextSteps?.map((x, i) => <li key={i}>{x}</li>)}</ul></Card>
        </div>
      )}

      <h3>✉️ Write it for me</h3>
      <div className="chips">{DOCS.map((d) => <Chip key={d} active={kind === d} onClick={() => gen(d)}>{d}</Chip>)}</div>
      {doc.loading && <Loading text="Writing…" />}
      <ErrorBox error={doc.error} />
      {doc.data && !doc.loading && <><Out title="Full draft">{doc.data}</Out><div className="row" style={{ marginTop: 8 }}><CopyBtn text={doc.data} /><Btn small kind="ghost" onClick={() => gen(kind)}>↻ Another version</Btn></div></>}

      <hr style={{ border: 0, borderTop: '1px solid var(--line)', margin: '20px 0' }} />
      <Btn kind="danger" small onClick={() => { if (confirm('Remove this job?')) { update((st) => ({ jobs: st.jobs.filter((j) => j.id !== cur.id) })); onClose(); } }}>Delete job</Btn>
    </Modal>
  );
}

export default function Jobs({ go, params }) {
  const s = useStore();
  const [view, setView] = useState(params?.view === 'discover' ? 'discover' : 'board');
  const [open, setOpen] = useState(params?.jobId || null);
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState({ company: '', title: '', jd: '', status: 'Saved' });

  const add = (e) => {
    e.preventDefault();
    const id = uid();
    const job = { id, ...f, notes: '', addedAt: new Date().toISOString(), appliedAt: f.status === 'Applied' ? new Date().toISOString() : undefined };
    update((st) => ({ jobs: [job, ...st.jobs] }));
    if (f.status === 'Applied') logEvent('apply');
    setF({ company: '', title: '', jd: '', status: 'Saved' }); setAdding(false); setOpen(id);
  };

  return (
    <>
      <PageHead emoji="🎯" title="Job Tracker" sub="Every application in one place — with AI fit analysis, cover letters and follow-ups for each." right={<Btn onClick={() => setAdding(true)}>＋ Add job</Btn>} />
      <div className="seg" style={{ marginBottom: 14 }}><button className={view === 'board' ? 'on' : ''} onClick={() => setView('board')}>🎯 My board ({s.jobs.length})</button><button className={view === 'discover' ? 'on' : ''} onClick={() => setView('discover')}>🔎 Discover jobs</button></div>
      {view === 'discover' ? <Discover /> : s.jobs.length === 0 ? (
        <Card><Empty emoji="🎯" title="No jobs yet" text="Save the first role you're eyeing. Paste its description and get an instant fit analysis." action={<Btn onClick={() => setAdding(true)}>＋ Add your first job</Btn>} /></Card>
      ) : (
        <div className="board">
          {STATUSES.map((st) => {
            const list = s.jobs.filter((j) => j.status === st);
            return (
              <div className="col" key={st}>
                <h3><span>{st}</span><span>{list.length}</span></h3>
                {list.map((j) => (
                  <div className="job" key={j.id} onClick={() => setOpen(j.id)}>
                    <b>{j.company}</b><small>{j.title}</small>
                    <div style={{ marginTop: 6 }}>
                      {j.analysis && <Tag tone={j.analysis.fit >= 75 ? 'good' : j.analysis.fit >= 50 ? 'mid' : 'low'}>{j.analysis.fit}% fit</Tag>}
                      {j.appliedAt && st === 'Applied' && <Tag tone={daysSince(j.appliedAt) >= 7 ? 'accent' : ''}>{daysSince(j.appliedAt)}d ago</Tag>}
                    </div>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      )}
      {adding && (
        <Modal onClose={() => setAdding(false)}>
          <h2 style={{ marginBottom: 14 }}>Add a job</h2>
          <form onSubmit={add}>
            <Field label="Company" value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })} required autoFocus />
            <Field label="Job title" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} required />
            <Area label="Job description" hint="(paste — optional but powers the AI)" rows={5} value={f.jd} onChange={(e) => setF({ ...f, jd: e.target.value })} />
            <div className="chips">{['Saved', 'Applied'].map((x) => <Chip type="button" key={x} active={f.status === x} onClick={() => setF({ ...f, status: x })}>{x === 'Saved' ? 'Just saving' : 'Already applied'}</Chip>)}</div>
            <Btn type="submit">Add job</Btn>
          </form>
        </Modal>
      )}
      {open && s.jobs.find((j) => j.id === open) && <JobModal job={{ id: open }} onClose={() => setOpen(null)} go={go} />}
    </>
  );
}
