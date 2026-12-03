import { useState, useEffect, useRef } from 'react';
import { useStore, health, boot, xpOf, levelInfo, track, update } from './store.js';
import { syncBadges } from './badges.js';
import { Avatar } from './pickers.jsx';
import { Reminders } from './Calendar.jsx';
import Tour from './Tour.jsx';
import Auth from './pages/Auth.jsx';
import Onboarding from './pages/Onboarding.jsx';
import Home from './pages/Home.jsx';
import Jobs from './pages/Jobs.jsx';
import Resume from './pages/Resume.jsx';
import Stories from './pages/Stories.jsx';
import Practice from './pages/Practice.jsx';
import Network from './pages/Network.jsx';
import Posts from './pages/Posts.jsx';
import Profile from './pages/Profile.jsx';
import Insights from './pages/Insights.jsx';

export const NAME = 'Firstly';

const PAGES = [
  { id: 'home', label: 'Home', ic: '🏠', C: Home },
  { id: 'jobs', label: 'Job Tracker', short: 'Jobs', ic: '🎯', C: Jobs },
  { id: 'resume', label: 'Resume Lab', short: 'Resume', ic: '📄', C: Resume },
  { id: 'stories', label: 'STAR Stories', short: 'STAR', ic: '⭐', C: Stories },
  { id: 'practice', label: 'Interview Practice', short: 'Practice', ic: '🎤', C: Practice },
  { id: 'network', label: 'Network Garden', short: 'Network', ic: '🌱', C: Network },
  { id: 'posts', label: 'LinkedIn Studio', short: 'LinkedIn', ic: '✍️', C: Posts },
  { id: 'insights', label: 'Insights', short: 'Insights', ic: '📊', C: Insights },
  { id: 'profile', label: 'My Profile', short: 'Me', ic: '👤', C: Profile },
];

const COLORS = ['#2EE6A6', '#FFD93D', '#FF4D9D', '#35C8F5', '#7B4DFF'];
function confetti(n = 36) {
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i');
    p.className = 'confetti';
    p.style.cssText = `left:${40 + Math.random() * 20}vw;background:${COLORS[i % COLORS.length]};--dx:${(Math.random() - 0.5) * 70}vw;--dy:${-30 - Math.random() * 40}vh;--r:${Math.random() * 720 - 360}deg;animation-delay:${Math.random() * 0.12}s`;
    document.body.appendChild(p);
    setTimeout(() => p.remove(), 1700);
  }
}

function Fx() {
  const [toast, setToast] = useState(null);
  useEffect(() => {
    let t;
    const on = (e) => {
      const { xp, levelUp, late, missed, badge, hired } = e.detail;
      setToast({ xp, levelUp, late, missed, badge, hired, id: Math.random() });
      if (badge) confetti(45); else if (xp > 0) confetti(levelUp ? (levelUp.level >= 6 ? 220 : 90) : late ? 10 : 28);
      clearTimeout(t); t = setTimeout(() => setToast(null), hired ? 5200 : levelUp ? 3600 : badge ? 2100 : xp < 0 ? 3200 : 1800);
    };
    window.addEventListener('firstly:xp', on);
    return () => window.removeEventListener('firstly:xp', on);
  }, []);
  if (!toast) return null;
  if (toast.badge) return <div className="toast badgeup" key={toast.id}><span className="px">BADGE UNLOCKED</span><b>{toast.badge.ic} {toast.badge.name}</b><small>{toast.badge.weekly ? 'Weekly badge' : toast.badge.d}</small></div>;
  if (toast.hired) return <div className="toast levelup" key={toast.id}><div className="px">🎉 HIRED! 🥳</div><b>Congratulations, you got hired! 🎊🚀</b></div>;
  return toast.levelUp
    ? <div className="toast levelup" key={toast.id}><div className="px">LEVEL UP!</div><b>Level {toast.levelUp.level}: {toast.levelUp.name}</b><span>+{toast.xp} Sparks ⚡</span></div>
    : toast.xp < 0
      ? <div className="toast neg" key={toast.id}><span className="px">{toast.xp} Sparks ⚡</span><small>{toast.missed} planned task{toast.missed > 1 ? 's' : ''} missed. Finish late for half Sparks ⚡.</small></div>
      : <div className="toast" key={toast.id}><span className="px">+{toast.xp} Sparks ⚡</span>{toast.late && <small>Late, so half Sparks ⚡</small>}</div>;
}

export default function App() {
  const s = useStore();
  const [page, setPage] = useState(() => localStorage.getItem('firstly.page') || 'home');
  const [params, setParams] = useState({});
  const go = (p, prm = {}) => { track('view', { page: p }); setPage(p); setParams(prm); localStorage.setItem('firstly.page', p); document.querySelector('.main')?.scrollTo(0, 0); };
  useEffect(() => { boot(); }, []);
  useEffect(() => {
    if (!s._ready || !s._user || !s.onboarded) return;
    const r = syncBadges(s);
    if (!r.changed) return;
    update({ badgeLog: r.log });
    r.fresh.forEach((b, i) => setTimeout(() => { try { window.dispatchEvent(new CustomEvent('firstly:xp', { detail: { xp: 0, badge: b } })); } catch {} }, i * 2200));
  }, [s]);
  const wasOn = useRef(s.onboarded);
  useEffect(() => { if (!wasOn.current && s.onboarded) go('home'); wasOn.current = s.onboarded; }, [s.onboarded]);

  if (!s._ready) return null;
  if (!s._user) return <Auth />;
  if (!s.onboarded) return <Onboarding />;

  const wilting = s.contacts.filter((c) => health(c).state === 'wilting').length;
  const badge = (id) => (id === 'network' && wilting ? wilting : 0);
  const Page = (PAGES.find((p) => p.id === page) || PAGES[0]).C;
  const L = levelInfo(xpOf(s.events));

  return (
    <div className="app">
      <aside className="side">
        <div className="brand px">FIRSTLY</div>
        <div className={`player ${page === 'profile' ? 'on' : ''}`} role="button" tabIndex={0} title="Open your profile" onClick={() => go('profile')} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go('profile'); } }}>
          <div className="row" style={{ gap: 10, flexWrap: 'nowrap' }}>
            <Avatar profile={s.profile} size={40} />
            <div style={{ minWidth: 0 }}><b>{s.profile.name || 'You'}</b><div className="px lvl">LVL {L.level} · {L.name}</div></div>
          </div>
          <div className="xpbar sm"><i style={{ width: `${L.pct}%` }} /></div>
          <small>{L.xp} Sparks ⚡{L.next ? ` · ${L.toNext} to ${L.next}` : ' · max level'}</small>
          <span className="editlink">View &amp; edit profile ›</span>
        </div>
        {PAGES.filter((p) => p.id !== 'profile').map((p) => (
          <button key={p.id} className={`nav ${page === p.id ? 'on' : ''}`} onClick={() => go(p.id)}>
            <span className="ic">{p.ic}</span>{p.label}{badge(p.id) > 0 && <span className="badge">{badge(p.id)}</span>}
          </button>
        ))}
      </aside>
      <main className="main"><div className="page" key={page}><Page go={go} params={params} /></div></main>
      <nav className="tabbar">
        {PAGES.map((p) => (
          <button key={p.id} className={page === p.id ? 'on' : ''} onClick={() => go(p.id)}>
            <span className="ic">{p.ic}</span>{p.short || p.label}{badge(p.id) > 0 && <span className="dot">{badge(p.id)}</span>}
          </button>
        ))}
      </nav>
      <Fx />
      <Reminders />
      {!s.toured && !s.demo && <Tour />}
    </div>
  );
}
