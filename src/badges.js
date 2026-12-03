import { streak, health, weekCount, weekStart, xpOf, levelInfo, questTargets } from './store.js';

// Weekly quests (also shown on Home).
export const QUESTS = [
  { type: 'apply', label: 'Apply to jobs', target: 3, ic: '🎯' },
  { type: 'outreach', label: 'Reach out to people', target: 3, ic: '🌱' },
  { type: 'story', label: 'Build a STAR story', target: 1, ic: '⭐' },
  { type: 'practice', label: 'Practice interview answers', target: 2, ic: '🎤' },
  { type: 'post', label: 'Post on LinkedIn', target: 1, ic: '✍️' },
];

const ymd = (d) => d.toLocaleDateString('en-CA');
export const weekKey = () => ymd(weekStart());
const weekRange = () => { const a = weekStart(), b = new Date(a); b.setDate(b.getDate() + 6); return [ymd(a), ymd(b)]; };
const real = (e) => e.type !== 'missed' && e.type !== 'refund' && e.type !== 'hired';
const cnt = (s, t) => s.events.filter((e) => e.type === t).length;
const thisWeekDays = (s) => new Set(s.events.filter((e) => real(e) && new Date(e.ts) >= weekStart()).map((e) => ymd(new Date(e.ts)))).size;

// 21 badges you keep once earned, plus 4 weekly badges that reset every Monday.
export const BADGES = [
  { id: 'profile', ic: '🪪', name: 'Profile Pro', d: 'Finish your profile', ok: (s) => !!(s.profile.name && s.profile.school && s.profile.targetRoles?.length) },
  { id: 'resume', ic: '📄', name: 'Resume Ready', d: 'Add your resume', ok: (s) => (s.resume || '').trim().length > 50 },
  { id: 'resume80', ic: '💎', name: 'Resume Pro', d: 'Score 80+ in Resume Lab', ok: (s) => (s.resumeScore || 0) >= 80 },
  { id: 'apply1', ic: '🎯', name: 'First Apply', d: 'Submit your first application', ok: (s) => cnt(s, 'apply') >= 1 },
  { id: 'apply10', ic: '🚀', name: 'Application Machine', d: 'Apply to 10 jobs', ok: (s) => cnt(s, 'apply') >= 10 },
  { id: 'interview', ic: '🎤', name: 'Interview Magnet', d: 'Land an interview', ok: (s) => s.jobs.some((j) => j.status === 'Interview' || j.status === 'Offer') },
  { id: 'offer', ic: '🏆', name: 'Offer Magnet', d: 'Get an offer', ok: (s) => s.jobs.some((j) => j.status === 'Offer') },
  { id: 'story2', ic: '⭐', name: 'Story Teller', d: 'Build 2 STAR stories', ok: (s) => s.stories.length >= 2 },
  { id: 'story5', ic: '📚', name: 'Story Bank', d: 'Build 5 STAR stories', ok: (s) => s.stories.length >= 5 },
  { id: 'practice3', ic: '🎙️', name: 'Mock Pro', d: 'Answer 3 practice questions', ok: (s) => cnt(s, 'practice') >= 3 },
  { id: 'practice10', ic: '🥋', name: 'Interview Ninja', d: 'Answer 10 practice questions', ok: (s) => cnt(s, 'practice') >= 10 },
  { id: 'net5', ic: '🤝', name: 'Networker', d: 'Add 5 contacts', ok: (s) => s.contacts.length >= 5 },
  { id: 'net10', ic: '🌻', name: 'Super Connector', d: 'Grow to 10 contacts', ok: (s) => s.contacts.length >= 10 },
  { id: 'reach10', ic: '☕', name: 'Coffee Chatter', d: 'Reach out 10 times', ok: (s) => cnt(s, 'outreach') >= 10 },
  { id: 'garden', ic: '🌿', name: 'Green Thumb', d: 'Keep 3+ contacts, none wilting', ok: (s) => s.contacts.length >= 3 && !s.contacts.some((c) => health(c).state === 'wilting') },
  { id: 'post1', ic: '✍️', name: 'LinkedIn Voice', d: 'Write your first post', ok: (s) => cnt(s, 'post') >= 1 },
  { id: 'post3', ic: '📣', name: 'Content Creator', d: 'Write 3 posts', ok: (s) => cnt(s, 'post') >= 3 },
  { id: 'plan', ic: '🗓️', name: 'Planner', d: 'Build your weekly plan', ok: (s) => !!s.plan || (s.calendar || []).length > 0 },
  { id: 'streak5', ic: '🔥', name: '5-Day Streak', d: 'Use the app 5 days in a row', ok: (s) => streak(s.events.filter(real)) >= 5 },
  { id: 'streak14', ic: '🌋', name: 'Unstoppable', d: 'Keep a 14-day streak', ok: (s) => streak(s.events.filter(real)) >= 14 },
  { id: 'level4', ic: '👑', name: 'Interview Ready', d: 'Reach Level 4', ok: (s) => levelInfo(xpOf(s.events)).level >= 4 },
  // Weekly badges: earned for this week only, then reset on Monday. Past wins are counted.
  { id: 'w_quests', weekly: true, ic: '🏅', name: 'Quest Master', d: 'Finish all 5 weekly quests', ok: (s) => { const T = questTargets(s.events).targets; return QUESTS.every((q) => weekCount(s.events, q.type) >= T[q.type]); } },
  { id: 'w_apply', weekly: true, ic: '📬', name: 'Application Sprint', d: 'Apply to 3+ jobs this week', ok: (s) => weekCount(s.events, 'apply') >= 3 },
  { id: 'w_plan', weekly: true, ic: '✅', name: 'Plan Finisher', d: 'Finish 80% of this week’s planned tasks (3+)', ok: (s) => { const [a, b] = weekRange(); const w = (s.calendar || []).filter((e) => e.date >= a && e.date <= b); return w.length >= 3 && w.filter((e) => e.done).length / w.length >= 0.8; } },
  { id: 'w_days', weekly: true, ic: '📅', name: 'Consistency', d: 'Take action on 5 different days this week', ok: (s) => thisWeekDays(s) >= 5 },
];

