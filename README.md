# AI SQL Optimizer Workspace

An AI-powered workspace for optimizing **PostgreSQL** queries — built for senior
data analysts, data engineers, and database developers.

Its defining principle: **the application never connects to a database.** You
paste in the SQL, the schema, the indexes, the statistics, and (optionally) an
`EXPLAIN` plan. The AI returns an optimized query, a GitHub-style diff, index
suggestions, and a plain-language explanation of every change. Project memory
persists across sessions — without ever touching your production data.

Runs with **no Docker and no database server**: the app stores its own data in a
local SQLite file by default, and you drop straight into the optimizer with no
setup screen.

---

## Contents

1. [What you get](#what-you-get)
2. [Architecture](#architecture)
3. [Prerequisites](#prerequisites)
4. [Quick start (one script)](#quick-start-one-script)
5. [Manual setup (two terminals)](#manual-setup-two-terminals)
6. [Getting a Groq API key](#getting-a-groq-api-key)
7. [Configuration](#configuration)
8. [How it works](#how-it-works)
9. [API reference](#api-reference)
10. [Using PostgreSQL instead of SQLite (optional)](#using-postgresql-instead-of-sqlite-optional)
11. [Production notes](#production-notes)
12. [Troubleshooting](#troubleshooting)
13. [Security & compliance](#security--compliance)
14. [Scope](#scope)
15. [Project structure](#project-structure)

---

## What you get

| Feature | Where |
|---|---|
| SQL optimization (rewrite + rationale) | **Optimize** tab |
| SQL explanation | **Explain** tab |
| Index suggestions | part of the optimize result |
| EXPLAIN / EXPLAIN ANALYZE analysis | optional input on optimize/explain |
| SQL version comparison + GitHub-style diff | **Compare** tab |
| Project conversation memory | **Chat** tab (semantic recall) |
| Database metadata storage (no live DB) | metadata sidebar |
| Optimization history & versioning | recorded per run |

The system **will not** connect to PostgreSQL, execute SQL, modify databases,
request credentials, or read production data — by design.

---

## Architecture

```
+--------------------------------------------------------------+
|                        Your browser                          |
|   Next.js + React + TypeScript + Tailwind + Monaco Editor     |
+-------------------------------+------------------------------+
                                |  HTTP (JSON)
                                v
+--------------------------------------------------------------+
|                    FastAPI backend (Python)                  |
|  routers (projects . engine . chat)                          |
|  services (groq . embeddings . memory . diff)                |
+-----------+------------------+-------------------+-----------+
            | LLM inference     | embeddings        | app data
            v                   | (local, ONNX)     v
       +---------+              v            +-------------------+
       |  Groq   |        +----------+       |  SQLite file       |
       |  API    |        | fastembed|       |  (or PostgreSQL)   |
       +---------+        +----------+       +-------------------+
```

The store on the right is the application's *own* data (projects, metadata,
memory) — never the user's production database. Embeddings are computed locally
and similarity search runs in Python, so **no vector database extension is
needed**.

**Stack:** Next.js · React · TypeScript · Tailwind CSS · Monaco Editor ·
FastAPI · Groq API · SQLite (PostgreSQL optional).

---

## Prerequisites

- **Python 3.11+** (`python3 --version`)
- **Node.js 20+** and npm (`node --version`)
- A **Groq API key** (free — see below)
- That's it. No Docker, no database server.

---

## Quick start (one script)

From the project root:

```bash
# macOS / Linux
./scripts/dev.sh
```

```powershell
# Windows (PowerShell)
./scripts/dev.ps1
```

The script creates a Python virtualenv, installs dependencies, installs the
frontend packages, copies the example env files, and starts both servers:

- Frontend -> http://localhost:3000
- Backend  -> http://localhost:8000 (API docs at `/docs`)

Before your first AI request, open **`backend/.env`** and set your Groq key:

```
GROQ_API_KEY=gsk_your_key_here
```

Then refresh. You'll land directly in the optimizer — no workspace to create.

> **First request note:** the backend downloads a small (~130 MB) embedding model
> the first time it needs to embed text, then caches it. If that download can't
> happen (e.g. you're offline), the app still works — memory just falls back to
> recent-message recall instead of semantic search.

---

## Manual setup (two terminals)

If you'd rather run each side yourself:

**Terminal 1 — backend**

```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env            # then add GROQ_API_KEY
uvicorn app.main:app --reload --port 8000
```

The backend creates `sqlopt.db` and all tables on first start — no migrations to
run. Open http://localhost:8000/docs to explore the API.

**Terminal 2 — frontend**

```bash
cd frontend
npm install
cp .env.local.example .env.local
npm run dev
```

Open http://localhost:3000.

---

## Getting a Groq API key

1. Go to **https://console.groq.com/keys**.
2. Sign in and create a new API key (starts with `gsk_`).
3. Put it in `backend/.env` as `GROQ_API_KEY=`.

The default model is `llama-3.3-70b-versatile`. Change `GROQ_MODEL` in
`backend/.env` to use a different model your account can access; the optimizer
relies on JSON mode, so pick a model that supports it.

---

## Configuration

**Backend** (`backend/.env`):

| Variable | Default | Purpose |
|---|---|---|
| `GROQ_API_KEY` | — | **Required** for AI features. |
| `GROQ_MODEL` | `llama-3.3-70b-versatile` | Model used for all AI calls. |
| `DATABASE_URL` | `sqlite+aiosqlite:///./sqlopt.db` | App data store. |
| `EMBEDDING_MODEL` | `BAAI/bge-small-en-v1.5` | Local embedding model. |
| `CORS_ORIGINS` | `http://localhost:3000` | Allowed frontend origins. |
| `ENVIRONMENT` | `development` | `production` quiets logging. |

**Frontend** (`frontend/.env.local`):

| Variable | Default | Purpose |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000` | Where the browser calls the API. |

> `NEXT_PUBLIC_API_URL` is read at build time for production builds. In `npm run
> dev` it's picked up live. If you deploy the frontend behind a domain, set it to
> the public backend URL and rebuild.

---

## How it works

**Optimization.** The optimize endpoint builds a prompt from your SQL, the
project's stored metadata, the database profile, any pasted `EXPLAIN` output, and
the most relevant snippets recalled from project memory. Groq returns a strict
JSON object (rewritten SQL, explanation, change list, index suggestions,
estimated gain), stored as a versioned record and rendered with a diff.

**Memory.** Every chat turn and optimization is embedded locally with
`fastembed` (an ONNX model — no text leaves the machine to be embedded) and
stored as JSON. On each request the app runs an in-Python cosine-similarity
search to recall the most relevant prior context for that project. This persists
across sessions without any database connection.

**Metadata.** Table DDL, index definitions, and statistics you paste are stored
as plain text per project and injected into prompts as context — descriptions,
not live data.

**Diff.** Version comparison uses Python's `difflib` to produce a line-level,
GitHub-style add/remove/context diff.

---

## API reference

Base URL `http://localhost:8000`. Interactive docs at `/docs`.

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/health` | Liveness + whether Groq is configured |
| `GET` | `/api/projects/default` | Get (or create) the default workspace |
| `GET` | `/api/projects` | List projects |
| `POST` | `/api/projects` | Create a project |
| `GET`/`PATCH`/`DELETE` | `/api/projects/{id}` | Read / update / delete |
| `GET`/`POST` | `/api/projects/{id}/metadata` | List / add metadata |
| `DELETE` | `/api/projects/{id}/metadata/{itemId}` | Delete a metadata item |
| `POST` | `/api/projects/{id}/optimize` | Optimize a query |
| `POST` | `/api/projects/{id}/explain` | Explain a query / plan |
| `POST` | `/api/projects/{id}/diff` | Diff two SQL versions |
| `GET` | `/api/projects/{id}/optimizations` | Optimization history |
| `GET`/`POST` | `/api/projects/{id}/chat` | Conversation history / send message |

**Example — optimize a query against the default workspace:**

```bash
PID=$(curl -s http://localhost:8000/api/projects/default \
  | python3 -c "import sys,json;print(json.load(sys.stdin)['id'])")

curl -s -X POST http://localhost:8000/api/projects/$PID/optimize \
  -H 'Content-Type: application/json' \
  -d '{"title":"orders by customer",
       "sql":"SELECT * FROM orders WHERE customer_id IN (SELECT customer_id FROM customers WHERE country='\''LK'\'') ORDER BY created_at DESC;"}'
```

---

## Using PostgreSQL instead of SQLite (optional)

SQLite is the zero-setup default and is fine for single-user local work. To use
PostgreSQL (e.g. for a shared/server deployment):

1. Uncomment `asyncpg` in `backend/requirements.txt` and reinstall.
2. Set `DATABASE_URL` in `backend/.env`:
   ```
   DATABASE_URL=postgresql+asyncpg://user:pass@localhost:5432/sqlopt
   ```
3. Restart the backend — tables are created automatically.

No `pgvector` extension is required; similarity search runs in Python either way.

---

## Production notes

- **Backend:** run under a process manager (systemd, supervisor, pm2) with
  `uvicorn app.main:app --host 0.0.0.0 --port 8000` (drop `--reload`). Put it
  behind nginx/Caddy for TLS. Set `ENVIRONMENT=production` and a real
  `CORS_ORIGINS`.
- **Frontend:** `npm run build && npm run start`, or deploy to Vercel/Netlify
  with `NEXT_PUBLIC_API_URL` pointing at your backend.
- **Data:** for more than single-user use, switch to PostgreSQL (above). Back up
  `sqlopt.db` (or your Postgres) — it holds projects, metadata, and memory.
- **Secrets:** keep `GROQ_API_KEY` out of source control (it's in `.gitignore`).

---

## Troubleshooting

**"Can't reach the API" on load.** The backend isn't running, or
`NEXT_PUBLIC_API_URL` is wrong. Start the backend and confirm
http://localhost:8000/api/health returns ok.

**`groq_configured: false` / 502 from optimize.** `GROQ_API_KEY` isn't set in
`backend/.env`. Add it and restart uvicorn.

**First optimize/chat call is slow.** The embedding model is downloading on first
use; later calls are fast. Fully offline, it skips embeddings and uses recency
recall.

**CORS error in the browser.** Make sure `backend/.env` `CORS_ORIGINS` includes
your frontend origin (`http://localhost:3000`).

**Ports busy.** Change the backend port (`uvicorn ... --port 8010`) and set
`NEXT_PUBLIC_API_URL` to match; change the frontend port with
`npm run dev -- -p 3010`.

**Model returned invalid JSON.** Rare; retry or switch `GROQ_MODEL` to one with
reliable JSON support.

---

## Security & compliance

- **No connectivity to user databases.** The app never opens a connection to,
  executes against, or reads from your database. There's no field for a
  production connection string, and credentials are never requested.
- **Embeddings stay local.** Query text is embedded in-process; it isn't sent to
  a third-party embedding API.
- **Only prompt text reaches Groq.** SQL and metadata you submit for optimization
  are sent to Groq for inference, as with any LLM feature. Review Groq's
  data-handling terms and avoid pasting secrets into queries.
- **Your data, your machine.** Projects, metadata, and memory live in your local
  SQLite file (or your own Postgres).

---

## Scope

**Implemented (v1):** SQL optimization, explanation, index suggestions, EXPLAIN
analysis, version comparison with GitHub-style diff, project memory, metadata
storage, optimization history/versioning, and the workspace UI with the Monaco
editor.

**Future (per the SRS, not yet built):** AI-generated SQL documentation, SQL
linting, performance benchmarking, PDF export of reports, shared team workspaces,
prompt templates, voice input, custom optimization rules, support for SQL Server
/ Oracle / MySQL, and a plugin architecture.

---

## Project structure

```
ai-sql-optimizer/
|-- README.md
|-- scripts/
|   |-- dev.sh                # macOS/Linux: set up + run both servers
|   +-- dev.ps1               # Windows: same
|-- backend/
|   |-- requirements.txt
|   |-- .env.example
|   +-- app/
|       |-- main.py           # FastAPI app + table creation on startup
|       |-- config.py         # env-driven settings (SQLite default)
|       |-- database.py       # async SQLAlchemy engine/session
|       |-- models.py         # Project, MetadataItem, Message, Optimization
|       |-- schemas.py        # Pydantic request/response models
|       |-- routers/          # projects, engine (optimize/explain/diff), chat
|       |-- services/         # groq, embeddings, memory, diff
|       +-- prompts/          # system + task prompts
+-- frontend/
    |-- package.json
    |-- .env.local.example
    |-- tailwind.config.js
    |-- app/
    |   |-- page.tsx          # loads the default workspace directly
    |   +-- projects/[id]/    # deep-link route (reuses Workspace)
    |-- components/           # Workspace, SqlEditor, DiffViewer, ...
    +-- lib/api.ts            # typed API client
```

---

Built to the AI SQL Optimizer Workspace SRS v1.0 (June 2026).
#   s q l _ c o d e _ o p t i m i z e r  
 