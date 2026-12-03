import { useState, useRef } from 'react';
import { useStore, update, loadDemo, resetAll, resetProgress, signedOut, exportData, track } from '../store.js';
import { readResume } from '../resumeFile.js';
import { profileFromResume } from '../ai.js';
import { logout } from '../auth.js';
import { Btn, Card, Field, Area, PageHead } from '../ui.jsx';
import { Combo, TagPicker, Sel, PhotoPicker } from '../pickers.jsx';
import { UNIVERSITIES, MAJORS, LEVELS, TIMELINES, MONTHS, gradYears, ROLES, INDUSTRIES, INTERESTS, SKILLS, GOALS, CITIES } from '../options.js';

const STEPS = ['About you', 'Your goals', 'Your toolkit'];
const union = (a = [], b = []) => [...new Set([...(a || []), ...(b || [])].map((x) => String(x).trim()).filter(Boolean))];

// Upload a resume and pre-fill empty profile fields. Nothing the student already typed is overwritten.
function ResumeAutofill({ p, setP }) {
  const ref = useRef(null);
  const [st, setSt] = useState({ busy: false, msg: '', err: '' });
  const run = async (file) => {
    if (!file) return;
    setSt({ busy: true, msg: '', err: '' });
    try {
      const text = await readResume(file);
      update({ resume: text });
      const r = await profileFromResume(text, LEVELS, MONTHS);
      const years = gradYears();
      let n = 0;
      setP((x) => {
        const o = { ...x };
        const fill = (k, v) => { if (v && !String(x[k] || '').trim()) { o[k] = v; n++; } };
        fill('name', r.name); fill('school', r.school); fill('major', r.major);
        if (LEVELS.includes(r.level)) fill('level', r.level);
        if (MONTHS.includes(r.gradMonth)) fill('gradMonth', r.gradMonth);
        if (years.includes(String(r.gradYear))) fill('gradYear', String(r.gradYear));
        fill('bio', r.experience);
        [['skills', r.skills], ['targetRoles', r.targetRoles], ['industries', r.industries], ['interests', r.interests]].forEach(([k, v]) => {
          const merged = union(x[k], v); if (merged.length > (x[k] || []).length) { o[k] = merged; n++; }
        });
        return o;
      });
      track('resume_autofill', { ok: true });
      setSt({ busy: false, msg: 'Done. We filled in what we found. Check each step and edit anything that looks off.', err: '' });
    } catch (e) { setSt({ busy: false, msg: '', err: e.message || 'Could not read that file.' }); }
  };
  return (
    <div className="autofill">
      <b>⚡ Save time: upload your resume</b>
      <p>We read it in your browser and pre-fill your school, skills, experience and more. You can edit everything after.</p>
      <div className="row">
        <input ref={ref} type="file" accept=".pdf,.docx,.txt,.md" style={{ display: 'none' }} onChange={(e) => { run(e.target.files?.[0]); e.target.value = ''; }} />
        <Btn type="button" kind="soft" small disabled={st.busy} onClick={() => ref.current?.click()}>{st.busy ? 'Reading your resume…' : '📎 Upload resume (PDF, Word, text)'}</Btn>
      </div>
      {st.msg && <p style={{ color: 'var(--good)' }}>✓ {st.msg}</p>}
      {st.err && <p style={{ color: 'var(--bad, #c0264b)' }}>⚠️ {st.err}</p>}
    </div>
  );
}

