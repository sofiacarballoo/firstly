import { useState } from 'react';
import { rate } from './store.js';

// "Was this helpful?" widget. Feeds the AI-quality numbers on the Insights page.
export default function Rate({ feature, show = true }) {
  const [v, setV] = useState(null);
  if (!show) return null;
  const pick = (up) => { setV(up); rate(feature, up); };
  return (
    <div className="rate">
      {v === null ? <>
        <span>Was this helpful?</span>
        <button type="button" onClick={() => pick(true)} aria-label="Helpful">👍</button>
        <button type="button" onClick={() => pick(false)} aria-label="Not helpful">👎</button>
      </> : <span>{v ? 'Thanks! Glad it helped.' : 'Thanks, noted. Try “regenerate” for another take.'}</span>}
    </div>
  );
}
