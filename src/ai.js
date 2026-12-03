// All AI prompts live here. Each call goes through our local server -> Claude.
import { track } from './store.js';
export async function ask({ system, messages, json = false, max = 2000, fresh = false }) {
  let r; const t0 = Date.now();
  try {
    r = await fetch('/api/ai', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ system, messages, json, max, fresh }) });
  } catch { throw new Error('Cannot reach the server. Is it running? (npm start)'); }
  if (r.status === 401) { try { window.dispatchEvent(new Event('firstly:unauth')); } catch {} throw new Error('Your session expired. Please log in again.'); }
  const out = await r.json();
  if (out.error) throw new Error(out.error);
  track('ai', { ms: Date.now() - t0, json: !!json });
  return out.data;
}
const one = (opts, user) => ask({ ...opts, messages: [{ role: 'user', content: user }] });

const L = (v) => (Array.isArray(v) ? v.join(', ') : v) || 'N/A';
export const who = (p) => `STUDENT PROFILE
Name: ${p.name || 'N/A'} | School: ${p.school || 'N/A'} | Major: ${p.major || 'N/A'} | Graduating: ${p.gradDate || 'N/A'} | Experience: ${p.level || 'N/A'}
Target roles: ${L(p.targetRoles)} | Industries: ${L(p.industries)} | Locations: ${L(p.location)} | Job search: ${p.timeline || 'N/A'}
Goals: ${L(p.goals)} | Interests: ${L(p.interests)}
Skills: ${L(p.skills)}
About: ${p.bio || 'N/A'}`;

const COACH = `You are a sharp, warm, practical career coach for college students and new grads landing their FIRST job. You are specific, never generic. You give concrete wording the student can use immediately, you never invent facts about the student (if a metric is missing, put a clear [ADD NUMBER] placeholder rather than making one up), and you write the way a smart 22-year-old actually talks — no corporate buzzword soup. BREVITY: keep every answer tight and skimmable. Lead with the single most useful point, use short sentences, no filler or restating the question, and keep lists to the 3 strongest items unless more are clearly needed. The app has a Read more button for detail, so put the essentials first.`;

export const analyzeResume = (profile, resume, jd, fresh) => one({ system: COACH, json: true, max: 3500, fresh },
`${who(profile)}

RESUME:
${resume}

TARGET JOB DESCRIPTION (may be empty — if empty do a general entry-level review for the target roles above):
${jd || '(none)'}

Return JSON:
{
 "score": number 0-100 (honest match/readiness score),
 "verdict": "one punchy sentence",
 "strengths": ["3-4 specific strengths"],
 "gaps": ["3-5 specific gaps vs. the job"],
 "missingKeywords": ["keywords from the JD missing from the resume (empty array if no JD)"],
 "summary": "a 2-3 line tailored professional summary for the top of the resume",
 "bullets": [ {"original": "weak bullet copied exactly from the resume", "improved": "rewritten with strong verb + what + measurable result (use [ADD NUMBER] if a metric isn't known)", "why": "short reason"} ] (4-6 of the weakest bullets),
 "atsTips": ["2-3 formatting/ATS tips"]
}`);

export const structureStory = (profile, title, raw, fresh) => one({ system: COACH, json: true, max: 2500, fresh },
`${who(profile)}

The student described an experience in rough words. Turn it into a polished interview story using the STAR method, using ONLY facts they gave (never fabricate numbers; flag missing ones).

Title hint: ${title || '(none)'}
Raw notes:
${raw}

Return JSON:
{
 "title": "short memorable title",
 "tags": ["2-4 competencies like Leadership, Teamwork, Conflict, Problem solving, Initiative, Failure/learning, Communication, Analytical thinking, Adaptability"],
 "star": {"situation":"1-2 sentences","task":"1-2 sentences","action":"2-4 sentences with 'I' not 'we', specific steps","result":"1-2 sentences, quantified where the student gave numbers"},
 "short": "a 30-45 second spoken version (~90 words), natural and confident",
 "long": "a 90 second spoken version (~200 words)",
 "weak": ["what is missing or weak in this story (e.g. no metric, vague action) with a question to ask themself to fix it"],
 "followUps": ["3 follow-up questions an interviewer might ask"]
}`);

