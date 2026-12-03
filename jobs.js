// Job discovery: Adzuna (if keys are in .env), The Muse and Remotive (no keys needed).
const ttl = 6 * 60 * 60 * 1000; // long cache: the free Adzuna key only allows a few calls
const memo = new Map();

async function getJSON(url, ms = 9000) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { 'user-agent': 'Firstly/1.0 (student project)', accept: 'application/json' } });
    if (!r.ok) throw new Error(`${r.status}`);
    return await r.json();
  } finally { clearTimeout(t); }
}
const plain = (h) => String(h || '').replace(/<(br|\/p|\/li|\/h\d|\/div)\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;|&rsquo;|&apos;/g, "'").replace(/&quot;/g, '"')
  .replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim().slice(0, 3000);

const CATS = [
  [/data|analy|statistic|bi\b|insight|research/i, ['Data and Analytics', 'Data Science']],
  [/product manager|product owner|\bapm\b|product/i, ['Product Management']],
  [/market|brand|content|social|communicat|pr\b|advertis/i, ['Marketing', 'Advertising and Marketing']],
  [/financ|account|audit|invest|bank|risk|equity/i, ['Accounting and Finance']],
  [/software|engineer|developer|devops|ml\b|machine/i, ['Software Engineering', 'Data Science']],
  [/design|ux|ui\b/i, ['Design and UX']],
  [/sales|account exec|business development|customer success/i, ['Sales', 'Customer Service']],
  [/hr\b|human|recruit|talent|people/i, ['Human Resources and Recruiting']],
  [/project|program/i, ['Project Management']],
  [/consult|strateg/i, ['Business & Strategy']],
  [/operat|supply|logist|procure|sourcing|purchas/i, ['Operations', 'Project Management']],
];
const catsFor = (q) => { for (const [re, c] of CATS) if (re.test(q)) return c; return ['Data and Analytics']; };

async function muse({ q, where, entry }) {
  const cats = catsFor(q).slice(0, 2);
  const loc = /remote/i.test(where) ? 'Flexible / Remote' : where;
  const lvls = entry ? ['Entry Level', 'Internship'] : [];
  const urls = [];
  for (const c of cats) for (const p of [0, 1]) {
    const u = new URL('https://www.themuse.com/api/public/jobs');
    u.searchParams.set('page', p); u.searchParams.append('category', c);
    lvls.forEach((l) => u.searchParams.append('level', l));
    if (loc) u.searchParams.append('location', loc);
    urls.push(u.toString());
  }
  const pages = await Promise.allSettled(urls.map((u) => getJSON(u)));
  const out = [];
  pages.forEach((p) => p.status === 'fulfilled' && (p.value.results || []).forEach((j) => out.push({
    id: `muse-${j.id}`, title: j.name, company: j.company?.name || '', location: (j.locations || []).map((l) => l.name).join(' · ') || 'Not listed',
    remote: (j.locations || []).some((l) => /remote|flexible/i.test(l.name)), posted: j.publication_date, url: j.refs?.landing_page,
    level: (j.levels || []).map((l) => l.name).join(', '), description: plain(j.contents), source: 'The Muse',
  })));
  if (!pages.some((p) => p.status === 'fulfilled')) throw new Error('The Muse unreachable');
  const toks = q.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 3 && !['junior', 'senior', 'associate', 'entry', 'level'].includes(w));
  const hit = toks.length ? out.filter((j) => toks.some((t) => j.title.toLowerCase().includes(t.slice(0, 5)))) : out;
  return hit.length >= 5 ? hit : out;
}

async function remotive({ q }) {
  const u = new URL('https://remotive.com/api/remote-jobs'); u.searchParams.set('search', q || 'analyst'); u.searchParams.set('limit', '30');
  const d = await getJSON(u.toString());
  return (d.jobs || []).map((j) => ({
    id: `remotive-${j.id}`, title: j.title, company: j.company_name, location: j.candidate_required_location || 'Remote', remote: true, posted: j.publication_date,
    url: j.url, level: '', salary: j.salary || '', description: plain(j.description), source: 'Remotive',
  }));
}

async function adzuna({ q, where }) {
  const id = process.env.ADZUNA_APP_ID, key = process.env.ADZUNA_APP_KEY;
  const u = new URL('https://api.adzuna.com/v1/api/jobs/us/search/1');
  u.searchParams.set('app_id', id); u.searchParams.set('app_key', key); u.searchParams.set('results_per_page', '30');
  u.searchParams.set('what', q || 'analyst'); u.searchParams.set('max_days_old', '45');
  const city = /remote|anywhere/i.test(where) ? '' : (where || '').split(',')[0].trim();
  if (city) u.searchParams.set('where', city);
  const d = await getJSON(u.toString());
  const fmt = (n) => `$${Math.round(n / 1000)}k`;
  return (d.results || []).map((j) => ({
    id: `adzuna-${j.id}`, title: plain(j.title), company: j.company?.display_name || '', location: j.location?.display_name || '', remote: /remote/i.test(j.title + j.description),
    posted: j.created, url: j.redirect_url, level: '', description: plain(j.description),
    salary: j.salary_min ? `${fmt(j.salary_min)}${j.salary_max && j.salary_max !== j.salary_min ? `-${fmt(j.salary_max)}` : ''}` : '', source: 'Adzuna',
  }));
}

export const hasAdzuna = () => !!(process.env.ADZUNA_APP_ID && process.env.ADZUNA_APP_KEY);

export async function searchJobs(opts) {
  const o = { q: String(opts.q || '').slice(0, 80), where: String(opts.where || '').slice(0, 80), entry: !!opts.entry };
  const key = JSON.stringify(o); const hit = memo.get(key);
  if (hit && Date.now() - hit.t < ttl) return hit.v;
  const jobs = [], used = [], warn = [];
  const tasks = [];
  if (hasAdzuna()) tasks.push(['Adzuna', adzuna(o)]);
  tasks.push(['The Muse', muse(o)]);
  if (/remote/i.test(o.where)) tasks.push(['Remotive', remotive(o)]);
  const res = await Promise.allSettled(tasks.map((t) => t[1]));
  res.forEach((r, i) => { if (r.status === 'fulfilled' && r.value.length) { used.push(tasks[i][0]); jobs.push(...r.value); } else warn.push(`${tasks[i][0]} returned nothing`); });
  const seen = new Set();
  const uniq = jobs.filter((j) => j.url && j.title && !seen.has(j.url) && seen.add(j.url)).slice(0, 90);
  const v = { jobs: uniq, sources: used, warnings: warn, adzunaConfigured: hasAdzuna() };
  if (uniq.length) memo.set(key, { t: Date.now(), v });
  return v;
}
