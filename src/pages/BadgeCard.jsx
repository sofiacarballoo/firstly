import { useStore } from '../store.js';
import { Card } from '../ui.jsx';
import { BADGES, CATS, winsOf, weekKey } from '../badges.js';

export default function BadgeCard() {
  const s = useStore();
  const log = s.badgeLog || {};
  const has = (b) => (b.weekly ? !!log[`w:${weekKey()}:${b.id}`] : !!log[b.id]);
  const won = BADGES.filter(has).length;
  return (
    <Card>
      <div className="row between"><h2 style={{ margin: 0 }}>🏅 Badges</h2><span className="pill">{won} / {BADGES.length} won</span></div>
      <p className="muted small" style={{ margin: '6px 0 14px' }}>Colored badges are yours. Gray ones are still up for grabs. Weekly badges reset every Monday, and your past wins are counted.</p>
      <div className="catlegend">{Object.values(CATS).map((c) => <span key={c.label}><i className={`dot c-${c.c}`} />{c.label}</span>)}</div>
      <div className="badgegrid">
        {BADGES.map((b) => {
          const got = has(b), n = b.weekly ? winsOf(log, b.id) : 0;
          return (
            <div key={b.id} className={`bcell ${got ? 'got' : ''} ${b.weekly ? 'weekly' : ''} c-${CATS[b.cat].c}`} title={`${b.name}: ${b.d}`}>
              {b.weekly && <em>{n > 0 ? `WEEKLY · ${n}×` : 'WEEKLY'}</em>}
              <div className="bic">{b.ic}</div>
              <b>{b.name}</b>
              <small>{b.d}</small>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
