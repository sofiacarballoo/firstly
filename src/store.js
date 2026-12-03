import { useSyncExternalStore } from 'react';

export const uid = () => Math.random().toString(36).slice(2, 10);
export const daysAgo = (n) => new Date(Date.now() - n * 864e5).toISOString();
export const daysSince = (iso) => Math.floor((Date.now() - new Date(iso).getTime()) / 864e5);
export const dayKey = (iso) => new Date(iso).toLocaleDateString('en-CA');

const blankProfile = () => ({
  name: '', photo: '', avatar: '', avatarBg: '', school: '', major: '', level: '', gradMonth: '', gradYear: '', gradDate: '',
  targetRoles: [], industries: [], interests: [], skills: [], goals: [], timeline: '', location: [], bio: '',
});
const blank = () => ({
  onboarded: false, profile: blankProfile(), resume: '',
  jobs: [], stories: [], contacts: [], events: [], posts: [], plan: null, calendar: [], toured: false, analytics: [], feedback: [], resumeScore: null, badgeLog: null, snooze: {},
});
const toList = (v) => Array.isArray(v) ? v : String(v || '').split(',').map((x) => x.trim()).filter(Boolean);
// Older saved profiles stored these as comma-separated text; turn them into tag lists.
export const normProfile = (p = {}) => {
  const o = { ...blankProfile(), ...p };
  ['targetRoles', 'industries', 'interests', 'skills', 'goals', 'location'].forEach((k) => { o[k] = toList(o[k]); });
  if (!o.gradDate && (o.gradMonth || o.gradYear)) o.gradDate = [o.gradMonth, o.gradYear].filter(Boolean).join(' ');
  return o;
};
const clean = (d) => ({ ...blank(), ...d, profile: normProfile(d?.profile) });

// _ready: finished checking the login. _user: who is signed in (null = show the sign-in screen).
let state = { ...blank(), _ready: false, _user: null };
const listeners = new Set();
const cacheKey = () => `firstly.v2.${state._user?.id || 'anon'}`;
let timer;
const strip = () => { const { _ready, _user, ...rest } = state; return rest; };
const toServer = () => {
  if (!state._user) return;
  clearTimeout(timer);
  timer = setTimeout(async () => {
    try {
      const r = await fetch('/api/data', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(strip()) });
      if (r.status === 401) signedOut();
    } catch {}
  }, 400);
};
const emit = () => {
  if (state._user) { try { localStorage.setItem(cacheKey(), JSON.stringify(strip())); } catch {} }
  toServer(); listeners.forEach((l) => l());
};
const notify = () => listeners.forEach((l) => l());

// The server's copy is the source of truth; this browser keeps a fast local cache.
async function loadUser(user) {
  let local = {};
  try { local = JSON.parse(localStorage.getItem(`firstly.v2.${user.id}`) || '{}'); } catch {}
  state = { ...clean(local), _ready: true, _user: user };
  notify();
  try {
    const r = await fetch('/api/data');
    if (r.status === 401) return signedOut();
    const d = await r.json();
    if (d && d.onboarded) state = { ...clean(d), _ready: true, _user: user };
    else if (state.onboarded) toServer();
  } catch {}
  notify();
}
export const signedIn = (user, fresh) => {
  if (fresh) { state = { ...blank(), profile: { ...blankProfile(), name: user.name || '' }, _ready: true, _user: user }; notify(); return Promise.resolve(); }
  return loadUser(user);
};
export function signedOut() {
  clearTimeout(timer);
  state = { ...blank(), _ready: true, _user: null };
  notify();
}
// On page load: ask the server whether the browser's cookie still counts as signed in (7 days since last visit).
export async function boot() {
  try {
    const d = await (await fetch('/api/me')).json();
    if (d.user) return loadUser(d.user);
  } catch {}
  state = { ...blank(), _ready: true, _user: null }; notify();
}
if (typeof window !== 'undefined') window.addEventListener('firstly:unauth', signedOut);

