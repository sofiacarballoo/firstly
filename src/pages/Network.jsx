import { useState } from 'react';
import { useStore, update, uid, logEvent, health, daysSince, reward, resolveLinked } from '../store.js';
import { draftNetworking, coffeeChatPrep, targetPeople } from '../ai.js';
import Rate from '../Rate.jsx';
import { Btn, Card, Chip, Field, Area, PageHead, Modal, Tag, Empty, useAI, Loading, ErrorBox, CopyBtn, Out } from '../ui.jsx';

const KINDS = ['Cold LinkedIn connection note', 'Request for a 20-minute coffee chat', 'Follow-up after meeting', 'Thank-you after a chat', 'Reconnect after a while', 'Ask for a referral'];
const PIC = { thriving: '🌻', ok: '🌿', wilting: '🥀' };

function ContactModal({ id, onClose }) {
  const s = useStore();
  const c = s.contacts.find((x) => x.id === id);
  const [kind, setKind] = useState(KINDS[2]); const [extra, setExtra] = useState('');
  const [msg, runMsg] = useAI(); const [prep, runPrep] = useAI();
  if (!c) return null;
  const set = (patch) => update((st) => ({ contacts: st.contacts.map((x) => (x.id === id ? { ...x, ...patch } : x)) }));
  const h = health(c);
  const water = () => { reward('outreach', { overdue: h.state === 'wilting', penalized: c.penalizedFor === c.lastContact }); set({ lastContact: new Date().toISOString() }); resolveLinked('contact', c.id); };
  const p = prep.data;
  return (
    <Modal onClose={onClose} wide>
      <div className="row" style={{ gap: 14, marginRight: 30 }}><span style={{ fontSize: 44 }}>{PIC[h.state]}</span>
        <div><h2>{c.name}</h2><p className="muted">{c.role}{c.company ? ` · ${c.company}` : ''}</p></div></div>
      <p className="small muted" style={{ margin: '8px 0' }}>{c.how} · last contact {h.since} days ago · ideal every {c.cadenceDays} days</p>
      <Area label="Notes" rows={2} value={c.notes || ''} onChange={(e) => set({ notes: e.target.value })} placeholder="What you talked about, what they care about…" />
      <div className="row"><Btn kind="soft" onClick={water}>💧 I reached out today</Btn></div>

      <h3 style={{ marginTop: 18 }}>✉️ Draft a message</h3>
      <div className="chips">{KINDS.map((k) => <Chip key={k} active={kind === k} onClick={() => setKind(k)}>{k}</Chip>)}</div>
      <Field label="Anything specific to mention?" hint="(optional)" value={extra} onChange={(e) => setExtra(e.target.value)} placeholder="e.g. I applied to their team on Monday" />
      <Btn onClick={() => runMsg(() => draftNetworking(s.profile, c, kind, extra, !!msg.data))} disabled={msg.loading}>{msg.data ? '↻ New draft' : '✨ Write it'}</Btn>
      {msg.loading && <Loading text="Drafting…" />}<ErrorBox error={msg.error} />
      {msg.data && <div style={{ marginTop: 12 }}><Out title="Full message">{msg.data}</Out><div className="row" style={{ marginTop: 8 }}><CopyBtn text={msg.data} /><Btn small kind="soft" onClick={water}>💧 Sent it — mark contacted</Btn></div></div>}

      <h3 style={{ marginTop: 22 }}>☕ Coffee-chat prep</h3>
      <Btn kind="ghost" onClick={() => runPrep(() => coffeeChatPrep(s.profile, c, !!prep.data))} disabled={prep.loading}>{p ? '↻ Redo' : 'Prep me for a chat with ' + c.name.split(' ')[0]}</Btn>
      {prep.loading && <Loading text="Preparing questions…" />}<ErrorBox error={prep.error} />
      {p && <div className="stack" style={{ marginTop: 12 }}>
        <Card><h3>Opening intro</h3><p>{p.opener}</p></Card>
        <Card><h3>Questions to ask</h3><ol className="clean">{p.questions?.map((q, i) => <li key={i}>{q}</li>)}</ol></Card>
        <div className="grid two"><Card><h3>🚫 Avoid</h3><ul className="clean">{p.avoid?.map((q, i) => <li key={i}>{q}</li>)}</ul></Card>
          <Card><h3>🤝 Closing ask</h3><p>{p.closeAsk}</p><p className="muted small" style={{ marginTop: 8 }}>After: {p.followUp}</p></Card></div></div>}
      <hr style={{ border: 0, borderTop: '1px solid var(--line)', margin: '20px 0' }} />
      <Btn kind="danger" small onClick={() => { if (confirm('Remove this contact?')) { update((st) => ({ contacts: st.contacts.filter((x) => x.id !== id) })); onClose(); } }}>Remove contact</Btn>
    </Modal>
  );
}

