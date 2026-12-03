import { useState } from 'react';
import { useStore, update, uid, logEvent } from '../store.js';
import { structureStory, answerQuestion } from '../ai.js';
import Rate from '../Rate.jsx';
import { Btn, Card, Chip, Field, Area, PageHead, Modal, Tag, Empty, useAI, Loading, ErrorBox, CopyBtn, Out } from '../ui.jsx';

const QS = ['Tell me about a time you led a team', 'Tell me about a time you failed', 'Describe a conflict with a teammate', 'Tell me about a time you worked under a tight deadline', 'Tell me about a time you used data to make a decision', 'Describe a time you had to learn something quickly', 'Tell me about a time you took initiative', 'Why should we hire you?'];

const StarBlocks = ({ star }) => (
  <div className="star">
    {[['s', 'Situation', star.situation], ['t', 'Task', star.task], ['a', 'Action', star.action], ['r', 'Result', star.result]].map(([k, l, t]) => <div key={k} className={k}><b>{l}</b>{t}</div>)}
  </div>
);

function StoryModal({ id, onClose }) {
  const s = useStore();
  const st = s.stories.find((x) => x.id === id);
  const [ver, setVer] = useState('short');
  if (!st) return null;
  const spoken = ver === 'short' ? st.short : st.long;
  return (
    <Modal onClose={onClose} wide>
      <h2 style={{ margin: '0 30px 8px 0' }}>{st.title}</h2>
      <div>{st.tags?.map((t) => <Tag key={t}>{t}</Tag>)}</div>
      <StarBlocks star={st.star} />
      {st.weak?.length > 0 && <div className="errbox" style={{ background: 'var(--mid-soft)', color: '#8a5d00' }}><b>Make it stronger:</b><ul className="clean">{st.weak.map((w, i) => <li key={i}>{w}</li>)}</ul></div>}
      {(st.short || st.long) && <>
        <h3 style={{ marginTop: 12 }}>🗣️ Say it out loud</h3>
        <div className="chips"><Chip active={ver === 'short'} onClick={() => setVer('short')}>30-sec</Chip><Chip active={ver === 'long'} onClick={() => setVer('long')}>90-sec</Chip></div>
        <Out title="Spoken version" limit={320}>{spoken || 'Not generated.'}</Out><div style={{ marginTop: 8 }}><CopyBtn text={spoken || ''} /></div>
      </>}
      {st.followUps?.length > 0 && <><h3 style={{ marginTop: 16 }}>😬 Expect these follow-ups</h3><ul className="clean">{st.followUps.map((q, i) => <li key={i}>{q}</li>)}</ul></>}
      <hr style={{ border: 0, borderTop: '1px solid var(--line)', margin: '18px 0' }} />
      <Btn kind="danger" small onClick={() => { if (confirm('Delete this story?')) { update((x) => ({ stories: x.stories.filter((y) => y.id !== id) })); onClose(); } }}>Delete</Btn>
    </Modal>
  );
}

export default function Stories() {
  const s = useStore();
  const [tab, setTab] = useState('bank');
  const [title, setTitle] = useState(''); const [raw, setRaw] = useState('');
  const [gen, runGen] = useAI();
  const [q, setQ] = useState(''); const [ans, runAns] = useAI();
  const [open, setOpen] = useState(null);

  const build = () => runGen(async () => {
    const r = await structureStory(s.profile, title, raw);
    const story = { id: uid(), raw, ...r };
    update((x) => ({ stories: [story, ...x.stories] })); logEvent('story');
    setTitle(''); setRaw(''); setTab('bank'); setOpen(story.id);
    return r;
  });
  const solve = (fresh) => runAns(() => answerQuestion(s.profile, q, s.stories, fresh));
  const used = ans.data?.storyId && s.stories.find((x) => x.id === ans.data.storyId);

  return (
    <>
      <PageHead emoji="⭐" title="STAR Stories" sub="Dump a rough experience → get a polished Situation / Task / Action / Result story. Then match it to any interview question." />
      <div className="seg">
        {[['bank', `My bank (${s.stories.length})`], ['new', '＋ New story'], ['answer', '🎯 Answer a question']].map(([id, l]) => <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{l}</button>)}
      </div>

      {tab === 'bank' && (s.stories.length === 0
        ? <Card><Empty emoji="⭐" title="Your story bank is empty" text="Five great stories answer almost every behavioral question." action={<Btn onClick={() => setTab('new')}>Build your first story</Btn>} /></Card>
        : <div className="grid two">{s.stories.map((st) => (
          <Card key={st.id} style={{ cursor: 'pointer' }} onClick={() => setOpen(st.id)}>
            <h3>{st.title}</h3><div>{st.tags?.map((t) => <Tag key={t}>{t}</Tag>)}</div>
            <p className="muted small" style={{ marginTop: 6 }}>{st.star?.result}</p>
          </Card>))}</div>)}

      {tab === 'new' && (
        <Card>
          <p className="muted" style={{ marginBottom: 12 }}>Think: a class project, club, job, internship, sports team, or something you overcame. Write it messy — we'll structure it.</p>
          <Field label="Quick title" hint="(optional)" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Group project teammate disappeared" />
          <Area label="What happened?" hint="(what was going on, what you did, what came of it, any numbers)" rows={7} value={raw} onChange={(e) => setRaw(e.target.value)} />
          <Btn disabled={gen.loading || raw.trim().length < 30} onClick={build}>✨ Turn into a STAR story</Btn>
          {gen.loading && <Loading text="Structuring your story…" />}
          <ErrorBox error={gen.error} />
        </Card>
      )}

      {tab === 'answer' && (
        <>
          <Card>
            <Area label="Paste an interview question" rows={2} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tell me about a time you…" />
            <div className="chips">{QS.map((x) => <Chip key={x} onClick={() => setQ(x)}>{x}</Chip>)}</div>
            <Btn disabled={ans.loading || q.trim().length < 8} onClick={() => solve(false)}>🎯 Find my best answer</Btn>
          </Card>
          {ans.loading && <Card><Loading text="Picking your best story…" /></Card>}
          <ErrorBox error={ans.error} />
          {ans.data && (
            <Card>
              {used ? <p className="tag good">Using: {used.title}</p> : <p className="tag mid">No great match in your bank</p>}
              <p className="muted small" style={{ margin: '4px 0 10px' }}>{ans.data.why}</p>
              {ans.data.answer && <Out title="Suggested answer" limit={300}>{ans.data.answer}</Out>}
              {ans.data.gap && <p className="errbox" style={{ background: 'var(--mid-soft)', color: '#8a5d00' }}>💡 {ans.data.gap}</p>}
              {ans.data.tips?.length > 0 && <ul className="clean" style={{ marginTop: 10 }}>{ans.data.tips.map((t, i) => <li key={i}>{t}</li>)}</ul>}
              <div className="row" style={{ marginTop: 10 }}>{ans.data.answer && <CopyBtn text={ans.data.answer} />}<Btn small kind="ghost" onClick={() => solve(true)}>↻ Another take</Btn></div>
              <Rate feature="story_answer" />
            </Card>
          )}
        </>
      )}
      {open && <StoryModal id={open} onClose={() => setOpen(null)} />}
    </>
  );
}
