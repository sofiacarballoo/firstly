import { useStore, xpOf, levelInfo, streak, health, dayKey } from '../store.js';
import { Btn, Card, PageHead } from '../ui.jsx';
import BadgeCard from './BadgeCard.jsx';

const clamp = (x) => Math.max(0, Math.min(1, x));
const pct = (n, d) => (d ? Math.round((n / d) * 100) : 0);

export function readiness(s) {
  const applied = s.jobs.filter((j) => j.status !== 'Saved').length;
  const evs = (t) => s.events.filter((e) => e.type === t).length;
  const healthy = s.contacts.filter((c) => health(c).state !== 'wilting').length;
  const resumeFrac = !s.resume?.trim() ? 0 : s.resumeScore != null ? 0.4 + (s.resumeScore / 100) * 0.6 : 0.4;
  const parts = [
    { k: 'resume', label: 'Resume', w: 20, f: resumeFrac, to: 'resume', tip: !s.resume?.trim() ? 'Upload your resume' : s.resumeScore == null ? 'Run the Resume Lab review' : 'Raise your resume score above 80' },
    { k: 'stories', label: 'STAR stories', w: 20, f: clamp(s.stories.length / 5), to: 'stories', tip: `Build ${Math.max(1, 5 - s.stories.length)} more STAR ${5 - s.stories.length === 1 ? 'story' : 'stories'}` },
    { k: 'apply', label: 'Applications', w: 20, f: clamp(applied / 10), to: 'jobs', tip: applied ? `Apply to ${10 - applied > 0 ? 10 - applied : 'a few'} more roles` : 'Apply to your first role' },
    { k: 'network', label: 'Network', w: 15, f: clamp(s.contacts.length / 10) * 0.6 + (s.contacts.length ? (healthy / s.contacts.length) * 0.4 : 0), to: 'network', tip: s.contacts.length < 10 ? 'Add and message more people' : 'Re-engage contacts that are wilting' },
    { k: 'practice', label: 'Interview practice', w: 15, f: clamp(evs('practice') / 6), to: 'practice', tip: 'Do a mock interview round' },
    { k: 'presence', label: 'LinkedIn presence', w: 10, f: clamp(evs('post') / 2), to: 'posts', tip: 'Draft and post on LinkedIn' },
  ];
  const total = Math.round(parts.reduce((a, p) => a + p.w * p.f, 0));
  const next = [...parts].sort((a, b) => b.w * (1 - b.f) - a.w * (1 - a.f))[0];
  return { total, parts, next };
}

function Ring({ value }) {
  const R = 52, C = 2 * Math.PI * R, tone = value >= 75 ? 'var(--mint-d)' : value >= 45 ? 'var(--amber)' : 'var(--pink)';
  return (
    <svg width="136" height="136" viewBox="0 0 136 136" role="img" aria-label={`Readiness ${value} out of 100`}>
      <circle cx="68" cy="68" r={R} fill="none" stroke="var(--line)" strokeWidth="13" />
      <circle cx="68" cy="68" r={R} fill="none" stroke={tone} strokeWidth="13" strokeLinecap="round" strokeDasharray={`${(value / 100) * C} ${C}`} transform="rotate(-90 68 68)" />
      <text x="68" y="76" textAnchor="middle" fontSize="30" fontWeight="900" fill="var(--ink)">{value}</text>
    </svg>
  );
}

