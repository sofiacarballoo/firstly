# 🚀 Firstly — your first job, handled

AI career copilot for students landing their first job. Final project for OM 286 Digital Product & Process Management (UT Austin McCombs) by Sofia Carballo, Cecilia Marenco and Luis Lomelin.

| Feature | What it does |
|---|---|
| 🏠 Home | Streak, weekly quests (auto-tracked), smart "next best moves", AI weekly game plan |
| 🎯 Job Tracker | Kanban board. Per job: AI fit analysis, cover letter, follow-up/thank-you emails |
| 📄 Resume Lab | Match score, missing keywords, bullet rewrites (never invents numbers), ATS tips |
| ⭐ STAR Stories | Messy notes → polished STAR story + 30s/90s spoken versions + follow-ups. Match to any question |
| 🎤 Interview Practice | Mock interviewer, per-answer feedback (S/T/A/R check, score, stronger rewrite) |
| 🌱 Network Garden | Contacts "wilt" if neglected. AI drafts messages, coffee-chat prep, who-to-target |
| ✍️ LinkedIn Studio | 3 post options per idea, plus headline + About section |
| 📅 Weekly Plan | AI-built week on a calendar; tasks link to side quests and weekly goals |
| ⚡ Sparks & levels | Points, levels (Beginner → Hired!), badges, adaptive weekly quests, late/missed-task penalties, "I'm hired!" celebration |

## Run it (Mac)

1. Install Node 18+ if needed: https://nodejs.org (LTS) or `brew install node`
2. In Terminal, from this folder:
   ```
   cp .env.example .env        # then open .env and paste your Anthropic key
   node server.js
   ```
3. Open http://localhost:3000

That's it — no install needed to *run* (the app is pre-built in `dist/`, the server has zero dependencies).

## Demo tips
- First screen → **"Try the demo student ✨"** loads Jane Doe with realistic data.
- Every AI response is **cached** in `ai-cache.json`. Rehearse the whole demo once with Wi-Fi on and it will replay instantly (and offline) later. Hit "Regenerate / Another version" buttons only when you want a fresh answer.
- Resize the browser to phone width (or Cmd+Opt+I → device toolbar) to show the mobile layout.
- Status check: http://localhost:3000/api/status

## Editing the app
```
npm install      # first time only
npm run dev      # hot-reload at http://localhost:5173 (run `node server.js` in another tab too)
npm run build    # rebuild dist/ before running `node server.js`
```
Change the app name in `src/App.jsx` (`NAME`) and `index.html`. All AI prompts are in `src/ai.js`.


## Accounts
Firstly now has accounts. Sign up with an email + password, fill in your profile (pick from lists or type your own), and the browser keeps you logged in until 7 days after your last visit. Each account's data lives in `userdata/` in this folder. "Try the demo student" logs into a ready-made demo account. Restart `node server.js` after pulling these changes.

## Resume upload & job discovery
- **Resume Lab** accepts PDF, Word (.docx) and text files. The text is extracted in the browser; the file itself is never uploaded.
- **Job Tracker > Discover jobs** searches live listings (The Muse + Remotive work with no setup). For more listings, get a free key at https://developer.adzuna.com and add `ADZUNA_APP_ID` and `ADZUNA_APP_KEY` to `.env`, then restart `node server.js`.
- Listings are ranked by fit against the student's profile (roles, skills, locations, entry-level signals) and can be saved straight into the tracker.

## Security: never commit secrets
`.env`, `users.json`, `sessions.json`, `userdata/`, `data.json` and `ai-cache.json` are in `.gitignore`. They hold your API key and students' data. Use `.env.example` as the template.

## Hosting
The app is a Node server (accounts, per-student storage, AI proxy that keeps the API key off the browser), so it cannot run on GitHub Pages, which only serves static files. Run it locally (above), or deploy the repo to a Node host such as Render or Railway and set `ANTHROPIC_API_KEY` as an environment variable there.