export const answerQuestion = (profile, question, stories, fresh) => one({ system: COACH, json: true, max: 2000, fresh },
`${who(profile)}

STORY BANK (id: summary):
${stories.map((s) => `${s.id}: ${s.title} [${(s.tags || []).join(', ')}] — ${s.star?.situation} ${s.star?.action} ${s.star?.result}`).join('\n') || '(empty)'}

Interview question: "${question}"

Pick the single best story from the bank and craft a tailored ~45-60 second answer that answers THIS question directly (don't just recite the story). If no story fits well, set storyId to null and suggest what kind of experience to develop.

Return JSON: {"storyId": "id or null", "why": "why this story fits (1 sentence)", "answer": "the spoken answer", "tips": ["2 delivery tips"], "gap": "if no fit: what story to build, else empty string"}`);

export const interviewTurn = (profile, mode, job, history, fresh) => ask({ system: `${COACH}
You are running a realistic mock interview. Mode: ${mode}. ${job ? `The student is interviewing for: ${job.title} at ${job.company}. Job description: ${job.jd}` : 'Generic entry-level interview.'}
${who(profile)}

PROTOCOL: Every reply must be JSON: {"question": "the next interview question", "feedback": null or {"score": 1-10, "star": {"situation":bool,"task":bool,"action":bool,"result":bool} (only meaningful for behavioral answers, otherwise all true), "strengths":["2 specific things done well"], "improve":["2-3 specific fixes"], "rewrite":"a stronger version of THEIR answer, using only facts they gave, ~80 words"}}.
If the user message is "START", set feedback to null and ask the first question (mix of common first-job interview questions; keep each question short and realistic). Otherwise give honest, kind, specific feedback on the answer they just gave, then ask a NEW next question.`, json: true, max: 1800, fresh,
  messages: history });

export const draftNetworking = (profile, contact, kind, extra, fresh) => one({ system: COACH, max: 700, fresh },
`${who(profile)}

Write a ${kind} message to:
${contact.name}, ${contact.role} at ${contact.company}. How we know each other: ${contact.how}. Notes: ${contact.notes || 'none'}.
Days since last contact: ${contact.lastContact ? Math.floor((Date.now() - new Date(contact.lastContact)) / 864e5) : 'never'}.
Extra context from the student: ${extra || 'none'}

Rules: under 110 words, human and specific (reference something real from the notes), one clear low-pressure ask, no flattery overload, no "I hope this email finds you well". Output ONLY the message, with a subject line first if it's an email-style note.`);

export const coffeeChatPrep = (profile, contact, fresh) => one({ system: COACH, json: true, max: 1500, fresh },
`${who(profile)}

Prepare the student for a 20-minute informational chat with ${contact.name}, ${contact.role} at ${contact.company}. Notes: ${contact.notes || 'none'}.
Return JSON: {"opener":"how to open (30s intro about the student)","questions":["7 great, specific questions ordered from warm-up to deeper"],"avoid":["3 things not to do"],"closeAsk":"the graceful closing ask (intro to someone / advice on next step)","followUp":"one line on what to send within 24h"}`);

export const targetPeople = (profile, fresh) => one({ system: COACH, json: true, max: 1500, fresh },
`${who(profile)}

Who should this student be networking with to land their first job? Return JSON: {"people":[ {"who":"type of person (e.g. 'Alumni 1-3 years out working as Product Analysts')","why":"why they're valuable","search":"an exact LinkedIn search string or filter combo to find them","opener":"one-line opener to send"} ]} with 6 entries, mixing alumni, peers 1-3 yrs ahead, hiring managers, recruiters, and professors/clubs.`);

export const writePosts = (profile, kind, tone, topic, fresh) => one({ system: COACH, json: true, max: 2500, fresh },
`${who(profile)}

Write 3 DIFFERENT LinkedIn post options for a student. Post type: ${kind}. Tone: ${tone}.
What it's about (student's raw notes):
${topic}

Rules: strong first line hook (no "I'm thrilled/humbled to announce"), short paragraphs, specific details from the notes, ends with a natural question or call-to-action, 90-170 words, max 3 hashtags, no emojis overload (0-2). Never invent facts.
Return JSON: {"posts":[{"angle":"label for this angle","hook":"first line","body":"full post text including the hook as the first line","hashtags":["#..."],"why":"why this works in one line"}]}`);

