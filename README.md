<div align="center">

<img src="docs/banner.svg" alt="Firstly: your first job, handled" width="100%"/>

<br/>

![Node](https://img.shields.io/badge/Node-18%2B-7b4dff?style=for-the-badge&labelColor=1b1240)
![React](https://img.shields.io/badge/React-19-35c8f5?style=for-the-badge&labelColor=1b1240)
![AI](https://img.shields.io/badge/AI-Claude-ff4d9d?style=for-the-badge&labelColor=1b1240)
![Course](https://img.shields.io/badge/UT%20Austin-OM%20286-2ee6a6?style=for-the-badge&labelColor=1b1240)

**Final project for OM 286 Digital Product & Process Management, UT Austin McCombs**
by Sofia Carballo, Cecilia Marenco and Luis Lomelin

</div>

---

## &#127919; The problem

First-job seekers juggle applications, resumes, interview prep and networking with no system, and no feedback. **Firstly** turns that mess into one weekly plan and makes progress feel like a game.

## &#10024; What it does

| | Feature | What it does |
|---|---|---|
| &#127968; | **Home** | Streak, weekly quests (auto-tracked), smart "next best moves", AI weekly game plan |
| &#127919; | **Job Tracker** | Kanban board. Per job: AI fit analysis, cover letter, follow-up and thank-you emails. Discover live listings |
| &#128196; | **Resume Lab** | Match score, missing keywords, bullet rewrites (never invents numbers), ATS tips. Upload PDF, Word or text |
| &#11088; | **STAR Stories** | Messy notes become a polished STAR story plus 30s/90s spoken versions and follow-up questions |
| &#127908; | **Interview Practice** | Mock interviewer with per-answer feedback (S/T/A/R check, score, stronger rewrite) |
| &#127793; | **Network Garden** | Contacts "wilt" if neglected. AI drafts messages and coffee-chat prep |
| &#9997;&#65039; | **LinkedIn Studio** | 3 post options per idea, plus headline and About section |
| &#128197; | **Weekly Plan** | AI-built week on a calendar. Tasks link to side quests and weekly goals. Reminders and .ics export |
| &#9889; | **Sparks and levels** | Points, levels (Beginner to Hired!), badges, adaptive weekly quests, penalties for missed tasks, and an "I'm hired!" celebration |

## &#127918; The game layer

| Action | Sparks |
|---|---|
| Apply to a job | +30 |
| Reach out to someone | +20 |
| Build a STAR story | +40 |
| Practice an answer | +25 |
| LinkedIn post | +20 |
| Interview / Offer | +60 / +150 |
| Missed planned task | negative Sparks (finishing late earns half) |

Levels: **Beginner** &#8594; **Learner** (100) &#8594; **Contender** (250) &#8594; **Interview Ready** (450) &#8594; **Standout** (700) &#8594; **Hired!** (1000)

## &#128640; Run it (Mac)

1. Install Node 18+ from [nodejs.org](https://nodejs.org) (or `brew install node`)
2. In Terminal, from this folder:
   ```bash
   cp .env.example .env        # then open .env and paste your Anthropic key
   node server.js
   ```
3. Open **http://localhost:3000** and click **"Try the demo student"**

No install is needed to *run* it: the app is pre-built in `dist/` and the server has zero dependencies.

## &#127916; Demo tips

- Every AI response is cached in `ai-cache.json`. Rehearse the demo once with Wi-Fi on and it replays instantly, even offline.
- Resize the browser to phone width to show the mobile layout.
- Status check: http://localhost:3000/api/status

## &#128736;&#65039; Editing the app

```bash
npm install      # first time only
npm run dev      # hot-reload at http://localhost:5173 (run `node server.js` in another tab too)
npm run build    # rebuild dist/ before running `node server.js`
```

All AI prompts live in `src/ai.js`. App state and Sparks rules are in `src/store.js`.

## &#128274; Secrets are never committed

`.env`, `users.json`, `sessions.json`, `userdata/`, `data.json` and `ai-cache.json` are in `.gitignore`. They hold the API key and students' data. Use `.env.example` as the template. Optional job listings: add a free [Adzuna](https://developer.adzuna.com) key to `.env`.

## &#127760; Hosting

Firstly is a Node server (accounts, per-student storage, and an AI proxy that keeps the API key off the browser), so it cannot run on GitHub Pages, which only serves static files. Run it locally, or deploy to a Node host such as Render or Railway and set `ANTHROPIC_API_KEY` as an environment variable.

<div align="center">

<sub>Built with React, Vite and a zero-dependency Node server. Colors and Sparks from the app itself.</sub>

</div>