export const earnedNow = (s) => BADGES.filter((b) => { try { return b.ok(s); } catch { return false; } }).map((b) => b.id);
export const winsOf = (log, id) => Object.keys(log || {}).filter((k) => k.startsWith(`w:`) && k.endsWith(`:${id}`)).length;

// Updates the saved badge log. Lifetime badges are kept forever; weekly wins are logged per week.
export function syncBadges(s) {
  const now = earnedNow(s), log = { ...(s.badgeLog || {}) }, fresh = [];
  const first = s.badgeLog == null;
  now.forEach((id) => {
    const b = BADGES.find((x) => x.id === id);
    const key = b.weekly ? `w:${weekKey()}:${id}` : id;
    if (!log[key]) { log[key] = new Date().toISOString(); if (!first) fresh.push(b); }
  });
  const changed = first || Object.keys(log).length !== Object.keys(s.badgeLog || {}).length;
  return { changed, log, fresh };
}

// Badge categories: every badge in a category shares one color when earned.
export const CATS = {
  setup: { label: 'Setup', c: 'violet' }, apply: { label: 'Applying', c: 'pink' }, interview: { label: 'Interviews', c: 'cyan' },
  stories: { label: 'Stories', c: 'amber' }, network: { label: 'Network', c: 'mint' }, linkedin: { label: 'LinkedIn', c: 'blue' }, habits: { label: 'Habits', c: 'orange' },
};
const CAT_OF = { profile: 'setup', resume: 'setup', resume80: 'setup', apply1: 'apply', apply10: 'apply', w_apply: 'apply', interview: 'interview', offer: 'interview', practice3: 'interview', practice10: 'interview', level4: 'interview', story2: 'stories', story5: 'stories', net5: 'network', net10: 'network', reach10: 'network', garden: 'network', post1: 'linkedin', post3: 'linkedin', plan: 'habits', streak5: 'habits', streak14: 'habits', w_quests: 'habits', w_plan: 'habits', w_days: 'habits' };
BADGES.forEach((b) => { b.cat = CAT_OF[b.id]; });
