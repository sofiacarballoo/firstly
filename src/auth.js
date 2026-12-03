async function post(url, body) {
  let r;
  try { r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) }); }
  catch { throw new Error('Cannot reach the server. Is it running? (node server.js)'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Something went wrong. Please try again.');
  return j;
}
export const signup = (b) => post('/api/signup', b);
export const login = (b) => post('/api/login', b);
export const demoLogin = () => post('/api/demo');
export const logout = () => post('/api/logout');
