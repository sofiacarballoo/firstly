import { useState, useEffect, useMemo } from 'react';
import { useStore, update, uid, daysSince } from '../store.js';
import { Btn, Card, Chip, Tag, Loading, ErrorBox } from '../ui.jsx';

const SENIOR = /\b(senior|sr\.?|lead|principal|director|vp|head of|staff|chief)\b/i;
const ENTRY = /\b(junior|jr\.?|associate|entry|intern|internship|graduate|new grad|early career|trainee|rotational)\b/i;

function score(j, p, q) {
  const title = j.title.toLowerCase(), text = `${title} ${j.description.toLowerCase()}`;
  const roles = [...(p.targetRoles || []), q].filter(Boolean);
  const toks = [...new Set(roles.flatMap((r) => r.toLowerCase().split(/[^a-z]+/)).filter((w) => w.length > 3 && !['junior', 'senior', 'associate', 'specialist', 'coordinator'].includes(w)))];
  const tHit = toks.length ? toks.filter((t) => title.includes(t.slice(0, 5))).length / Math.min(toks.length, 3) : 0;
  const skills = (p.skills || []).filter((x) => x.length > 1 && new RegExp(`(^|[^a-z])${x.toLowerCase().replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}([^a-z]|$)`).test(text));
  const entry = ENTRY.test(j.title) || /entry/i.test(j.level);
  const wantsMgr = roles.some((r) => /manager/i.test(r));
  const senior = SENIOR.test(j.title) || (!wantsMgr && /\bmanager\b/i.test(j.title));
  const locs = (p.location || []).map((l) => l.split(',')[0].toLowerCase());
  const locHit = locs.some((l) => l && j.location.toLowerCase().includes(l)) || (j.remote && locs.includes('remote'));
  const sc = 34 + Math.min(1, tHit) * 30 + Math.min(skills.length, 6) * 4 + (entry ? 8 : 0) + (locHit ? 5 : 0) - (senior ? 22 : 0);
  return { pct: Math.max(8, Math.min(97, Math.round(sc))), skills: skills.slice(0, 4), entry, senior };
}

export default function Discover() {
  const s = useStore();
  const p = s.profile;
  const [q, setQ] = useState(p.targetRoles?.[0] || '');
  const [where, setWhere] = useState(p.location?.[0] || '');
  const [entry, setEntry] = useState(true);
  const [st, setSt] = useState({ loading: false, error: '', data: null, ran: false });

  const search = async () => {
    setSt((x) => ({ ...x, loading: true, error: '' }));
    try {
      const r = await fetch(`/api/jobs?${new URLSearchParams({ q, where, entry: entry ? '1' : '0' })}`);
      if (r.status === 401) { window.dispatchEvent(new Event('firstly:unauth')); return; }
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Search failed.');
      setSt({ loading: false, error: '', data: d, ran: true });
    } catch (e) { setSt((x) => ({ ...x, loading: false, error: e.message || 'Search failed.', ran: true })); }
  };
  useEffect(() => { if (q) search(); }, []); // eslint-disable-line

  const ranked = useMemo(() => (st.data?.jobs || []).map((j) => ({ ...j, m: score(j, p, q) })).sort((a, b) => b.m.pct - a.m.pct).slice(0, 40), [st.data]); // eslint-disable-line
  const saved = new Set(s.jobs.map((j) => j.sourceId).filter(Boolean));
  const save = (j) => update((x) => ({ jobs: [{ id: uid(), company: j.company, title: j.title, jd: j.description, url: j.url, sourceId: j.id, status: 'Saved', notes: '', addedAt: new Date().toISOString() }, ...x.jobs] }));
  const roles = p.targetRoles || [];

  return (
    <>
      <Card>
        <div className="row" style={{ alignItems: 'flex-end' }}>
          <label className="field" style={{ flex: 2, minWidth: 200, marginBottom: 0 }}><span>Role</span>
            <input list="role-list" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && search()} placeholder="e.g. Data Analyst" />
            <datalist id="role-list">{roles.map((r) => <option key={r} value={r} />)}</datalist></label>
          <label className="field" style={{ flex: 1.4, minWidth: 170, marginBottom: 0 }}><span>Where</span>
            <input list="loc-list" value={where} onChange={(e) => setWhere(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && search()} placeholder="City or Remote" />
            <datalist id="loc-list">{(p.location || []).map((l) => <option key={l} value={l} />)}</datalist></label>
          <Btn onClick={search} disabled={st.loading || !q.trim()}>🔎 Search</Btn>
        </div>
        <div className="chips" style={{ marginTop: 10, marginBottom: 0 }}>
          <Chip type="button" active={entry} onClick={() => setEntry(!entry)}>🌱 Entry-level & internships</Chip>
          {roles.filter((r) => r !== q).slice(0, 4).map((r) => <Chip type="button" key={r} onClick={() => { setQ(r); }}>{r}</Chip>)}
        </div>
      </Card>

      {st.loading && <Card><Loading text="Searching job boards…" /></Card>}
      <ErrorBox error={st.error} />
      {st.ran && !st.loading && !st.error && ranked.length === 0 && <Card><p className="muted">No matches. Try a broader role, another city, or turn off the entry-level filter.</p></Card>}
      {ranked.length > 0 && !st.loading && (
        <>
          <p className="muted small" style={{ margin: '12px 2px 8px' }}>{ranked.length} roles from {st.data.sources.join(' + ')}, ranked by how well they fit your profile.{!st.data.adzunaConfigured && ' Add a free Adzuna key to .env for even more listings.'}</p>
          <div className="stack">
            {ranked.map((j) => (
              <Card key={j.id} className="jobcard">
                <div className="row between" style={{ alignItems: 'flex-start', flexWrap: 'nowrap', gap: 14 }}>
                  <div style={{ minWidth: 0 }}>
                    <h3 style={{ margin: 0 }}>{j.title}</h3>
                    <div className="muted small" style={{ margin: '2px 0 6px' }}>{j.company} · {j.location}{j.posted ? ` · ${Math.max(0, daysSince(j.posted))}d ago` : ''}</div>
                    <div>
                      {j.remote && <Tag tone="good">Remote</Tag>}{j.m.entry && <Tag tone="good">Entry-level friendly</Tag>}{j.salary && <Tag tone="mid">{j.salary}</Tag>}
                      {j.m.senior && <Tag tone="low">Senior role</Tag>}{j.m.skills.map((x) => <Tag key={x}>✓ {x}</Tag>)}
                    </div>
                  </div>
                  <div className="matchpct" title="How well this fits your profile"><b className="px">{j.m.pct}%</b><span>match</span></div>
                </div>
                <p className="muted small" style={{ margin: '8px 0 10px', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{j.description}</p>
                <div className="row">
                  <Btn small disabled={saved.has(j.id)} onClick={() => save(j)}>{saved.has(j.id) ? '✓ Saved to tracker' : '＋ Save to tracker'}</Btn>
                  <a className="btn sm ghost" href={j.url} target="_blank" rel="noopener noreferrer">View posting ↗</a>
                </div>
              </Card>
            ))}
          </div>
        </>
      )}
    </>
  );
}
