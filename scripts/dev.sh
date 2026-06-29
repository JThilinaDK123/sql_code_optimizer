#!/usr/bin/env bash
# Starts the backend (FastAPI) and frontend (Next.js) together.
# Usage: ./scripts/dev.sh   (run from the project root)
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

# --- backend ---
cd "$ROOT/backend"
if [ ! -d .venv ]; then
  echo "[setup] creating Python venv…"
  python3 -m venv .venv
fi
source .venv/bin/activate
pip install -q -r requirements.txt
if [ ! -f .env ]; then
  cp .env.example .env
  echo "[setup] created backend/.env — add your GROQ_API_KEY to it."
fi
echo "[run] backend → http://localhost:8000"
uvicorn app.main:app --reload --port 8000 &
BACK_PID=$!

# --- frontend ---
cd "$ROOT/frontend"
if [ ! -d node_modules ]; then
  echo "[setup] installing node modules…"
  npm install
fi
if [ ! -f .env.local ]; then
  cp .env.local.example .env.local
fi
echo "[run] frontend → http://localhost:3000"
npm run dev &
FRONT_PID=$!

trap "kill $BACK_PID $FRONT_PID 2>/dev/null" EXIT
wait
