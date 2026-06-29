# Starts backend and frontend in separate PowerShell windows.
# Usage (from project root):  ./scripts/dev.ps1
$root = Split-Path $PSScriptRoot -Parent

# backend
Start-Process powershell -ArgumentList @"
cd '$root\backend'
if (-Not (Test-Path .venv)) { python -m venv .venv }
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
if (-Not (Test-Path .env)) { Copy-Item .env.example .env; Write-Host 'Add GROQ_API_KEY to backend\.env' }
uvicorn app.main:app --reload --port 8000
"@

# frontend
Start-Process powershell -ArgumentList @"
cd '$root\frontend'
if (-Not (Test-Path node_modules)) { npm install }
if (-Not (Test-Path .env.local)) { Copy-Item .env.local.example .env.local }
npm run dev
"@

Write-Host 'Backend: http://localhost:8000   Frontend: http://localhost:3000'
