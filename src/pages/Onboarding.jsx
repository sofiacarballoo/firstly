import { useStore, update } from '../store.js';
import { ProfileForm } from './Profile.jsx';

export default function Onboarding() {
  const s = useStore();
  return (
    <div className="welcome"><div className="box" style={{ textAlign: 'left', maxWidth: 680, width: '100%' }}>
      <h1 style={{ fontSize: 32 }}>Let us build your profile 👋</h1>
      <p className="lead" style={{ fontSize: 16, marginBottom: 16 }}>Pick from the lists or type your own. Every tool here uses this to personalize its advice, and you can edit it anytime.</p>
      <div className="card"><ProfileForm wizard initial={s.profile} cta="Let's go →" onSave={(p) => update({ profile: p, onboarded: true })} /></div>
    </div></div>
  );
}
