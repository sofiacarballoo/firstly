import { useState, useEffect } from 'react';
import { useStore, update, uid, logEvent, getState, XP, PENALTY, settleMissed, matchQuest, completeQuestFor } from './store.js';
import { QUESTS } from './badges.js';
import { weeklyPlan } from './ai.js';
import Rate from './Rate.jsx';
import { Btn, Card, Modal, useAI, Loading, ErrorBox, Out } from './ui.jsx';

const pad = (n) => String(n).padStart(2, '0');
export const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const KIND = { apply: '🎯', outreach: '🌱', story: '⭐', practice: '🎤', post: '✍️', resume: '📄', other: '📌' };
const REMIND = [['none', 'No reminder'], ['0', 'At the time'], ['15', '15 min before'], ['60', '1 hour before'], ['1440', '1 day before']];
const atTime = (e) => { const [h, m] = (e.time || '09:00').split(':').map(Number); const d = parse(e.date); d.setHours(h, m, 0, 0); return d; };
export const fmtTime = (t) => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`; };
const askNotify = () => { try { if (typeof Notification !== 'undefined' && Notification.permission === 'default') Notification.requestPermission(); } catch {} };

/* ---- .ics export: opens in Apple Calendar / Google Calendar with real alarms ---- */
const esc = (t) => String(t || '').replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');
const stamp = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
function downloadIcs(items, name = 'firstly-plan') {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Firstly//EN', 'CALSCALE:GREGORIAN'];
  const now = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  items.forEach((e) => {
    const st = atTime(e), en = new Date(st.getTime() + (e.minutes || 20) * 60000);
    L.push('BEGIN:VEVENT', `UID:${e.id}@firstly`, `DTSTAMP:${now}`, `DTSTART:${stamp(st)}`, `DTEND:${stamp(en)}`, `SUMMARY:${esc(`${KIND[e.kind] || ''} ${e.title}`)}`, `DESCRIPTION:${esc(e.why || 'From your Firstly game plan')}`);
    if (e.remind !== 'none') L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Firstly reminder', `TRIGGER:-PT${Number(e.remind) || 0}M`, 'END:VALARM');
    L.push('END:VEVENT');
  });
  L.push('END:VCALENDAR');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([L.join('\r\n')], { type: 'text/calendar' }));
  a.download = `${name}.ics`; document.body.appendChild(a); a.click(); a.remove();
}

/* ---- in-app reminders (popup while Firstly is open, plus a system notification if allowed) ---- */
export function Reminders() {
  const [due, setDue] = useState([]);
  useEffect(() => {
    const tick = () => {
      const now = Date.now();
      const fire = getState().calendar.filter((e) => !e.done && !e.notified && e.remind !== 'none' && atTime(e).getTime() - Number(e.remind) * 60000 <= now && atTime(e).getTime() + 6 * 36e5 > now);
      if (!fire.length) return;
      update((st) => ({ calendar: st.calendar.map((e) => (fire.some((f) => f.id === e.id) ? { ...e, notified: true } : e)) }));
      setDue((d) => [...d, ...fire]);
      fire.forEach((e) => { try { if (Notification.permission === 'granted') new Notification('Firstly reminder', { body: `${fmtTime(e.time)} · ${e.title}` }); } catch {} });
    };
    settleMissed(); tick(); const t = setInterval(() => { settleMissed(); tick(); }, 30000); return () => clearInterval(t);
  }, []);
  if (!due.length) return null;
  return (
    <div className="reminders">
      {due.map((e) => (
        <div key={e.id} className="remind"><span>⏰</span><div><b>{e.title}</b><small>{fmtTime(e.time)} today</small></div><button onClick={() => setDue((d) => d.filter((x) => x.id !== e.id))} aria-label="Dismiss">✕</button></div>
      ))}
    </div>
  );
}

const patchItem = (id, p) => update((s) => ({ calendar: s.calendar.map((e) => (e.id === id ? { ...e, ...p } : e)) }));
const mkItem = (date, x) => ({ id: uid(), date, time: x.time || '09:00', minutes: x.minutes || 20, title: x.title, why: x.why || '', kind: x.kind || 'other', remind: x.remind ?? '15', done: false });

// Tick a planned task. First completion earns Sparks (half if late, with the penalty refunded) and also finishes the side quest it matches.
export function toggleItem(e) {
  const first = !e.done && !e.xpGiven;
  const overdue = e.date < ymd(new Date());
  patchItem(e.id, { done: !e.done, ...(first ? { xpGiven: true } : {}) });
  if (first) {
    const m = matchQuest(e);
    const k = XP[e.kind] ? e.kind : m ? (m.t === 'job' ? 'followup' : 'outreach') : 'task';
    if (overdue) {
      if (e.penalized) logEvent('refund', { xp: PENALTY.missed });
      logEvent(k, { xp: Math.round(XP[k] * PENALTY.lateShare), late: true });
    } else logEvent(k);
    if (m) {
      const o = m.t === 'job' ? getState().jobs.find((j) => j.id === m.id) : getState().contacts.find((c) => c.id === m.id);
      if (o && (o.penalized || (m.t === 'contact' && o.penalizedFor === o.lastContact)) && !e.penalized) logEvent('refund', { xp: PENALTY.missed });
      completeQuestFor(e);
    }
  }
}

// Plain list of the tasks on the calendar (overdue from the last 7 days + next 7 days), with how each one connects to quests.
function Agenda() {
  const s = useStore();
  const td = ymd(new Date()), from = ymd(new Date(Date.now() - 7 * 864e5)), to = ymd(new Date(Date.now() + 6 * 864e5));
  const list = s.calendar.filter((e) => e.date >= from && e.date <= to && (e.date >= td || !e.done)).sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
  return (
    <div className="agenda">
      <h3 className="px h2px pink" style={{ marginTop: 18 }}>THIS WEEK'S TASKS</h3>
      {list.length === 0 && <p className="muted small">Nothing planned yet. Build your plan above and add the suggestions to see them here.</p>}
      {list.map((e) => {
        const m = matchQuest(e, s), q = QUESTS.find((x) => x.type === e.kind), late = e.date < td && !e.done;
        return (
          <div key={e.id} className={`cal-item agrow ${e.done ? 'done' : ''}`}>
            <input type="checkbox" checked={!!e.done} onChange={() => toggleItem(e)} aria-label="Done" />
            <div className="sug-body">
              <b>{e.title}</b>
              <div className="muted small">{late ? <span className="duetag" style={{ display: 'inline' }}>PAST DUE · </span> : null}{parse(e.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}{e.time ? ` · ${fmtTime(e.time)}` : ''}</div>
              <div className="agtags">
                {m && <span className="tag accent">{m.t === 'job' ? '📬' : '🌱'} Side quest: {m.name}</span>}
                {q && <span className="tag good">{q.ic} Counts toward weekly goal: {q.label}</span>}
                {!m && !q && <span className="tag">📌 Extra task +{XP.task} Sparks ⚡</span>}
              </div>
            </div>
            <span className="xpchip px">+{XP[e.kind] || (m ? (m.t === 'job' ? XP.followup : XP.outreach) : XP.task)} Sparks ⚡</span>
          </div>
        );
      })}
    </div>
  );
}

export function DayModal({ date, onClose }) {
  const s = useStore();
  const sug = (s.plan?.byDate?.[date] || []).filter((x) => x.status === 'new');
  const items = s.calendar.filter((e) => e.date === date).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  const [dr, setDr] = useState({});
  const get = (x) => ({ on: true, title: x.title, time: x.time, remind: '15', ...dr[x.id] });
  const set = (id, p) => setDr((d) => ({ ...d, [id]: { ...d[id], ...p } }));
  const [mine, setMine] = useState({ title: '', time: '09:00' });
  const d = parse(date);

  const markAdded = (ids) => update((st) => ({ plan: { ...st.plan, byDate: { ...st.plan.byDate, [date]: st.plan.byDate[date].map((x) => (ids.includes(x.id) ? { ...x, status: 'added' } : x)) } } }));
  const accept = (list) => {
    if (!list.length) return;
    const add = list.map((x) => { const g = get(x); return mkItem(date, { ...x, title: g.title.trim() || x.title, time: g.time, remind: g.remind }); });
    if (add.some((a) => a.remind !== 'none')) askNotify();
    update((st) => ({ calendar: [...st.calendar, ...add] }));
    markAdded(list.map((x) => x.id));
  };
  const toggle = toggleItem;
  const addMine = (ev) => {
    ev.preventDefault(); if (!mine.title.trim()) return;
    askNotify();
    update((st) => ({ calendar: [...st.calendar, mkItem(date, { title: mine.title.trim(), time: mine.time })] }));
    setMine({ title: '', time: '09:00' });
  };

  return (
    <Modal onClose={onClose}>
      <h2 style={{ marginBottom: 2 }}>{d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</h2>
      <p className="muted small" style={{ marginBottom: 14 }}>{ymd(new Date()) === date ? 'Today' : date < ymd(new Date()) ? 'Past day: finishing tasks now earns half Sparks ⚡.' : ''}</p>

      {sug.length > 0 && (
        <div className="daysec">
          <h3 className="px h2px">✨ SUGGESTED FOR YOU</h3>
          {sug.map((x) => {
            const g = get(x);
            return (
              <div key={x.id} className={`sug ${g.on ? '' : 'off'}`}>
                <input type="checkbox" checked={g.on} onChange={(e) => set(x.id, { on: e.target.checked })} aria-label="Include" />
                <div className="sug-body">
                  <textarea rows={2} className="sug-title" value={g.title} onChange={(e) => set(x.id, { title: e.target.value })} />
                  <div className="muted small">{KIND[x.kind]} {x.why} · ~{x.minutes} min</div>
                  <div className="row" style={{ gap: 8, marginTop: 6 }}>
                    <input type="time" value={g.time} onChange={(e) => set(x.id, { time: e.target.value })} style={{ width: 142 }} />
                    <select value={g.remind} onChange={(e) => set(x.id, { remind: e.target.value })} style={{ width: 160 }}>{REMIND.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                  </div>
                </div>
              </div>
            );
          })}
          <div className="row" style={{ marginTop: 8 }}>
            <Btn small onClick={() => accept(sug.filter((x) => get(x).on))}>Add selected to calendar</Btn>
            <Btn small kind="soft" onClick={() => accept(sug)}>Add all</Btn>
          </div>
        </div>
      )}

      <div className="daysec">
        <h3 className="px h2px pink">ON YOUR CALENDAR</h3>
        {items.length === 0 && <p className="muted small">Nothing scheduled yet.</p>}
        {items.map((e) => (
          <div key={e.id} className={`cal-item ${e.done ? 'done' : ''}`}>
            <input type="checkbox" checked={!!e.done} onChange={() => toggle(e)} aria-label="Done" />
            <div className="sug-body">
              <textarea rows={2} className="sug-title" value={e.title} onChange={(ev) => patchItem(e.id, { title: ev.target.value })} />
              <div className="row" style={{ gap: 8, marginTop: 4 }}>
                <input type="time" value={e.time} onChange={(ev) => patchItem(e.id, { time: ev.target.value, notified: false })} style={{ width: 142 }} />
                <select value={e.remind} onChange={(ev) => { if (ev.target.value !== 'none') askNotify(); patchItem(e.id, { remind: ev.target.value, notified: false }); }} style={{ width: 160 }}>{REMIND.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                {e.done && e.xpGiven ? <span className="xpchip px">+{XP[XP[e.kind] ? e.kind : 'task']} Sparks ⚡</span> : null}
              </div>
            </div>
            <button className="x-sm" onClick={() => update((st) => ({ calendar: st.calendar.filter((c) => c.id !== e.id) }))} aria-label="Remove">✕</button>
          </div>
        ))}
        <form className="row" style={{ gap: 8, marginTop: 10 }} onSubmit={addMine}>
          <input placeholder="Add your own task…" value={mine.title} onChange={(e) => setMine({ ...mine, title: e.target.value })} style={{ flex: 1, minWidth: 160 }} />
          <input type="time" value={mine.time} onChange={(e) => setMine({ ...mine, time: e.target.value })} style={{ width: 142 }} />
          <Btn small type="submit">Add</Btn>
        </form>
        {items.length > 0 && <p style={{ marginTop: 10 }}><Btn small kind="ghost" onClick={() => downloadIcs(items, `firstly-${date}`)}>📅 Add this day to Apple / Google Calendar</Btn></p>}
      </div>
    </Modal>
  );
}

const cleanTime = (t) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(t || '')); return m && +m[1] < 24 ? `${pad(+m[1])}:${m[2]}` : '09:00'; };

export function PlanCalendar({ snapshot }) {
  const s = useStore();
  const [ai, run] = useAI();
  const [cur, setCur] = useState(() => { const d = new Date(); d.setDate(1); return d; });
  const [open, setOpen] = useState(null);
  const [view, setView] = useState('week');
  const today = ymd(new Date());

  const generate = () => run(async () => {
    const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return d; });
    const r = await weeklyPlan(s.profile, snapshot, days.map((d) => ({ date: ymd(d), dow: d.toLocaleDateString('en-US', { weekday: 'long' }) })), !!s.plan);
    const valid = new Set(days.map(ymd));
    const byDate = {};
    (r.days || []).forEach((d, i) => {
      const key = valid.has(d.date) ? d.date : ymd(days[i] || days[0]);
      const list = d.suggestions || (d.task ? [{ title: d.task, why: d.why }] : []);
      byDate[key] = [...(byDate[key] || []), ...list.filter((x) => x && x.title).slice(0, 3).map((x) => ({
        id: uid(), title: String(x.title).slice(0, 140), why: String(x.why || '').slice(0, 160), time: cleanTime(x.time),
        minutes: Math.min(90, Number(x.minutes) || 20), kind: KIND[x.kind] ? x.kind : 'other', status: 'new',
      }))];
    });
    update((st) => ({ plan: { generatedAt: new Date().toISOString(), coachNote: String(r.coachNote || ''), focus: String(r.focus || ''), byDate: { ...Object.fromEntries(Object.entries(st.plan?.byDate || {}).filter(([k]) => k < today)), ...byDate } } }));
    return true;
  });

  const pending = Object.entries(s.plan?.byDate || {}).filter(([k]) => k >= today).flatMap(([k, l]) => l.filter((x) => x.status === 'new').map((x) => ({ ...x, date: k })));
  const acceptWeek = () => {
    if (!pending.length) return;
    askNotify();
    update((st) => ({
      calendar: [...st.calendar, ...pending.map((x) => mkItem(x.date, x))],
      plan: { ...st.plan, byDate: Object.fromEntries(Object.entries(st.plan.byDate).map(([k, l]) => [k, l.map((x) => (x.status === 'new' ? { ...x, status: 'added' } : x))])) },
    }));
  };

  // month grid, weeks start on Monday
  const first = new Date(cur), lead = (first.getDay() + 6) % 7;
  const start = new Date(first); start.setDate(1 - lead);
  const cells = Array.from({ length: 42 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });
  const rows = cells[35].getMonth() === first.getMonth() ? 6 : 5;
  const shift = (n) => setCur((c) => { const d = new Date(c); d.setMonth(d.getMonth() + n); return d; });
  const weekCells = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return d; });
  const upcoming = s.calendar.filter((e) => e.date >= today);

  return (
    <Card>
      <div className="row between"><h2 className="px h2px" style={{ margin: 0 }}>🗓️ AI GAME PLAN</h2>
        <Btn small onClick={generate} disabled={ai.loading}>{s.plan ? 'Rebuild my week' : 'Build my plan'}</Btn></div>
      <p className="muted small" style={{ marginTop: 6 }}>Built from your profile and goals plus how your week is actually going. Click a day to review, edit and add its tasks.</p>
      {ai.loading && <Loading text="Planning your week around your goals and progress…" />}
      <ErrorBox error={ai.error} />
      {s.plan?.coachNote && <Out title="Your coach note" limit={220} style={{ margin: '10px 0 0' }}>{s.plan.coachNote}</Out>}
      {s.plan && <Rate feature="weekly_plan" />}
      {s.plan?.focus && <p className="tag accent" style={{ marginBottom: 8 }}>Focus: {s.plan.focus}</p>}
      {pending.length > 0 && <div className="row" style={{ margin: '4px 0 10px' }}><Btn small kind="soft" onClick={acceptWeek}>Add all {pending.length} suggestions to my calendar</Btn></div>}

      <div className="cal-head">
        <div className="seg">
          <button className={view === 'week' ? 'on' : ''} onClick={() => setView('week')}>Next 7 days</button>
          <button className={view === 'month' ? 'on' : ''} onClick={() => setView('month')}>Month</button>
        </div>
        {view === 'month' ? <>
          <button className="btn sm ghost" onClick={() => shift(-1)} aria-label="Previous month">‹</button>
          <b>{cur.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</b>
          <button className="btn sm ghost" onClick={() => shift(1)} aria-label="Next month">›</button>
          <button className="btn sm ghost" onClick={() => { const d = new Date(); d.setDate(1); setCur(d); }}>Today</button>
        </> : <b style={{ textAlign: 'right' }}>{new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric' })} to {new Date(Date.now() + 6 * 864e5).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}</b>}
      </div>
      <div className={`cal-grid ${view}`}>
        {view === 'month' && ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((w) => <div key={w} className="cal-dow">{w}</div>)}
        {(view === 'month' ? cells.slice(0, rows * 7) : weekCells).map((d) => {
          const k = ymd(d), its = s.calendar.filter((e) => e.date === k).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
          const sg = (s.plan?.byDate?.[k] || []).filter((x) => x.status === 'new').length;
          const lim = view === 'week' ? 4 : 2;
          return (
            <button key={k} className={`cal-cell ${view === 'month' && d.getMonth() !== first.getMonth() ? 'other' : ''} ${k === today ? 'today' : ''}`} onClick={() => setOpen(k)}>
              <span className="cal-num">{view === 'week' ? `${d.toLocaleDateString('en-US', { weekday: 'short' })} ${d.getDate()}` : d.getDate()}{k === today && view === 'week' ? ' · today' : ''}</span>
              {its.slice(0, lim).map((e) => <span key={e.id} className={`cal-chip ${e.done ? 'done' : ''}`}>{KIND[e.kind]} {view === 'week' && e.time ? `${fmtTime(e.time)} ` : ''}{e.title}</span>)}
              {its.length > lim && <span className="cal-more">+{its.length - lim} more</span>}
              {sg > 0 && <span className="cal-sug">✨ {sg} suggested</span>}
              {view === 'week' && !its.length && !sg && <span className="cal-empty">Free day · tap to add</span>}
            </button>
          );
        })}
      </div>
      <div className="row between" style={{ marginTop: 10 }}>
        <span className="muted small">⏰ Reminders pop up while Firstly is open. For reminders anywhere, send them to your calendar app.</span>
        {upcoming.length > 0 && <Btn small kind="ghost" onClick={() => downloadIcs(upcoming)}>📅 Export to Apple / Google Calendar</Btn>}
      </div>
      <Agenda />
      {open && <DayModal date={open} onClose={() => setOpen(null)} />}
    </Card>
  );
}