export const useStore = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => state, () => state);
export const getState = () => state;
// Lightweight product analytics, stored with the user's own data (no third party).
export const track = (n, p = {}) => { if (!state._user) return; update((s) => ({ analytics: [...(s.analytics || []).slice(-399), { n, ts: new Date().toISOString(), ...p }] })); };
export const rate = (feature, up) => update((s) => ({ feedback: [...(s.feedback || []).slice(-199), { feature, up, ts: new Date().toISOString() }] }));
export const exportData = () => strip();
export const update = (patch) => { state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) }; emit(); };
// ---------- Sparks & levels ----------
export const XP = { apply: 30, outreach: 20, story: 40, practice: 25, post: 20, resume: 15, task: 10, followup: 15, interview: 60, offer: 150 };
export const LEVELS = [
  { n: 1, at: 0, name: 'Beginner' }, { n: 2, at: 100, name: 'Learner' }, { n: 3, at: 250, name: 'Contender' },
  { n: 4, at: 450, name: 'Interview Ready' }, { n: 5, at: 700, name: 'Standout' }, { n: 6, at: 1000, name: 'Hired!' },
];
export const PENALTY = { missed: 5, lateShare: 0.5, dailyCap: 15 };
// Events carry their own xp when it is not the standard amount (late = half, missed = negative, refund = positive). Sparks never drops below 0.
export const evXp = (e) => (typeof e.xp === 'number' ? e.xp : (XP[e.type] || 0));
export const xpOf = (events) => Math.max(0, events.reduce((a, e) => a + evXp(e), 0));
export function levelInfo(xp) {
  let i = 0; LEVELS.forEach((l, j) => { if (xp >= l.at) i = j; });
  const cur = LEVELS[i], next = LEVELS[i + 1];
  return { level: cur.n, name: cur.name, xp, next: next?.name, toNext: next ? next.at - xp : 0, pct: next ? Math.round(((xp - cur.at) / (next.at - cur.at)) * 100) : 100 };
}
export function logEvent(type, opts = {}) {
  const before = levelInfo(xpOf(state.events));
  const xp = typeof opts.xp === 'number' ? opts.xp : (XP[type] || 0);
  update((s) => ({ events: [...s.events, { type, ts: new Date().toISOString(), ...(typeof opts.xp === 'number' ? { xp } : {}), ...(opts.late ? { late: true } : {}) }] }));
  const after = levelInfo(xpOf(state.events));
  try { window.dispatchEvent(new CustomEvent('firstly:xp', { detail: { xp, late: !!opts.late, hired: type === 'hired', levelUp: after.level > before.level ? after : null } })); } catch {}
}
// "I'm hired!" jumps Sparks to 1,000 (max level) with one special event. Undo removes that event, so Sparks goes back to what it was.
export const hiredEvent = (events) => events.find((e) => e.type === 'hired');
export function hire() {
  const xp = xpOf(state.events); if (hiredEvent(state.events) || xp >= 1000) return false;
  logEvent('hired', { xp: 1000 - xp }); return true;
}
export const unhire = () => update((s) => ({ events: s.events.filter((e) => e.type !== 'hired') }));
// Planned tasks from the last 7 days that were not done cost a little Sparks (once each, capped per day). Completing one late refunds the penalty and earns half Sparks.
// ---- Calendar <-> side quest links -------------------------------------------------------------
// A planned task is "linked" to a side quest when it names the company (follow-up) or the person (reach-out).
const ACT = /(follow|nudge|check in|email|reach|message|ping|call|coffee|thank|connect|catch up|contact|linkedin)/i;
const hit = (title, name) => {
  const t = String(title || '').toLowerCase(), n = String(name || '').toLowerCase().trim();
  if (!n) return false;
  if (t.includes(n)) return true;
  return n.split(/[\s,.()]+/).filter((w) => w.length >= 4 && !['dr', 'prof', 'inc', 'llc', 'corp'].includes(w)).some((w) => t.includes(w));
};
export function matchQuest(e, s = state) {
  if (!e || !ACT.test(e.title || '')) return null;
  const j = s.jobs.find((j) => j.status === 'Applied' && !j.followedUp && hit(e.title, j.company));
  if (j) return { t: 'job', id: j.id, name: j.company };
  const c = s.contacts.find((c) => hit(e.title, c.name));
  if (c) return { t: 'contact', id: c.id, name: c.name };
  return null;
}
// When a side quest is finished anywhere, tick the matching planned tasks too (no extra Sparks).
export function resolveLinked(t, id) {
  update((s) => ({ calendar: s.calendar.map((e) => { const m = !e.done && matchQuest(e, s); return m && m.t === t && m.id === id ? { ...e, done: true, xpGiven: true } : e; }) }));
}
// When a planned task that matches a side quest is finished, finish the side quest.
export function completeQuestFor(e) {
  const m = matchQuest(e); if (!m) return null;
  if (m.t === 'job') update((s) => ({ jobs: s.jobs.map((j) => (j.id === m.id ? { ...j, followedUp: true } : j)) }));
  else update((s) => ({ contacts: s.contacts.map((c) => (c.id === m.id ? { ...c, lastContact: new Date().toISOString() } : c)) }));
  return m;
}
// ---- Snooze: hide a side quest for a while. Suggestions back off each time (3 -> 7 -> 14 days).
// Past-due items can be snoozed twice, 2 days each: it delays the Sparks penalty but never cancels one already taken.
export const isSnoozed = (s, key) => { const z = (s.snooze || {})[key]; return !!z && new Date(z.until) > new Date(); };
export const canSnooze = (s, key, overdue) => !overdue || ((s.snooze || {})[key]?.n || 0) < 2;
export const snoozeDays = (s, key, overdue) => (overdue ? 2 : [3, 7, 14][Math.min(2, (s.snooze || {})[key]?.n || 0)]);
export function snoozeQuest(key, overdue) {
  update((s) => { const n = ((s.snooze || {})[key]?.n || 0) + 1; return { snooze: { ...(s.snooze || {}), [key]: { n, until: new Date(Date.now() + (overdue ? 2 : [3, 7, 14][Math.min(2, n - 1)]) * 864e5).toISOString() } } }; });
}
export const wakeAll = () => update((s) => ({ snooze: Object.fromEntries(Object.entries(s.snooze || {}).map(([k, z]) => [k, { ...z, until: new Date(0).toISOString() }])) }));
export function settleMissed() {
  if (hiredEvent(state.events)) return; // no penalties while celebrating
  const ymd = (d) => d.toLocaleDateString('en-CA');
  const today = ymd(new Date()), from = ymd(new Date(Date.now() - 7 * 864e5));
  const ts = new Date().toISOString();
  const evs = [];
  // 1) planned calendar tasks from the last 7 days that were not done
  const late = state.calendar.filter((e) => e.date >= from && e.date < today && !e.done && !e.penalized);
  const perDay = {};
  state.calendar.filter((e) => e.penalized).forEach((e) => { perDay[e.date] = (perDay[e.date] || 0) + PENALTY.missed; });
  const calIds = [];
  const lateSideIds = new Set();
  late.forEach((e) => {
    const m = matchQuest(e);
    if (m) { const o = m.t === 'job' ? state.jobs.find((j) => j.id === m.id) : state.contacts.find((c) => c.id === m.id); if (o && (o.penalized || (m.t === 'contact' && o.penalizedFor === o.lastContact))) return; lateSideIds.add(m.id); }
    perDay[e.date] = perDay[e.date] || 0;
    if (perDay[e.date] + PENALTY.missed > PENALTY.dailyCap) return;
    perDay[e.date] += PENALTY.missed; calIds.push(e.id);
    evs.push({ type: 'missed', ts, xp: -PENALTY.missed, ref: e.id });
  });
  // 2) side quests: follow-ups and relationships that are past due (cost once each, at most 15 Sparks per day in total)
  const lostToday = state.events.filter((e) => e.type === 'missed' && ymd(new Date(e.ts)) === today && e.side).reduce((a, e) => a - e.xp, 0);
  let budget = PENALTY.dailyCap - lostToday;
  const jobIds = [], conIds = [];
  state.jobs.filter((j) => j.status === 'Applied' && j.appliedAt && !j.followedUp && daysSinceIso(j.appliedAt) > 7 && !j.penalized && !lateSideIds.has(j.id) && !isSnoozed(state, 'job:' + j.id)).forEach((j) => {
    if (budget < PENALTY.missed) return; budget -= PENALTY.missed; jobIds.push(j.id);
    evs.push({ type: 'missed', ts, xp: -PENALTY.missed, ref: j.id, side: true });
  });
  state.contacts.filter((c) => c.lastContact && daysSinceIso(c.lastContact) > (c.cadenceDays || 30) && c.penalizedFor !== c.lastContact && !lateSideIds.has(c.id) && !isSnoozed(state, 'contact:' + c.id)).forEach((c) => {
    if (budget < PENALTY.missed) return; budget -= PENALTY.missed; conIds.push(c.id);
    evs.push({ type: 'missed', ts, xp: -PENALTY.missed, ref: c.id, side: true });
  });
  if (!evs.length) return;
  update((s) => ({
    calendar: s.calendar.map((e) => (calIds.includes(e.id) ? { ...e, penalized: true } : e)),
    jobs: s.jobs.map((j) => (jobIds.includes(j.id) ? { ...j, penalized: true } : j)),
    contacts: s.contacts.map((c) => (conIds.includes(c.id) ? { ...c, penalizedFor: c.lastContact } : c)),
    events: [...s.events, ...evs],
  }));
  try { window.dispatchEvent(new CustomEvent('firstly:xp', { detail: { xp: -evs.length * PENALTY.missed, missed: evs.length } })); } catch {}
}
const daysSinceIso = (iso) => Math.floor((Date.now() - new Date(iso).getTime()) / 864e5);
// Complete something that may be past due: on time = full XP; late = half Sparks and the penalty is refunded.
export function reward(type, { overdue = false, penalized = false } = {}) {
  if (!overdue) return logEvent(type);
  if (penalized) logEvent('refund', { xp: PENALTY.missed });
  logEvent(type, { xp: Math.round((XP[type] || 0) * PENALTY.lateShare), late: true });
}
// Start progress over (Sparks, level, streak, badges, weekly quests, plan, snoozes, STAR stories, network garden, job board) but keep the profile and resume.
export const resetProgress = () => {
  update((s) => ({
    events: [], badgeLog: null, snooze: {}, plan: null, calendar: [], stories: [],
    jobs: [],
    contacts: [],
  }));
};
export const resetAll = () => { state = { ...blank(), _ready: true, _user: state._user }; emit(); };

