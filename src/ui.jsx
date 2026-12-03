import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';

export const Btn = ({ kind = 'primary', small, children, ...p }) => (
  <button {...p} className={`btn ${kind} ${small ? 'sm' : ''} ${p.className || ''}`}>{children}</button>
);
export const Card = ({ children, className = '', ...p }) => <section {...p} className={`card ${className}`}>{children}</section>;
export const Chip = ({ active, children, ...p }) => <button {...p} className={`chip ${active ? 'on' : ''}`}>{children}</button>;
export const Tag = ({ children, tone = '' }) => <span className={`tag ${tone}`}>{children}</span>;

export const Field = ({ label, hint, ...p }) => (
  <label className="field"><span>{label}{hint && <em> {hint}</em>}</span><input {...p} /></label>
);
export const Area = ({ label, hint, rows = 4, ...p }) => (
  <label className="field"><span>{label}{hint && <em> {hint}</em>}</span><textarea rows={rows} {...p} /></label>
);

export const PageHead = ({ emoji, title, sub, right }) => (
  <header className="pagehead">
    <div><h1><span className="em">{emoji}</span> {title}</h1>{sub && <p>{sub}</p>}</div>
    {right}
  </header>
);

export const Loading = ({ text = 'Thinking…' }) => (
  <div className="loading"><span className="dots"><i /><i /><i /></span>{text}</div>
);
export const ErrorBox = ({ error }) => error ? <div className="errbox">⚠️ {error}</div> : null;

export function CopyBtn({ text, label = 'Copy' }) {
  const [ok, setOk] = useState(false);
  return <Btn small kind="ghost" onClick={async () => { try { await navigator.clipboard.writeText(text); } catch {} setOk(true); setTimeout(() => setOk(false), 1400); }}>{ok ? '✓ Copied' : `📋 ${label}`}</Btn>;
}

// run an async AI call with loading / error state
export function useAI() {
  const [st, setSt] = useState({ loading: false, error: '', data: null });
  const run = async (fn) => {
    setSt((s) => ({ ...s, loading: true, error: '' }));
    try { const data = await fn(); setSt({ loading: false, error: '', data }); return data; }
    catch (e) { setSt((s) => ({ ...s, loading: false, error: e.message })); }
  };
  return [st, run, (data) => setSt({ loading: false, error: '', data })];
}

export const Score = ({ value, label }) => {
  const v = Math.max(0, Math.min(100, Math.round(value || 0)));
  const tone = v >= 75 ? 'good' : v >= 50 ? 'mid' : 'low';
  return (
    <div className={`score ${tone}`} style={{ '--v': v }}>
      <div className="ring"><b>{v}</b></div>{label && <small>{label}</small>}
    </div>
  );
};

export const Empty = ({ emoji, title, text, action }) => (
  <div className="empty"><div className="big">{emoji}</div><h3>{title}</h3><p>{text}</p>{action}</div>
);

export function Modal({ onClose, children, wide }) {
  useEffect(() => { const k = (e) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  return createPortal(
    <div className="modal-bg" onClick={onClose}>
      <div className={`modal ${wide ? 'wide' : ''}`} onClick={(e) => e.stopPropagation()}>
        <button className="x" onClick={onClose} aria-label="Close">✕</button>
        {children}
      </div>
    </div>,
    document.body
  );
}

// Short preview of a long AI answer, with a Read more popup holding the full text.
export function Out({ children, limit = 260, style, title = 'Full answer', cls = 'out' }) {
  const t = String(children ?? '');
  const [open, setOpen] = useState(false);
  const long = t.length > limit;
  const short = long ? `${t.slice(0, limit).replace(/\s+\S*$/, '')}…` : t;
  return (
    <>
      <div className={cls} style={style}>{short}</div>
      {long && <button type="button" className="linkbtn" onClick={() => setOpen(true)}>Read more</button>}
      {open && (
        <Modal onClose={() => setOpen(false)}>
          <h2 style={{ marginBottom: 10 }}>{title}</h2>
          <div className="out" style={{ whiteSpace: 'pre-wrap' }}>{t}</div>
          <div className="row" style={{ marginTop: 12 }}><CopyBtn text={t} /></div>
        </Modal>
      )}
    </>
  );
}