export default function Network() {
  const s = useStore();
  const [open, setOpen] = useState(null); const [adding, setAdding] = useState(false);
  const [f, setF] = useState({ name: '', role: '', company: '', how: '', notes: '', cadenceDays: 30 });
  const [tp, runTp] = useAI();
  const sorted = [...s.contacts].sort((a, b) => health(b).ratio - health(a).ratio);
  const wilting = sorted.filter((c) => health(c).state === 'wilting');

  const add = (e) => {
    e.preventDefault();
    const id = uid();
    update((st) => ({ contacts: [{ id, ...f, cadenceDays: Number(f.cadenceDays) || 30, lastContact: new Date().toISOString() }, ...st.contacts] }));
    logEvent('outreach'); setF({ name: '', role: '', company: '', how: '', notes: '', cadenceDays: 30 }); setAdding(false); setOpen(id);
  };

  return (
    <>
      <PageHead emoji="🌱" title="Network Garden" sub="Relationships wilt without attention. Keep each plant healthy with a timely, genuine message." right={<Btn onClick={() => setAdding(true)}>＋ Add person</Btn>} />
      {wilting.length > 0 && <div className="banner">🥀 {wilting.length} {wilting.length > 1 ? 'plants need' : 'plant needs'} water: {wilting.map((c) => c.name.split(' ')[0]).join(', ')}</div>}

      {s.contacts.length === 0 ? <Card><Empty emoji="🌱" title="Your garden is empty" text="Add people you've met — alumni, recruiters, professors, friends-of-friends." action={<Btn onClick={() => setAdding(true)}>＋ Plant your first contact</Btn>} /></Card> : (
        <div className="grid three">
          {sorted.map((c) => {
            const h = health(c);
            return (
              <Card key={c.id} className={`plant ${h.state}`} style={{ cursor: 'pointer' }} onClick={() => setOpen(c.id)}>
                <span className="pic">{PIC[h.state]}</span>
                <h3>{c.name}</h3><div className="meta">{c.role}{c.company ? ` · ${c.company}` : ''}</div>
                <div className="healthbar"><i style={{ width: `${Math.max(8, Math.min(100, 100 - h.ratio * 70))}%` }} /></div>
                <div className="meta">{h.since === 0 ? 'Contacted today' : `${h.since}d since contact`}{h.state === 'wilting' && <Tag tone="low"> overdue</Tag>}</div>
              </Card>
            );
          })}
        </div>
      )}

      <Card style={{ marginTop: 18 }}>
        <div className="row between"><div><h2 style={{ margin: 0 }}>🧭 Who should I be talking to?</h2><p className="muted small">Not sure where to start? Get 6 types of people to reach out to, with search strings and openers.</p></div>
          <Btn kind="soft" onClick={() => runTp(() => targetPeople(s.profile, !!tp.data))} disabled={tp.loading}>{tp.data ? '↻ Again' : 'Find my targets'}</Btn></div>
        {tp.loading && <Loading text="Mapping your network…" />}<ErrorBox error={tp.error} />
        {tp.data && <Rate feature="network_targets" />}
        {tp.data?.people?.map((p, i) => (
          <div key={i} style={{ padding: '12px 0', borderTop: '1px dashed var(--line)' }}>
            <b>{p.who}</b><p className="muted small">{p.why}</p>
            <p className="small"><Tag>LinkedIn search</Tag> {p.search}</p>
            <div className="row between"><p className="small" style={{ fontStyle: 'italic', flex: 1 }}>“{p.opener}”</p><CopyBtn text={p.opener} /></div>
          </div>
        ))}
      </Card>

      {adding && (
        <Modal onClose={() => setAdding(false)}>
          <h2 style={{ marginBottom: 14 }}>Add a person</h2>
          <form onSubmit={add}>
            <Field label="Name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required autoFocus />
            <div className="grid two"><Field label="Role" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} /><Field label="Company" value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })} /></div>
            <Field label="How you know them" value={f.how} onChange={(e) => setF({ ...f, how: e.target.value })} placeholder="Career fair, alumni panel, LinkedIn…" />
            <Area label="Notes" rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
            <label className="field"><span>Stay in touch every</span><select value={f.cadenceDays} onChange={(e) => setF({ ...f, cadenceDays: e.target.value })}>{[[14, '2 weeks'], [21, '3 weeks'], [30, 'month'], [45, '6 weeks'], [90, '3 months']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
            <Btn type="submit">Add to garden</Btn>
          </form>
        </Modal>
      )}
      {open && <ContactModal id={open} onClose={() => setOpen(null)} />}
    </>
  );
}
