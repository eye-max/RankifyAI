# AI Resume Screening Automation

Upload a resume, paste a job description, and get an AI-generated structured
candidate profile, a JD-match score with reasoning, and an automatic HR
summary email — all from a Node.js pipeline.

## Workflow

```
Resume Upload (.pdf / .docx / .txt)
      ↓
Extract Text (pdf-parse / mammoth)
      ↓
AI Structured Extraction (Groq, validated with Zod)
      ↓
JD Matching & Scoring (skills matched/missing, experience fit, red flags)
      ↓
Email HR Summary (Nodemailer, HTML report)
```

## Why this is more than a single API call

- **Structured extraction, not just a summary.** The resume is parsed into a
  strict JSON schema (name, contact info, skills, work history, education)
  and validated with `zod`. If the AI returns malformed JSON, the request is
  retried automatically before failing loudly.
- **JD-aware scoring.** The score isn't a generic "resume quality" number —
  it's computed against the specific job description you provide, returning
  matched skills, missing skills, experience fit, and red flags, with a
  written rationale.
- **Real automation, not a script.** This runs as an Express server with a
  small upload UI, so it behaves like an actual internal HR tool, not a
  one-off CLI.

## Project structure

```
resume-screener/
├── src/
│   ├── index.js        # Express server + pipeline orchestration
│   ├── extractText.js  # PDF/DOCX/TXT text extraction
│   ├── aiClient.js      # Groq calls for extraction + scoring (with retry/validation)
│   ├── schemas.js       # Zod schemas for candidate profile + score
│   └── emailer.js       # Nodemailer HTML email builder/sender
├── public/
│   └── index.html      # Upload form + results UI
├── uploads/             # Temp storage for uploaded files (auto-cleaned)
├── .env.example
└── package.json
```

## Setup (VS Code)

1. Open this folder in VS Code.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Copy `.env.example` to `.env` and fill in:
   - `GROQ_API_KEY` — from [console.groq.com](https://console.groq.com)
   - `SMTP_USER` / `SMTP_PASS` — e.g. a Gmail address + an
     [App Password](https://myaccount.google.com/apppasswords) (not your
     regular password)
   - `HR_EMAIL` — where the summary gets sent
4. Run the server:
   ```bash
   npm start
   ```
   or for auto-reload during development:
   ```bash
   npm run dev
   ```
5. Open `http://localhost:3000` in your browser, upload a resume, paste a
   job description, and click **Run screening**.

## API

`POST /api/screen` — multipart form with fields:
- `resume` — the file (.pdf, .docx, or .txt)
- `jobDescription` — plain text

Returns:
```json
{
  "fileName": "jane_doe_resume.pdf",
  "candidate": { "name": "...", "skills": ["..."], "...": "..." },
  "score": {
    "overall_score": 78,
    "matched_skills": ["..."],
    "missing_skills": ["..."],
    "experience_fit": "good-fit",
    "red_flags": [],
    "reasoning": "..."
  },
  "emailStatus": "sent",
  "processedAt": "2026-06-25T..."
}
```

`GET /api/history` — returns the in-memory list of past screenings (resets
on server restart; swap in SQLite/Postgres for persistence — see ideas
below).

## Ideas for extending this further (good for a v2 portfolio writeup)

- **Batch mode**: accept a folder/zip of resumes, rank them against one JD.
- **Persistence**: store results in SQLite via `prisma` instead of memory.
- **Queueing**: move AI calls to a `bullmq` + Redis queue so the upload
  endpoint responds instantly and processing happens in the background.
- **Bias mitigation**: strip name/photo before scoring, log full reasoning
  for auditability.
- **Dashboard**: a simple ranked-candidates view per job posting.

## Tech stack

Node.js, Express, Multer, pdf-parse, mammoth, Groq SDK, Zod, Nodemailer
