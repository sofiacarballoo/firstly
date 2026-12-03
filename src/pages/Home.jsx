import { useStore, hire, unhire, hiredEvent, isSnoozed, canSnooze, snoozeDays, snoozeQuest, wakeAll, matchQuest, questTargets, weekCount, streak, health, daysSince, xpOf, levelInfo, XP } from '../store.js';
import { PlanCalendar, ymd } from '../Calendar.jsx';
import { Card } from '../ui.jsx';
import { QUESTS } from '../badges.js';


function daysToGrad(str) {
  const d = new Date(str); if (isNaN(d)) return null;
  const n = Math.ceil((d - Date.now()) / 864e5); return n > 0 ? n : null;
}

export default function Home({ go }) {
  const s = useStore();
  const st = streak(s.events);
  const L = levelInfo(xpOf(s.events));
  const cnt = (t) => s.events.filter((e) => e.type === t).length;
  const badges = [
    { l: 'First apply', ic: '🎯', got: cnt('apply') >= 1, d: 'Submit your first application' },
    { l: '5-day streak', ic: '🔥', got: st >= 5, d: 'Use the app 5 days in a row' },
    { l: 'Story teller', ic: '⭐', got: s.stories.length >= 2, d: 'Build 2 STAR stories' },
    { l: 'Mock pro', ic: '🎤', got: cnt('practice') >= 3, d: 'Answer 3 practice questions' },
    { l: '10 contacts', ic: '🌻', got: s.contacts.length >= 10, d: 'Grow your network to 10 people' },
  ];
  const applied = s.jobs.filter((j) => j.status !== 'Saved').length;
  const interviews = s.jobs.filter((j) => j.status === 'Interview').length;
  const offers = s.jobs.filter((j) => j.status === 'Offer').length;
  const wilting = s.contacts.filter((c) => health(c).state === 'wilting');
  const grad = daysToGrad(s.profile.gradDate);
  const first = (s.profile.name || 'there').split(' ')[0];

  const QT = questTargets(s.events);
  const tdy = ymd(new Date()), end7 = ymd(new Date(Date.now() + 6 * 864e5));
  const planned = (type) => s.calendar.filter((e) => e.kind === type && !e.done && e.date >= tdy && e.date <= end7).length;
  const planFor = (a) => s.calendar.find((e) => !e.done && e.date >= tdy && matchQuest(e, s)?.name === a.name);
  const actions = [];
  // Past-due side quests: they cost Sparks (once) until done, and finishing late refunds it and earns half Sparks.
  const overdue = [
    ...s.jobs.filter((j) => j.status === 'Applied' && j.appliedAt && !j.followedUp && daysSince(j.appliedAt) > 7).map((j) => ({ ic: '📬', t: `Follow up: ${j.company}`, d: `${daysSince(j.appliedAt) - 7} day${daysSince(j.appliedAt) - 7 > 1 ? 's' : ''} past due · applied ${daysSince(j.appliedAt)} days ago`, to: 'jobs', prm: { jobId: j.id }, key: 'job:' + j.id, name: j.company, over: true, pen: !!j.penalized, xp: XP.followup })),
    ...wilting.map((c) => ({ ic: '🥀', t: `Reach out to ${c.name}`, d: `${health(c).since - (c.cadenceDays || 30)} day${health(c).since - (c.cadenceDays || 30) > 1 ? 's' : ''} past due · last contact ${health(c).since} days ago`, to: 'network', key: 'contact:' + c.id, name: c.name, over: true, pen: c.penalizedFor === c.lastContact, xp: XP.outreach })),
  ].sort((a, b) => (b.d.match(/\d+/)?.[0] || 0) - (a.d.match(/\d+/)?.[0] || 0));
  actions.push(...overdue);
  if (s.profile.targetRoles?.length) actions.push({ ic: '🔎', key: 'sug:jobs', t: 'Jobs picked for you', d: `Fresh ${s.profile.targetRoles[0]} openings matched to your profile`, to: 'jobs', prm: { view: 'discover' } });
  if (!s.resume.trim()) actions.push({ ic: '📄', key: 'sug:resume', t: 'Add your resume', d: 'Unlock a score, keyword gaps and rewritten bullets', to: 'resume' });
  const interviewing = s.jobs.find((j) => j.status === 'Interview');
  if (interviewing) actions.push({ ic: '🎤', key: 'sug:interview', t: `Interview prep: ${interviewing.company}`, d: 'Run a mock interview tailored to this role', to: 'practice', prm: { jobId: interviewing.id } });
  if (s.stories.length < 5) actions.push({ ic: '⭐', key: 'sug:stories', t: `Grow your STAR bank (${s.stories.length}/5)`, d: 'Five solid stories cover ~90% of behavioral questions', to: 'stories' });
  if (!s.events.some((e) => e.type === 'post' && daysSince(e.ts) < 14)) actions.push({ ic: '✍️', key: 'sug:post', t: 'Post on LinkedIn', d: "You haven't posted in 2+ weeks — turn a recent win into a post", to: 'posts' });

  const snoozedN = actions.filter((a) => isSnoozed(s, a.key)).length;
  const shown = actions.filter((a) => !isSnoozed(s, a.key)).slice(0, 5);
  const wk = ymd(new Date(Date.now() - 7 * 864e5)), td = ymd(new Date());
  const past = s.calendar.filter((e) => e.date >= wk && e.date < td);
  const missed = past.filter((e) => !e.done).map((e) => e.title).slice(0, 5);
  const follow = past.length ? `Last 7 days of planned tasks: ${past.filter((e) => e.done).length}/${past.length} done${missed.length ? `; not done: ${missed.join(' | ')}` : ''}.` : 'No planned tasks scheduled in the last 7 days yet.';
  const upcomingPlanned = s.calendar.filter((e) => e.date >= td && !e.done).map((e) => `${e.date} ${e.title}`).slice(0, 8);
  const qline = QUESTS.map((q) => `${q.label} ${weekCount(s.events, q.type)}/${QT.targets[q.type]}`).join(', ');
  const dueline = overdue.map((o) => `${o.t} (${o.d})`).join('; ');
  const snapshot = `Weekly quest goals this week: ${qline}. ${dueline ? `Past-due side quests (schedule each as its own task, naming the company or person exactly): ${dueline}.` : ''}
Applications: ${applied} (interviews: ${interviews}, offers: ${offers}). Saved jobs: ${s.jobs.filter((j) => j.status === 'Saved').length}.
Companies: ${s.jobs.map((j) => `${j.company} (${j.status})`).join(', ') || 'none yet'}.
Network: ${s.contacts.length} contacts, ${wilting.length} overdue for follow-up${wilting.length ? ` (${wilting.map((c) => c.name).join(', ')})` : ''}.
STAR stories: ${s.stories.length}. Resume uploaded: ${s.resume ? 'yes' : 'no'}. Streak: ${st} days. ${follow} Already on calendar: ${upcomingPlanned.join(' | ') || 'nothing'}. This week: ${QUESTS.map((q) => `${q.label} ${weekCount(s.events, q.type)}/${q.target}`).join('; ')}.`;

  return (
    <>
      <Card className="levelcard" style={{ marginBottom: 14 }}>
        <div className="lv-main">
          <div className="px eyebrow">LEVEL {L.level} · {L.name.toUpperCase()}</div>
          <h1>Hey {first}! 👋</h1>
          <p>{grad ? `${grad} days until graduation. Let's make them count.` : "Let's land that first job."}</p>
          <div className="xpbar"><i style={{ width: `${L.pct}%` }} /></div>
          <div className="lv-sub">{L.next ? `${L.toNext} Sparks ⚡ to Level ${L.level + 1}: ${L.next}` : 'Max level reached. Legend.'}</div>
          <div className="lv-sub" style={{ opacity: 0.8 }}>Earn Sparks ⚡ for real actions, and big job milestones pay big: interview +60, offer +150. Skipped planned tasks cost 5 XP; finishing them late still earns half.</div>
          <div className="chipsrow"><span className="pill">🔥 {st}-day streak{st === 0 ? ' — start one today!' : ''}</span><span className="pill">⚡ {L.xp} Sparks total</span>
            {hiredEvent(s.events)
              ? <button className="pill hirebtn undo" onClick={unhire} title="Take it back: Sparks ⚡ returns to what it was before">↩ Undo, back to {L.xp - hiredEvent(s.events).xp} Sparks ⚡</button>
              : L.xp < 1000 && <button className="pill hirebtn" onClick={hire} title="Jump to 1,000 Sparks ⚡, the top level">🎉 I'm hired!</button>}</div>
        </div>
        <div className="badges">
          {badges.map((b) => (
            <div key={b.l} className={`bdg ${b.got ? 'got' : ''}`} title={b.d}><div className="bdg-ic">{b.got ? b.ic : '🔒'}</div><span>{b.l}</span></div>
          ))}
        </div>
      </Card>

      <div className="stats4" style={{ marginBottom: 14 }}>
        <Card className="stat"><b className="px" style={{ color: 'var(--amber)' }}>{applied}</b><span>Applied</span></Card>
        <Card className="stat"><b className="px" style={{ color: 'var(--pink)' }}>{interviews}</b><span>Interviewing</span></Card>
        <Card className="stat"><b className="px" style={{ color: 'var(--cyan-d)' }}>{s.contacts.length}</b><span>Network</span></Card>
        <Card className="stat"><b className="px" style={{ color: 'var(--mint-d)' }}>{s.stories.length}</b><span>STAR stories</span></Card>
      </div>

      <div className="grid two">
        <Card>
          <h2 className="px h2px">WEEKLY QUESTS</h2>
          {QUESTS.map((q) => {
            const target = QT.targets[q.type]; const n = weekCount(s.events, q.type); const done = n >= target;
            return (
              <div className="quest" key={q.type}>
                <div className="top"><span>{q.ic} {q.label}</span><span className="qr"><span className={done ? 'tag good' : 'muted'}>{done ? '✓ Done' : `${n}/${target}`}</span><span className="xpchip px">+{XP[q.type]} Sparks ⚡</span></span></div>
                <small className="muted qwhy">Goal {target} · {QT.why[q.type]}{planned(q.type) > 0 ? ` · 📅 ${planned(q.type)} on your plan` : ''}</small>
                <div className={`bar ${done ? 'done' : ''}`}><i style={{ width: `${Math.min(100, (n / target) * 100)}%` }} /></div>
              </div>
            );
          })}
          <p className="muted small">Goals adapt every Monday: hit last week's goal and it goes up by 1; do nothing and it eases down.</p>
        </Card>

        <Card>
          <h2 className="px h2px pink">SIDE QUESTS</h2>
          {shown.map((a) => (
            <div key={a.t} role="button" tabIndex={0} className={'action' + (a.over ? ' overdue' : '')} onClick={() => go(a.to, a.prm)} onKeyDown={(ev) => { if (ev.key === 'Enter') go(a.to, a.prm); }}>
              <span className="ic">{a.ic}</span><span style={{ flex: 1 }}>{a.over && <em className="duetag">PAST DUE</em>}<b>{a.t}</b><small>{a.d}{a.name && planFor(a) ? ` · 📅 planned ${new Date(planFor(a).date + 'T00:00').toLocaleDateString('en-US', { weekday: 'short' })}` : ''}</small></span>
              {a.over && <span className="xpchip neg" title={a.pen ? 'Already deducted' : 'Will be deducted'}>{a.pen ? '−5 Sparks ⚡' : 'costs 5 Sparks ⚡'}</span>}
              {a.over && <span className="xpchip" title="Late = half Sparks ⚡, plus the deduction is refunded">+{Math.round(a.xp * 0.5)} Sparks ⚡</span>}
              <span className="go px">GO</span>
              {canSnooze(s, a.key, a.over) && <button className="snz" onClick={(ev) => { ev.stopPropagation(); snoozeQuest(a.key, a.over); }} title={a.over ? 'Delays the Sparks ⚡ penalty by 2 days (max twice)' : 'Hide for a few days; it comes back later'}>💤 {snoozeDays(s, a.key, a.over)}d</button>}
            </div>
          ))}
          {shown.length === 0 && <p className="muted">You're on top of everything. Keep the streak alive! 🔥</p>}
          {snoozedN > 0 && <p className="muted small">💤 {snoozedN} snoozed · <button className="linkbtn" onClick={wakeAll}>wake all</button></p>}
        </Card>
      </div>

      <PlanCalendar snapshot={snapshot} />
    </>
  );
}
