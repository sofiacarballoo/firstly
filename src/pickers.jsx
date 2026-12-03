import { useState, useEffect, useMemo, useRef } from 'react';

const norm = (s) => s.trim().toLowerCase();

/* Single choice: type to search the list; anything not listed can be added as your own. */
export function Combo({ label, hint, value, onChange, options, placeholder = 'Start typing…' }) {
  const [q, setQ] = useState(value || '');
  const [open, setOpen] = useState(false);
  useEffect(() => { setQ(value || ''); }, [value]);
  const matches = useMemo(() => options.filter((o) => norm(o).includes(norm(q))).slice(0, 8), [q, options]);
  const exact = options.some((o) => norm(o) === norm(q));
  const pick = (v) => { onChange(v); setQ(v); setOpen(false); };
  const commit = () => {
    setOpen(false);
    if (!q.trim()) { if (value) onChange(''); return; }
    const hit = options.find((o) => norm(o) === norm(q));
    if (hit) { if (hit !== value) onChange(hit); setQ(hit); } else onChange(q.trim());
  };
  return (
    <div className="field">
      <span>{label}{hint && <em> {hint}</em>}</span>
      <div className="combo">
        <input value={q} placeholder={placeholder} autoComplete="off"
          onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(commit, 120)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (matches[0] && !exact) pick(matches[0]); else commit(); } if (e.key === 'Escape') setOpen(false); }} />
        <span className="caret" aria-hidden="true">▾</span>
        {open && (matches.length > 0 || (q.trim() && !exact)) && (
          <ul className="combo-list">
            {matches.map((o) => <li key={o} onMouseDown={(e) => { e.preventDefault(); pick(o); }}>{o}</li>)}
            {q.trim() && !exact && <li className="custom" onMouseDown={(e) => { e.preventDefault(); pick(q.trim()); }}>➕ Add “{q.trim()}” as my own</li>}
          </ul>
        )}
      </div>
    </div>
  );
}

/* Multiple choice as tags: tap suggestions, search, or type your own. */
export function TagPicker({ label, hint, values = [], onChange, options, placeholder = 'Search or type to add…', max = 12, commas = true }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const has = (v) => values.some((x) => norm(x) === norm(v));
  const add = (v) => { const t = v.trim(); if (!t || has(t) || values.length >= max) return; onChange([...values, options.find((o) => norm(o) === norm(t)) || t]); setQ(''); };
  const remove = (v) => onChange(values.filter((x) => x !== v));
  const matches = options.filter((o) => !has(o) && norm(o).includes(norm(q))).slice(0, 7);
  const exact = options.some((o) => norm(o) === norm(q)) || has(q);
  const popular = options.filter((o) => !has(o)).slice(0, 8);
  return (
    <div className="field">
      <span>{label}{hint && <em> {hint}</em>}</span>
      {values.length > 0 && <div className="tagbox">{values.map((v) => <button type="button" key={v} className="tagpick on" onClick={() => remove(v)}>{v}<b>×</b></button>)}</div>}
      <div className="combo">
        <input ref={ref} value={q} placeholder={values.length >= max ? `Max ${max} reached` : placeholder} disabled={values.length >= max} autoComplete="off"
          onChange={(e) => { const v = e.target.value; if (commas && v.endsWith(',')) add(v.slice(0, -1)); else { setQ(v); setOpen(true); } }}
          onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 120)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (matches[0] && !exact) add(matches[0]); else add(q); } if (e.key === 'Backspace' && !q && values.length) remove(values[values.length - 1]); }} />
        {open && q.trim() && (matches.length > 0 || !exact) && (
          <ul className="combo-list">
            {matches.map((o) => <li key={o} onMouseDown={(e) => { e.preventDefault(); add(o); ref.current?.focus(); }}>{o}</li>)}
            {!exact && <li className="custom" onMouseDown={(e) => { e.preventDefault(); add(q); ref.current?.focus(); }}>➕ Add “{q.trim()}” as my own</li>}
          </ul>
        )}
      </div>
      {!q && popular.length > 0 && <div className="tagbox suggest">{popular.map((o) => <button type="button" key={o} className="tagpick" onClick={() => add(o)}>+ {o}</button>)}</div>}
    </div>
  );
}