export function ProfileForm({ initial, onSave, cta = 'Save', wizard = false }) {
  const [p, setP] = useState(initial);
  const [step, setStep] = useState(0);
  const set = (k) => (v) => setP((x) => ({ ...x, [k]: v }));
  const show = (n) => !wizard || step === n;
  const finish = () => onSave({ ...p, gradDate: [p.gradMonth, p.gradYear].filter(Boolean).join(' ') });
  const next = () => { if (step === 0 && !p.name.trim()) { document.getElementById('pf-name')?.focus(); return; } setStep(step + 1); document.querySelector('.welcome')?.scrollTo(0, 0); window.scrollTo(0, 0); };
  const back = () => { setStep(step - 1); window.scrollTo(0, 0); };
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (wizard && step < STEPS.length - 1) next(); else finish(); }}>
      {wizard && (
        <div className="stepper">
          <div className="stepbar"><i style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} /></div>
          <div className="steplabels">{STEPS.map((l, i) => <span key={l} className={i === step ? 'on' : i < step ? 'done' : ''}>{i < step ? '✓' : i + 1}. {l}</span>)}</div>
        </div>
      )}
      {show(0) && <>
        <ResumeAutofill p={p} setP={setP} />
        <PhotoPicker value={p.photo} avatar={p.avatar} avatarBg={p.avatarBg} name={p.name}
          onChange={(v) => setP((x) => ({ ...x, photo: v, avatar: v ? '' : x.avatar }))}
          onAvatar={(a) => setP((x) => ({ ...x, avatar: a, photo: '' }))} onBg={set('avatarBg')} />
        <div className="grid two">
          <Field id="pf-name" label="Your name" value={p.name} onChange={(e) => set('name')(e.target.value)} required />
          <Combo label="University" value={p.school} onChange={set('school')} options={UNIVERSITIES} placeholder="Search your school…" />
          <Combo label="Major" value={p.major} onChange={set('major')} options={MAJORS} placeholder="Search your major…" />
          <Sel label="Experience level" value={p.level} onChange={set('level')} options={LEVELS} />
          <Sel label="Graduation month" value={p.gradMonth} onChange={set('gradMonth')} options={MONTHS} />
          <Sel label="Graduation year" value={p.gradYear} onChange={set('gradYear')} options={gradYears()} />
        </div>
      </>}
      {show(1) && <>
        <Sel label="Where are you in your job search?" value={p.timeline} onChange={set('timeline')} options={TIMELINES} />
        <TagPicker label="Where do you want to work?" hint="pick as many as you like, or type your own and press Enter" values={p.location} onChange={set('location')} options={CITIES} max={10} commas={false} placeholder="Search or type a city…" />
        <TagPicker label="Jobs you are targeting" hint="pick any, or type your own" values={p.targetRoles} onChange={set('targetRoles')} options={ROLES} max={8} />
        <TagPicker label="Industries" values={p.industries} onChange={set('industries')} options={INDUSTRIES} max={8} />
        <TagPicker label="Your goals" values={p.goals} onChange={set('goals')} options={GOALS} max={6} />
      </>}
      {show(2) && <>
        <TagPicker label="Top skills" values={p.skills} onChange={set('skills')} options={SKILLS} max={15} />
        <TagPicker label="Interests" values={p.interests} onChange={set('interests')} options={INTERESTS} max={10} />
        <Area label="About you" hint="(optional: 2-3 sentences on what you are into and what you have done)" value={p.bio} onChange={(e) => set('bio')(e.target.value)} />
      </>}
      <div className="row wizrow" style={{ marginTop: 6 }}>
        {wizard && step > 0 && <Btn type="button" kind="ghost" onClick={back}>← Back</Btn>}
        <Btn type="submit">{wizard && step < STEPS.length - 1 ? 'Next →' : cta}</Btn>
        {wizard && step > 0 && step < STEPS.length - 1 && <span className="muted small">You can skip anything and edit it later.</span>}
      </div>
    </form>
  );
}

export default function Profile() {
  const [sure, setSure] = useState(false);
  const s = useStore();
  const [saved, setSaved] = useState(false);
  const out = async () => { try { await logout(); } catch {} signedOut(); };
  return (
    <>
      <PageHead emoji="👤" title="My Profile" sub="The more specific this is, the better every tool gets." />
      <Card>
        <ProfileForm initial={s.profile} onSave={(p) => { update({ profile: p }); setSaved(true); setTimeout(() => setSaved(false), 1800); }} />
        {saved && <p className="tag good" style={{ marginTop: 10 }}>✓ Saved</p>}
      </Card>
      <Card>
        <h2>Account</h2>
        <p className="muted small" style={{ marginBottom: 12 }}>Signed in as {s._user?.email || 'demo'}. You stay logged in on this browser until 7 days after your last visit. Your data is saved on this computer in the project folder.</p>
        <div className="row">
          <Btn kind="soft" onClick={out}>Log out</Btn>
          <Btn kind="soft" onClick={loadDemo}>Load demo student (Jane)</Btn>
          {!sure && <Btn kind="danger" onClick={() => setSure(true)}>Reset progress to 0</Btn>}
        </div>
        {sure && (
          <div className="surebox">
            <b>Are you sure?</b>
            <span className="muted small">Your Sparks ⚡, level, streak, badges, weekly quests, calendar plan, STAR stories, network garden and job board start over. Your profile and resume stay.</span>
            <div className="row">
              <Btn kind="danger" onClick={() => { resetProgress(); setSure(false); }}>Yes, reset to 0</Btn>
              <Btn kind="soft" onClick={() => setSure(false)}>Cancel</Btn>
            </div>
          </div>
        )}
      </Card>
      <Card>
        <h2>Your data &amp; privacy</h2>
        <ul className="clean" style={{ marginBottom: 12 }}>
          <li><b>What we store:</b> your profile, jobs, STAR stories, contacts, calendar, resume text and usage counts. Nothing else.</li>
          <li><b>Resumes</b> are read inside your browser. The file itself is never uploaded; only the extracted text you keep is saved.</li>
          <li><b>AI features</b> send only the text needed for that one request (for example your resume and a job description) to Anthropic's Claude. It is not used to advertise to you or sold.</li>
          <li><b>You're in control:</b> download everything, or delete your account and all data permanently.</li>
        </ul>
        <div className="row">
          <Btn kind="soft" onClick={() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(exportData(), null, 2)], { type: 'application/json' })); a.download = 'firstly-my-data.json'; a.click(); }}>⬇️ Export my data</Btn>
          <Btn kind="danger" onClick={async () => { if (!confirm('Permanently delete your account and all your data? This cannot be undone.')) return; try { await fetch('/api/account/delete', { method: 'POST' }); } catch {} localStorage.removeItem('firstly.v2.' + s._user?.id); signedOut(); }}>Delete my account</Btn>
        </div>
      </Card>
    </>
  );
}
