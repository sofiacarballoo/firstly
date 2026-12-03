import { useState } from 'react';
import { useStore, update, logEvent } from '../store.js';
import { writePosts, writeBrand } from '../ai.js';
import Rate from '../Rate.jsx';
import { Btn, Card, Chip, Area, PageHead, Tag, useAI, Loading, ErrorBox, CopyBtn, Out } from '../ui.jsx';

const KINDS = ['Project / achievement', 'Something I learned', 'Job-search update', 'Event or career-fair recap', 'Thank-you / shoutout', 'Opinion on my field', 'Open to work'];
const TONES = ['Authentic & humble', 'Confident', 'Funny but professional', 'Reflective'];

export default function Posts() {
  const s = useStore();
  const [tab, setTab] = useState('post');
  const [kind, setKind] = useState(KINDS[0]); const [tone, setTone] = useState(TONES[0]); const [topic, setTopic] = useState('');
  const [res, run] = useAI(); const [brand, runBrand] = useAI();

  return (
    <>
      <PageHead emoji="✍️" title="LinkedIn Studio" sub="Posts that sound like a human, plus a profile headline and About section that recruiters actually find." />
      <div className="seg"><button className={tab === 'post' ? 'on' : ''} onClick={() => setTab('post')}>📝 Write a post</button><button className={tab === 'profile' ? 'on' : ''} onClick={() => setTab('profile')}>🪪 Headline & About</button></div>

      {tab === 'post' && <>
        <Card>
          <h3>What kind of post?</h3><div className="chips">{KINDS.map((k) => <Chip key={k} active={kind === k} onClick={() => setKind(k)}>{k}</Chip>)}</div>
          <h3>Tone</h3><div className="chips">{TONES.map((k) => <Chip key={k} active={tone === k} onClick={() => setTone(k)}>{k}</Chip>)}</div>
          <Area label="What's it about?" hint="(rough notes are perfect — details and numbers make posts good)" rows={5} value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. Finished my churn model capstone. Learned that cleaning data took 70% of the time. Accuracy 84%…" />
          <Btn disabled={res.loading || topic.trim().length < 15} onClick={() => run(async () => { const r = await writePosts(s.profile, kind, tone, topic, !!res.data); logEvent('post'); return r; })}>✨ {res.data ? 'Regenerate' : 'Write 3 options'}</Btn>
        </Card>
        {res.data && <Rate feature="posts" />}{res.loading && <Card><Loading text="Writing 3 angles…" /></Card>}<ErrorBox error={res.error} />
        {res.data?.posts?.map((p, i) => (
          <Card key={i} className="post" style={{ marginTop: 14 }}>
            <div className="row between"><Tag tone="accent">Option {i + 1}: {p.angle}</Tag><CopyBtn text={`${p.body}\n\n${(p.hashtags || []).join(' ')}`} label="Copy post" /></div>
            <Out cls="body" limit={320} title={`Option ${i + 1}: ${p.angle || ''}`}>{p.body}</Out>
            <p className="small" style={{ color: 'var(--brand)', fontWeight: 700 }}>{(p.hashtags || []).join(' ')}</p>
            <p className="muted small" style={{ marginTop: 6 }}>💡 {p.why}</p>
          </Card>
        ))}
      </>}

      {tab === 'profile' && <Card>
        <p className="muted" style={{ marginBottom: 12 }}>Uses your profile and resume to write a keyword-rich headline and About section.</p>
        <Btn onClick={() => runBrand(() => writeBrand(s.profile, s.resume, !!brand.data))} disabled={brand.loading}>✨ {brand.data ? 'Regenerate' : 'Write my profile text'}</Btn>
        {brand.loading && <Loading text="Crafting your personal brand…" />}<ErrorBox error={brand.error} />
        {brand.data && <div className="stack" style={{ marginTop: 14 }}>
          <div><h3>Headline options</h3>{brand.data.headlines?.map((h, i) => <div key={i} className="row between" style={{ padding: '8px 0', borderTop: i ? '1px dashed var(--line)' : 0 }}><span style={{ flex: 1, fontWeight: 600 }}>{h}</span><CopyBtn text={h} /></div>)}</div>
          <div><div className="row between"><h3>About section</h3><CopyBtn text={brand.data.about} /></div><Out title="About section" limit={320}>{brand.data.about}</Out></div>
          <div className="grid two"><Card><h3>⭐ Feature these</h3><ul className="clean">{brand.data.featured?.map((x, i) => <li key={i}>{x}</li>)}</ul></Card><Card><h3>🖼️ Banner & photo</h3><p>{brand.data.bannerTip}</p></Card></div>
        </div>}
      </Card>}
    </>
  );
}
