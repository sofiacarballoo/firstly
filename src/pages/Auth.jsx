import { useState } from 'react';
import { signup, login, demoLogin } from '../auth.js';
import { signedIn, loadDemo, getState } from '../store.js';
import { Btn, Field } from '../ui.jsx';

export default function Auth() {
  const [mode, setMode] = useState('hello'); // hello | signup | login
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      if (mode === 'signup') { const { user } = await signup(f); await signedIn(user, true); }
      else { const { user } = await login(f); await signedIn(user, false); }
    } catch (x) { setErr(x.message); setBusy(false); }
  };
  const demo = async () => {
    setErr(''); setBusy(true);
    try {
      const { user } = await demoLogin(); await signedIn(user, false);
      if (!getState().onboarded) loadDemo();
    } catch (x) { setErr(x.message); setBusy(false); }
  };

  if (mode === 'hello') {
    return (
      <div className="welcome"><div className="box">
        <div className="logo px">FIRSTLY</div>
        <h1>Your first job,<br />level by level.</h1>
        <p className="lead">The AI career copilot for students: track applications, perfect your resume, nail interviews with STAR stories, and keep your network alive.</p>
        <div className="row">
          <Btn onClick={() => setMode('signup')} style={{ padding: '14px 26px', fontSize: 16 }}>Create account</Btn>
          <Btn kind="soft" onClick={() => setMode('login')} style={{ padding: '14px 22px', fontSize: 16 }}>Log in</Btn>
        </div>
        <p style={{ marginTop: 14 }}><Btn kind="ghost" small onClick={demo} disabled={busy}>or try the demo student ✨</Btn></p>
        {err && <p className="small" style={{ color: 'var(--low)' }}>{err}</p>}
        <div className="feat">{['🎯 Job tracker', '📄 Resume Lab', '⭐ STAR stories', '🎤 Mock interviews', '🌱 Network garden', '✍️ LinkedIn posts'].map((x) => <span key={x} className="tag">{x}</span>)}</div>
      </div></div>
    );
  }
  const signing = mode === 'signup';
  return (
    <div className="welcome"><div className="box" style={{ textAlign: 'left', maxWidth: 440, width: '100%' }}>
      <div className="logo px" style={{ textAlign: 'center' }}>FIRSTLY</div>
      <h1 style={{ fontSize: 30, textAlign: 'center' }}>{signing ? 'Create your account' : 'Welcome back 👋'}</h1>
      <p className="lead" style={{ fontSize: 15, textAlign: 'center', marginBottom: 16 }}>{signing ? 'Takes a minute. Then we will set up your profile.' : 'Log in to pick up where you left off.'}</p>
      <form className="card" onSubmit={submit}>
        {signing && <Field label="First name" value={f.name} onChange={set('name')} required autoFocus autoComplete="given-name" />}
        <Field label="Email" type="email" value={f.email} onChange={set('email')} required autoComplete="email" autoFocus={!signing} />
        <Field label="Password" hint={signing ? '(8+ characters)' : ''} type="password" value={f.password} onChange={set('password')} required minLength={signing ? 8 : undefined} autoComplete={signing ? 'new-password' : 'current-password'} />
        {err && <p className="small" style={{ color: 'var(--low)', margin: '4px 0 10px' }}>{err}</p>}
        <Btn type="submit" disabled={busy} style={{ width: '100%' }}>{busy ? 'One sec…' : signing ? 'Create account →' : 'Log in →'}</Btn>
        <p className="muted small" style={{ marginTop: 10, textAlign: 'center' }}>You will stay logged in on this browser for 7 days after your last visit.</p>
      </form>
      <p style={{ marginTop: 12, textAlign: 'center' }}>
        <Btn kind="ghost" small onClick={() => { setErr(''); setMode(signing ? 'login' : 'signup'); }}>{signing ? 'Already have an account? Log in' : 'New here? Create an account'}</Btn>
        {' '}<Btn kind="ghost" small onClick={() => { setErr(''); setMode('hello'); }}>← Back</Btn>
      </p>
    </div></div>
  );
}