export const writeBrand = (profile, resume, fresh) => one({ system: COACH, json: true, max: 1800, fresh },
`${who(profile)}
${resume ? `Resume:\n${resume}\n` : ''}
Write the student's LinkedIn profile text. Return JSON: {"headlines":["3 headline options under 220 chars, with keywords recruiters search for, not just 'Student at X'"],"about":"an About section, ~150 words, first person, starts with a hook, mentions skills and what they're looking for, ends with how to reach out","featured":["3 ideas for items to feature on the profile"],"bannerTip":"one tip for the banner/photo"}`);

export const analyzeJob = (profile, resume, job, fresh) => one({ system: COACH, json: true, max: 2200, fresh },
`${who(profile)}
Resume:
${resume || '(not provided)'}

Job: ${job.title} at ${job.company}
Description:
${job.jd || '(not provided)'}

Return JSON: {"fit":number 0-100,"headline":"honest one-line take","whyYou":["3 reasons this student is a fit, tied to real resume/profile facts"],"risks":["2-3 honest gaps and how to address each"],"talkingPoints":["4 things to emphasize in application/interview"],"questionsToAsk":["4 smart questions to ask the employer"],"nextSteps":["3 concrete next actions with timing"]}`);

export const writeJobDoc = (profile, resume, job, kind, fresh) => one({ system: COACH, max: 1200, fresh },
`${who(profile)}
Resume:
${resume || '(not provided)'}

Job: ${job.title} at ${job.company}
Description:
${job.jd || '(not provided)'}
Notes: ${job.notes || 'none'}

Write: ${kind}.
Rules: specific to THIS company and role, uses real facts from the resume only, confident not desperate, under ${kind.toLowerCase().includes('cover') ? '230' : '120'} words, no clichés ("passionate team player", "I am writing to apply"). Output only the text (with a subject line first for emails).`);

export const weeklyPlan = (profile, snapshot, dates, fresh) => one({ system: COACH, json: true, max: 4000, fresh },
`${who(profile)}

Current progress snapshot:
${snapshot}

The next 7 days (plan exactly these dates):
${dates.map((d) => `${d.date} (${d.dow})`).join('\n')}

Build this student's calendar for the week. Tie it to their Weekly quest goals (aim for tasks that fill the remaining gap, using kind apply/outreach/story/practice/post) and give each past-due side quest its own task, with the exact company or person name in the title (e.g. "Follow up with Dell Technologies"). It MUST reflect BOTH (1) their initial setup: goals, target roles, industries, experience level, graduation date and where they are in the job search (e.g. "Already applying" means more applications and follow-ups, "Just exploring" means research, networking and story-building), AND (2) their real progress: what is behind on weekly quests, overdue contacts, stale applications to follow up on, interviews coming up, tasks they skipped last week (reschedule the important ones, don't just repeat), and what is already on their calendar (do not duplicate it). Name real companies and contacts from the snapshot when relevant. 1-3 suggestions per weekday, 0-2 on the weekend, each 15-45 minutes, at realistic times between 08:00 and 20:00 spread through the day, and sized so the week is doable.
Return JSON: {"coachNote":"2 encouraging but honest sentences on where they stand","focus":"the ONE thing that will move the needle most this week","days":[{"date":"YYYY-MM-DD","suggestions":[{"title":"specific action, under 70 chars","why":"short reason tied to their goals or progress","time":"HH:MM 24h","minutes":20,"kind":"apply|outreach|story|practice|post|resume|other"}]}]} with one entry per date above.`);

// Reads a resume and returns profile fields so setup can pre-fill. Uses ONLY what is written in the resume.
export const profileFromResume = (resume, levels, months) => one({
  system: 'You extract structured facts from a resume. Use ONLY what is written there. Never guess; leave a field empty if it is not stated.',
  json: true, max: 1500,
}, `Resume:
${resume.slice(0, 12000)}

Return JSON with these fields:
{"name":"full name or empty","school":"most recent university name ONLY, like University of Texas at Austin (no college or department), or empty","major":"field of study ONLY, like Business Analytics or Industrial Engineering (no words like Master of Science or B.S.), or empty",
"level":"EXACTLY one of ${JSON.stringify(levels)} based on the work history shown, or empty",
"gradMonth":"one of ${JSON.stringify(months)} or empty","gradYear":"4-digit year or empty",
"skills":["up to 12 skills and tools named in the resume"],"targetRoles":["up to 3 job titles that fit this person's background"],
"industries":["up to 3 industries from their experience"],"interests":["up to 4 interests only if listed"],
"experience":"2 short sentences summarizing their experience, using only resume facts"}`);