// ---------- derived helpers ----------
export function weekStart() {
  const d = new Date(); d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // Monday
  return d;
}
// Adaptive weekly quests: each target is set from LAST week's results (fixed for the whole week).
// Hit the goal -> +1 next week; did nothing -> -1; otherwise unchanged. Brand-new users start at the base.
export const QUEST_BASE = { apply: 3, outreach: 3, story: 1, practice: 2, post: 1 };
const QUEST_RANGE = { apply: [2, 6], outreach: [2, 5], story: [1, 2], practice: [1, 4], post: [1, 2] };
export function questTargets(events) {
  const end = weekStart(), start = new Date(end); start.setDate(start.getDate() - 7);
  const hasHistory = events.some((e) => new Date(e.ts) < end && e.type !== 'missed' && e.type !== 'refund' && e.type !== 'hired');
  const out = {}, why = {};
  Object.keys(QUEST_BASE).forEach((t) => {
    const base = QUEST_BASE[t], [lo, hi] = QUEST_RANGE[t];
    const prev = events.filter((e) => e.type === t && new Date(e.ts) >= start && new Date(e.ts) < end).length;
    let g = base, w = 'starting target';
    if (hasHistory) {
      if (prev >= base) { g = base + 1; w = `you did ${prev} last week, so +1`; }
      else if (prev === 0) { g = Math.max(lo, base - 1); w = 'nothing last week, easing the goal'; }
      else { g = base; w = `you did ${prev} last week`; }
    }
    out[t] = Math.max(lo, Math.min(hi, g)); why[t] = w;
  });
  return { targets: out, why };
}
export const weekCount = (events, type) => events.filter((e) => e.type === type && new Date(e.ts) >= weekStart()).length;

