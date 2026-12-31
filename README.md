# Alumnx AI Labs Assistant

A WhatsApp-style web agent built for the Alumnx AI FDE Talent Hunt. It answers questions from the Alumnx Knowledge Base, matches jobs to a resume, and shows feedback, sentiment and token cost on a dashboard.

**Live app:** https://fde-hunt-hackathon.vercel.app (the test login is in the submission form). The backend is on a free host, so the first login can take a minute.

## The problem
People exploring Alumnx need correct answers about its programs and relevant jobs, in a chat they already know how to use. The team needs to see what people ask, whether they are satisfied and what each answer costs.

## Features
- **Knowledge chat:** answers from the Knowledge Base only, says when it does not know, handles follow-ups.
- **Jobs:** search by typing, or upload a PDF/DOCX resume to get up to 5 jobs with a match score, reason, missing skills and portal link.
- **History:** conversations are stored in the database and can be reopened from any device.
- **Feedback:** Happy, Neutral or Not happy. Unrated replies are judged by AI and labelled separately.
- **Dashboard:** question types, sentiment, feedback source, token and cost trend, per-conversation and stage-wise usage.

## Architecture
```mermaid
flowchart TD
  UI[React chat] --> API[FastAPI with login]
  API -->|message| U[LangGraph: intent, rewrite, question type]
  U -->|knowledge| KB[Search pgvector, answer from chunks]
  U -->|jobs| JS[MCP keyword search]
  U -->|followup| FU[Advise from chat history]
  U -->|greeting| GR[Greeting]
  API -->|resume| RS[Extract text, profile, MCP search, rank]
  KB & JS & FU & GR & RS --> DB[(Supabase)]
  DB --> DASH[Dashboard]
```

## Technical decisions
| Choice | Reason |
| --- | --- |
| gemini-3.1-flash-lite for all text steps | Low cost, and enough for routing, grounded answers and ranking |
| gemini-embedding-2, 768 dimensions | Flash-Lite does not create embeddings |
| Supabase Postgres with pgvector | Chats, costs and vectors live in one database; no separate vector service |
| Heading-based chunks (about 500 tokens, 50 overlap) | Keeps related facts together |
| Table rows written as "Column: value" | Fee questions failed when rows lost their headings |
| Top 6 chunks | Sends a few relevant sections instead of the whole document |
| Intent, rewrite and question type in one call | Saves a model call |
| LangGraph for chat routing | Each kind of request is a small, separate step |
| Fixed pipeline for resumes | The steps never change, so no routing is needed |
| Job score: skills 50, experience 30, role 20 | Skills matter most. The model rates each part and the code adds them |

## Cost
Measured during testing: a knowledge answer costs about $0.0003 to $0.0004, and a resume match about $0.002. Embedding tokens are estimated from text length. Costs use $0.25 (input) and $1.50 (output) per million tokens.

## Security and privacy
- Keys and the MCP link are kept in environment variables.
- The app requires a login, and database tables have row level security enabled.
- Only PDF and DOCX files up to 5 MB are accepted. The app does not store the file.
- Resume text is sent to Gemini (through the hunt's proxy, which the organisers can see) and to the Alumnx Jobs portal. Job results are saved in the chat.
- Only the two job search tools are called. `post_job` is never used.
- Job links that the portal did not return are dropped.

## Run it locally
Needs Python 3.10+, Node 20.19+ or 22.12+, and a Supabase project.

1. Run `backend/schema.sql` in the Supabase SQL Editor.
2. Copy `backend/.env.example` to `backend/.env` and fill it in.
3. Backend:
```bash
cd backend
python -m venv venv
source venv/Scripts/activate   # macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
python ingest.py               # loads kb.md, run once
uvicorn main:app --reload
```
4. Frontend, in a second terminal:
```bash
cd frontend
npm install
npm run dev
```
Open http://localhost:5173.

## Project layout
| File | Purpose |
| --- | --- |
| `backend/agent.py` | LangGraph chat routing |
| `backend/ask.py` | Gemini calls and token logging |
| `backend/resume.py` | Resume parsing, job search and ranking |
| `backend/analytics.py` | Feedback, sentiment and dashboard data |
| `backend/main.py`, `auth.py` | API and login |
| `frontend/src` | Chat, dashboard and login screens |

## Known limitations
- The portal can return a job that has since closed.
- There is one shared test login, so everyone who logs in sees the same chats.
- AI sentiment is judged when the dashboard loads, a few replies at a time.