/* Native dropdown. */
export function Sel({ label, hint, value, onChange, options, placeholder = 'Choose…' }) {
  return (
    <label className="field"><span>{label}{hint && <em> {hint}</em>}</span>
      <select value={value || ''} onChange={(e) => onChange(e.target.value)}>
        <option value="">{placeholder}</option>
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select></label>
  );
}

/* Profile photo: any image, cropped square and shrunk before saving. */
export const AVATARS = ['🦊', '🐼', '🦁', '🐸', '🦄', '🐙', '🐧', '🦉', '🐯', '🐨', '🦋', '🌵', '🚀', '⚡', '🔥', '🌈'];
export const BGS = ['#FF6FB5', '#FFB84D', '#2EE6A6', '#35C8F5', '#7B4DFF', '#FF5D5D', '#1F1B3A', '#E7E1FF'];
export function PhotoPicker({ value, avatar, avatarBg, onAvatar, onBg, name, onChange }) {
  const input = useRef(null);
  const [err, setErr] = useState('');
  const pick = (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) { setErr('Please choose an image file.'); return; }
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const S = 200, c = document.createElement('canvas'); c.width = c.height = S;
      const side = Math.min(img.width, img.height);
      c.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, S, S);
      onChange(c.toDataURL('image/jpeg', 0.85)); URL.revokeObjectURL(url); setErr('');
    };
    img.onerror = () => setErr('That image could not be read (HEIC photos can fail). Try a JPG or PNG, or pick an avatar below.');
    img.src = url;
  };
  return (
    <div className="photo">
      <button type="button" className="photo-pic" style={!value && avatarBg ? { background: avatarBg } : undefined} onClick={() => input.current?.click()} aria-label="Choose a profile photo">
        {value ? <img src={value} alt="Your profile" /> : <span>{avatar || (name || '?')[0].toUpperCase()}</span>}
        <i>📷</i>
      </button>
      <div>
        <b>Profile photo</b><p className="muted small">Optional. Shown in your sidebar.</p>
        <div className="row" style={{ gap: 8 }}>
          <button type="button" className="btn sm ghost" onClick={() => input.current?.click()}>{value ? 'Change' : 'Upload'}</button>
          {value && <button type="button" className="btn sm ghost" onClick={() => onChange('')}>Remove</button>}
        </div>
        {err && <p className="small" style={{ color: 'var(--low)', marginTop: 4 }}>{err}</p>}
      </div>
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
      <div className="avatars"><small>Or pick an avatar</small>
        <div className="tagbox">{AVATARS.map((a) => <button type="button" key={a} className={`avpick ${avatar === a && !value ? 'on' : ''}`} onClick={() => onAvatar(a)} aria-label={`Avatar ${a}`}>{a}</button>)}</div>
        <small>Background color</small>
        <div className="tagbox">{BGS.map((c) => <button type="button" key={c} className={`swatch ${avatarBg === c ? 'on' : ''}`} style={{ background: c }} onClick={() => onBg(c)} aria-label={`Background ${c}`} />)}</div>
      </div>
    </div>
  );
}

export const Avatar = ({ profile, size = 40 }) => (
  <div className="avatar" style={{ width: size, height: size, fontSize: size * 0.5, ...(!profile?.photo && profile?.avatarBg ? { background: profile.avatarBg, color: profile.avatarBg === '#E7E1FF' ? '#1F1B3A' : '#fff' } : {}) }}>
    {profile?.photo ? <img src={profile.photo} alt="" /> : (profile?.avatar || (profile?.name || 'Y')[0])}
  </div>
);
