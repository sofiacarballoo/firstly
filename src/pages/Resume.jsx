import { useState, useRef } from 'react';
import { readResume } from '../resumeFile.js';
import { useStore, update, logEvent } from '../store.js';
import { analyzeResume } from '../ai.js';
import Rate from '../Rate.jsx';
import { Btn, Card, Area, PageHead, Score, Tag, useAI, Loading, ErrorBox, CopyBtn, Out } from '../ui.jsx';

export default function Resume() {
  const s = useStore();
  const [allB, setAllB] = useState(false);
  const [jd, setJd] = useState('');
  const [jobId, setJobId] = useState('');
  const [res, run] = useAI();
  const d = res.data;
  const fileRef = useRef(null);
  const [up, setUp] = useState({ busy: false, msg: '', err: '', drag: false });
  const upload = async (file) => {
    if (!file) return;
    setUp({ busy: true, msg: '', err: '', drag: false });
    try { const t = await readResume(file); update({ resume: t, resumeName: file.name }); setUp({ busy: false, msg: `Loaded ${file.name}. Check it over below, then run the review.`, err: '', drag: false }); }
    catch (e) { setUp({ busy: false, msg: '', err: e.message || 'Could not read that file.', drag: false }); }
  };
  const pick = (id) => { setJobId(id); const j = s.jobs.find((x) => x.id === id); setJd(j?.jd || ''); };

  return (
    <>
      <PageHead emoji="📄" title="Resume Lab" sub="Upload or paste your resume and (optionally) a job description. Get an honest score, the keywords you're missing, and stronger bullets." />
      <div className="grid two">
        <Card>
          <div className={`dropzone ${up.drag ? 'drag' : ''}`}
            onDragOver={(e) => { e.preventDefault(); setUp((u) => ({ ...u, drag: true })); }}
            onDragLeave={() => setUp((u) => ({ ...u, drag: false }))}
            onDrop={(e) => { e.preventDefault(); upload(e.dataTransfer.files?.[0]); }}>
            <span style={{ fontSize: 26 }}>📎</span>
            <div style={{ flex: 1 }}><b>{up.busy ? 'Reading your file…' : 'Upload your resume'}</b><div className="muted small">Drop a PDF, Word (.docx) or text file here. It is read in your browser.</div></div>
            <Btn type="button" small kind="soft" disabled={up.busy} onClick={() => fileRef.current?.click()}>Choose file</Btn>
            <input ref={fileRef} type="file" accept=".pdf,.docx,.txt,.md,.rtf,application/pdf" hidden onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }} />
          </div>
          {up.msg && <p className="tag good" style={{ marginBottom: 8 }}>✓ {up.msg}</p>}
          {up.err && <p className="small" style={{ color: 'var(--low)', marginBottom: 8 }}>{up.err}</p>}
          <Area label="Your resume" hint="(edit the text if anything looks off)" rows={16} value={s.resume} onChange={(e) => update({ resume: e.target.value })} placeholder="Paste your resume here…" />
        </Card>
        <Card>
          {s.jobs.length > 0 && (
            <label className="field"><span>Tailor to a saved job</span>
              <select value={jobId} onChange={(e) => pick(e.target.value)}>
                <option value="">— none (general review) —</option>
                {s.jobs.map((j) => <option key={j.id} value={j.id}>{j.company} — {j.title}</option>)}
              </select></label>
          )}
          <Area label="Job description" hint="(or paste any posting)" rows={s.jobs.length ? 11 : 14} value={jd} onChange={(e) => setJd(e.target.value)} />
          <Btn disabled={res.loading || s.resume.trim().length < 50} onClick={() => run(async () => { const r = await analyzeResume(s.profile, s.resume, jd, !!res.data); logEvent('resume'); update({ resumeScore: r.score }); return r; })}>✨ {d ? 'Re-run analysis' : 'Analyze my resume'}</Btn>
          {s.resume.trim().length < 50 && <p className="muted small" style={{ marginTop: 8 }}>Add your resume to get started.</p>}
        </Card>
      </div>
      {res.loading && <Card><Loading text="Reading your resume like a recruiter…" /></Card>}
      <ErrorBox error={res.error} />
      {d && (
        <div className="stack" style={{ marginTop: 14 }}>
          <Card>
            <div className="row" style={{ gap: 20 }}>
              <Score value={d.score} label={jd ? 'Job match' : 'Readiness'} />
              <div style={{ flex: 1, minWidth: 220 }}><h2 style={{ marginBottom: 4 }}>{d.verdict}</h2>
                {d.missingKeywords?.length > 0 && <><p className="muted small" style={{ margin: '8px 0 4px' }}>Missing keywords</p>{d.missingKeywords.map((k) => <Tag key={k} tone="accent">{k}</Tag>)}</>}</div>
            </div>
          </Card>
          <Rate feature="resume" />
          <div className="grid two">
            <Card><h3>💪 Strengths</h3><ul className="checks">{d.strengths?.map((x, i) => <li key={i}>{x}</li>)}</ul></Card>
            <Card><h3>🔧 Gaps to fix</h3><ul className="checks warn">{d.gaps?.map((x, i) => <li key={i}>{x}</li>)}</ul></Card>
          </div>
          <Card>
            <div className="row between"><h2 style={{ margin: 0 }}>Suggested summary</h2><CopyBtn text={d.summary} /></div>
            <Out title="Suggested summary" style={{ marginTop: 10 }}>{d.summary}</Out>
          </Card>
          <Card>
            <h2>Bullet rewrites</h2>
            {(allB ? d.bullets : d.bullets?.slice(0, 3))?.map((b, i) => (
              <div key={i} style={{ padding: '12px 0', borderTop: i ? '1px dashed var(--line)' : 0 }}>
                <p className="muted small">Before</p><p style={{ textDecoration: 'line-through', opacity: .6 }}>{b.original}</p>
                <p className="small" style={{ margin: '8px 0 2px', color: 'var(--good)', fontWeight: 800 }}>After</p><p style={{ fontWeight: 600 }}>{b.improved}</p>
                <div className="row between" style={{ marginTop: 4 }}><span className="muted small">💡 {b.why}</span><CopyBtn text={b.improved} /></div>
              </div>
            ))}
            {!allB && d.bullets?.length > 3 && <button type="button" className="linkbtn" onClick={() => setAllB(true)}>Show all {d.bullets.length} rewrites</button>}
            <p className="muted small" style={{ marginTop: 8 }}>Replace any [ADD NUMBER] with your real figure — we never make up stats.</p>
          </Card>
          <Card><h3>🤖 ATS tips</h3><ul className="clean">{d.atsTips?.map((x, i) => <li key={i}>{x}</li>)}</ul></Card>
        </div>
      )}
    </>
  );
}
