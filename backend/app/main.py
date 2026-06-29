"""FastAPI application entrypoint."""
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import Base, engine
from app.routers import chat, engine as engine_router, projects


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Create all tables. No vector extension needed — similarity is computed
    # in Python, so this works on SQLite (default) and PostgreSQL alike.
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield
    await engine.dispose()


app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description=(
        "AI-powered PostgreSQL query optimization workspace. "
        "Never connects to a user's production database."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(projects.router)
app.include_router(engine_router.router)
app.include_router(chat.router)


@app.get("/api/health", tags=["meta"])
async def health():
    return {
        "status": "ok",
        "app": settings.app_name,
        "model": settings.groq_model,
        "groq_configured": bool(settings.groq_api_key),
    }