export function streak(events) {
  const days = new Set(events.filter((e) => e.type !== 'missed' && e.type !== 'refund' && e.type !== 'hired').map((e) => dayKey(e.ts)));
  let n = 0; const d = new Date();
  if (!days.has(dayKey(d.toISOString()))) d.setDate(d.getDate() - 1); // allow "not yet today"
  while (days.has(dayKey(d.toISOString()))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

export const health = (c) => {
  const since = daysSince(c.lastContact);
  const ratio = since / (c.cadenceDays || 30);
  return { since, ratio, state: ratio <= 0.6 ? 'thriving' : ratio <= 1 ? 'ok' : 'wilting' };
};

// ---------- demo persona ----------
export function loadDemo() {
  const ev = [];
  const add = (t, d) => ev.push({ type: t, ts: daysAgo(d) });
  { // last week's results (fixed relative to Monday) so the adaptive quest targets have history to show
    const ws = weekStart().getTime(); const lw = (t, k) => ev.push({ type: t, ts: new Date(ws - k * 864e5 + 12 * 36e5).toISOString() });
    [1, 2, 4].forEach((k) => lw('apply', k)); [1, 2, 3, 5].forEach((k) => lw('outreach', k)); lw('story', 3); lw('practice', 2);
  }
  [0, 1, 2, 3, 4, 6].forEach((d) => add('outreach', d));
  [0, 2, 5].forEach((d) => add('apply', d));
  add('story', 1); add('story', 3); add('practice', 1); add('resume', 2); add('post', 4);
  const stories = [
    {
      id: uid(), title: 'Fixed the club\'s broken signup process', tags: ['Problem solving', 'Initiative', 'Leadership'],
      raw: 'I was treasurer of the Analytics Club. Signups were on paper and Google Forms and we lost track of members. I built a dashboard in Sheets + a simple form, trained the officers, and signups went from 40 to 110 in a semester.',
      star: {
        situation: 'As treasurer of the Analytics Club, I saw we were losing track of new members because signups were split between paper sheets and three different Google Forms.',
        task: 'I took ownership of fixing it before fall recruitment so we could follow up with every interested student.',
        action: 'I consolidated everything into one form feeding a live Sheets dashboard, set up automatic welcome emails, and ran a 20-minute training so every officer could use it.',
        result: 'Signups grew from 40 to 110 in one semester, follow-up time dropped from a week to same-day, and the process was adopted by two other clubs.',
      },
      short: 'As treasurer of our Analytics Club, member signups were scattered across paper and three forms. I built one form feeding a live dashboard and trained the officers. Signups went from 40 to 110 in a semester, and two other clubs copied the setup.',
      long: '', followUps: ['Why did you choose Sheets over a dedicated tool?', 'How did you get officers to adopt it?'], weak: [],
    },
    {
      id: uid(), title: 'Group project teammate went silent', tags: ['Teamwork', 'Conflict', 'Communication'],
      raw: 'In my capstone one teammate stopped responding two weeks before the deadline. I messaged them privately, found out they were overwhelmed, split the work and we finished on time and got an A.',
      star: {
        situation: 'Two weeks before our capstone deadline, one of four teammates stopped responding and a quarter of the analysis was unfinished.',
        task: 'As the project coordinator I needed to keep us on schedule without damaging the team relationship.',
        action: 'I reached out privately instead of calling them out in the group chat, learned they were overwhelmed with a family issue, re-scoped their piece to something smaller, and redistributed the rest with clear owners and mini-deadlines.',
        result: 'We submitted on time, earned an A, and the teammate later thanked me for handling it with empathy.',
      },
      short: '', long: '', followUps: ['What would you do differently?'], weak: ['Add a number: how much work was redistributed?'],
    },
  ];
  state = {
    ...blank(), _ready: true, _user: state._user, onboarded: true, demo: true,
    profile: normProfile({
      name: 'Jane Doe', school: 'University of Texas at Austin', major: 'Business Analytics', level: 'One internship or part-time job',
      gradMonth: 'May', gradYear: '2027', timeline: 'Already applying', location: ['Austin, TX', 'Remote'],
      targetRoles: ['Data Analyst', 'Business Analyst', 'Product Analyst'], industries: ['Technology', 'Consumer goods (CPG)', 'Healthcare'],
      interests: ['Data storytelling', 'Sports analytics'], goals: ['Land my first full-time job', 'Grow my professional network'],
      skills: ['SQL', 'Python', 'Tableau', 'Excel', 'A/B testing', 'Stakeholder communication'],
      bio: 'Analytics student who likes turning messy data into decisions. Treasurer of Analytics Club, interned at a local nonprofit doing reporting.',
    }),
    resume: `JANE DOE | Austin, TX | jane.doe@email.com | linkedin.com/in/janedoe

EDUCATION
State University — B.S. Business Analytics, GPA 3.7 (Expected May 2027)
Relevant coursework: Database Management, Statistics, Data Visualization, Machine Learning

EXPERIENCE
Data Intern, Austin Community Foodbank (Summer 2026)
- Worked on reports for the operations team
- Helped clean data in Excel
- Made some dashboards in Tableau for leadership

Treasurer, Analytics Club (2025 - Present)
- Responsible for club finances and budget
- Created a system for member signups
- Organized events for members

PROJECTS
Customer Churn Model — Python, scikit-learn
- Built a model to predict customer churn using a Kaggle dataset
- Used logistic regression and random forest

SKILLS
SQL, Python, Tableau, Excel, Power BI`,
    jobs: [
      { id: uid(), company: 'Dell Technologies', title: 'Business Data Analyst (New Grad)', status: 'Applied', url: '', notes: 'Referral possible via Rodrigo', addedAt: daysAgo(9), appliedAt: daysAgo(9),
        jd: 'Business Data Analyst. Partner with commercial teams to build reporting and dashboards. Requirements: SQL, Tableau or Power BI, strong communication, ability to translate data into recommendations for non-technical stakeholders. Nice to have: Python, experimentation.' },
      { id: uid(), company: 'Spotify', title: 'Product Analyst, Early Career', status: 'Interview', url: '', notes: 'Phone screen Thursday', addedAt: daysAgo(14), appliedAt: daysAgo(12),
        jd: 'Product Analyst. Work with product managers to define metrics, analyze A/B tests and user behavior. Requirements: SQL, statistics, A/B testing, storytelling with data. Python or R preferred.' },
      { id: uid(), company: 'HEB Digital', title: 'Analytics Associate', status: 'Saved', url: '', notes: '', addedAt: daysAgo(2), jd: 'Analytics Associate on the e-commerce team. SQL, Excel, dashboarding, retail analytics interest.' },
      { id: uid(), company: 'Indeed', title: 'Associate Data Analyst', status: 'Applied', url: '', notes: '', addedAt: daysAgo(8), appliedAt: daysAgo(8), jd: 'Associate Data Analyst. SQL, Looker or Tableau, experimentation, clear writing.' },
    ],
    stories,
    contacts: [
      { id: uid(), name: 'Rodrigo Alvarez', role: 'Director of Analytics', company: 'Dell Technologies', how: 'Met at the campus career fair', lastContact: daysAgo(4), cadenceDays: 30, notes: 'Offered to refer me. Loves cycling.' },
      { id: uid(), name: 'Priya Nair', role: 'Product Analyst', company: 'Spotify', how: 'Alumna — cold message on LinkedIn', lastContact: daysAgo(12), cadenceDays: 21, notes: 'Did a 20-min coffee chat. Said SQL window functions come up a lot.' },
      { id: uid(), name: 'Dr. Okafor', role: 'Professor, Statistics', company: 'State University', how: 'Capstone advisor', lastContact: daysAgo(48), cadenceDays: 45, notes: 'Willing to write a recommendation.' },
      { id: uid(), name: 'Jordan Lee', role: 'Senior Data Analyst', company: 'Indeed', how: 'Alumni panel', lastContact: daysAgo(40), cadenceDays: 21, notes: 'Mentioned they are hiring in the spring.' },
      { id: uid(), name: 'Sam Torres', role: 'Recruiter', company: 'HEB Digital', how: 'Career fair', lastContact: daysAgo(2), cadenceDays: 14, notes: '' },
    ],
    events: ev, posts: [],
  };
  emit();
}