export default function Insights({ go }) {
  const s = useStore();
  const r = readiness(s);
  const L = levelInfo(xpOf(s.events));
  const jobs = s.jobs, applied = jobs.filter((j) => j.status !== 'Saved');
  const ints = jobs.filter((j) => j.status === 'Interview' || j.status === 'Offer').length, offers = jobs.filter((j) => j.status === 'Offer').length;
  const stale = jobs.filter((j) => j.status === 'Applied' && j.appliedAt && (Date.now() - new Date(j.appliedAt)) / 864e5 >= 7 && !j.followedUp).length;
  const funnel = [['Tracked', jobs.length, 'var(--cyan)'], ['Applied', applied.length, 'var(--violet)'], ['Interviewing', ints, 'var(--pink)'], ['Offers', offers, 'var(--mint-d)']];
  const top = Math.max(1, jobs.length);

  let insight;
  if (!jobs.length) insight = 'No roles tracked yet. Open Discover jobs and save your 3 best matches to start your pipeline.';
  else if (!applied.length) insight = `You have ${jobs.length} saved role${jobs.length > 1 ? 's' : ''} but no applications. The fastest win: apply to your top match this week.`;
  else if (applied.length >= 5 && !ints) insight = `${applied.length} applications and no interviews yet. That usually points to the resume. Run Resume Lab against a real job description and add the missing keywords.`;
  else if (ints) insight = `${pct(ints, applied.length)}% of your applications reached an interview${stale ? `, and ${stale} application${stale > 1 ? 's are' : ' is'} waiting on a follow-up` : ''}. Keep the volume up and prep for each interview with a mock round.`;
  else insight = `${applied.length} application${applied.length > 1 ? 's' : ''} out so far${stale ? `, ${stale} past the 7-day follow-up mark` : ''}. Follow-ups are the cheapest way to raise your response rate.`;

  const act = [
    ['Resume added', (s.resume || '').trim().length > 50, 'resume'], ['Profile completed', !!(s.profile.name && s.profile.school && s.profile.targetRoles.length), 'profile'],
    ['Saved a job', jobs.length > 0, 'jobs'], ['Built a STAR story', s.stories.length > 0, 'stories'], ['Added a contact', s.contacts.length > 0, 'network'],
    ['Built a weekly plan', !!s.plan, 'home'], ['Practiced an interview', s.events.some((e) => e.type === 'practice'), 'practice'],
  ];
  const actDone = act.filter((a) => a[1]).length;

  const days = Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (13 - i)); return dayKey(d.toISOString()); });
  const perDay = days.map((k) => s.events.filter((e) => e.type !== 'missed' && e.type !== 'refund' && e.type !== 'hired' && dayKey(e.ts) === k).length);
  const maxDay = Math.max(1, ...perDay);

  const views = {}; (s.analytics || []).filter((a) => a.n === 'view').forEach((a) => { views[a.page] = (views[a.page] || 0) + 1; });
  const usage = Object.entries(views).sort((a, b) => b[1] - a[1]).slice(0, 6), maxU = Math.max(1, ...usage.map((u) => u[1]));
  const ai = (s.analytics || []).filter((a) => a.n === 'ai');
  const avgMs = ai.length ? Math.round(ai.reduce((x, a) => x + a.ms, 0) / ai.length / 100) / 10 : 0;
  const fb = s.feedback || [], up = fb.filter((f) => f.up).length;

  return (
    <>
      <PageHead emoji="📊" title="Insights" sub="How your job search is actually going, and the one thing to do next." />
      <div className="grid two">
        <Card>
          <h2 className="px h2px">JOB READINESS</h2>
          <div className="row" style={{ gap: 18, flexWrap: 'nowrap' }}>
            <Ring value={r.total} />
            <div style={{ flex: 1 }}>
              <p className="muted small">Level {L.level} · {L.name}. Built from your resume, stories, applications, network, practice and LinkedIn.</p>
              <div className="nextbox"><b>Best next step</b><span>{r.next.tip}</span><Btn small onClick={() => go(r.next.to)}>Do it →</Btn></div>
            </div>
          </div>
          <div style={{ marginTop: 12 }}>
            {r.parts.map((p) => (
              <button key={p.k} className="partrow" onClick={() => go(p.to)}>
                <span>{p.label}</span><div className="partbar"><i style={{ width: `${Math.round(p.f * 100)}%` }} /></div><b>{Math.round(p.w * p.f)}/{p.w}</b>
              </button>
            ))}
          </div>
        </Card>

        <Card>
          <h2 className="px h2px pink">JOB SEARCH FUNNEL</h2>
          {funnel.map(([l, n, c]) => (
            <div key={l} className="funrow"><span>{l}</span><div className="funbar"><i style={{ width: `${Math.max(n ? 6 : 0, (n / top) * 100)}%`, background: c }} /></div><b>{n}</b></div>
          ))}
          <div className="row" style={{ margin: '10px 0 6px' }}>
            <span className="pill">Interview rate {pct(ints, applied.length)}%</span><span className="pill">Offer rate {pct(offers, applied.length)}%</span><span className="pill">{stale} need follow-up</span>
          </div>
          <p className="out" style={{ marginTop: 8 }}>💡 {insight}</p>
        </Card>
      </div>

      <div className="grid two">
        <Card>
          <h2 className="px h2px">GETTING STARTED · {actDone}/{act.length}</h2>
          <div className="stepbar" style={{ marginBottom: 10 }}><i style={{ width: `${(actDone / act.length) * 100}%` }} /></div>
          {act.map(([l, ok, to]) => <button key={l} className={`chk ${ok ? 'ok' : ''}`} onClick={() => go(to)}><span>{ok ? '✓' : '○'}</span>{l}</button>)}
        </Card>
        <Card>
          <h2 className="px h2px pink">LAST 14 DAYS</h2>
          <div className="bars">{perDay.map((n, i) => <div key={i} title={`${days[i]}: ${n} actions`}><i style={{ height: `${Math.max(4, (n / maxDay) * 100)}%`, opacity: n ? 1 : 0.25 }} /></div>)}</div>
          <p className="muted small" style={{ marginTop: 6 }}>{streak(s.events)}-day streak · {perDay.reduce((a, b) => a + b, 0)} actions in 2 weeks</p>
          <h3 style={{ margin: '14px 0 6px' }}>Product usage</h3>
          {usage.length === 0 && <p className="muted small">Use the app and your most-used features will show up here.</p>}
          {usage.map(([p, n]) => <div key={p} className="funrow"><span style={{ textTransform: 'capitalize' }}>{p}</span><div className="funbar"><i style={{ width: `${(n / maxU) * 100}%`, background: 'var(--violet)' }} /></div><b>{n}</b></div>)}
        </Card>
      </div>

      <Card>
        <h2 className="px h2px">AI QUALITY</h2>
        <div className="stats4">
          <div className="stat"><b className="px">{ai.length}</b><span>AI responses</span></div>
          <div className="stat"><b className="px">{avgMs || '–'}{avgMs ? 's' : ''}</b><span>Avg response time</span></div>
          <div className="stat"><b className="px">{fb.length}</b><span>Ratings given</span></div>
          <div className="stat"><b className="px">{fb.length ? `${pct(up, fb.length)}%` : '–'}</b><span>Rated helpful</span></div>
        </div>
        <p className="muted small" style={{ marginTop: 8 }}>Use the 👍 👎 under AI results. These numbers are stored with your own data and are how the product measures whether its advice is useful.</p>
      </Card>
      <BadgeCard />
    </>
  );
}
