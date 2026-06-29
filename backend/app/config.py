"""Application configuration loaded from environment variables."""
from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # --- Core ---
    app_name: str = "AI SQL Optimizer Workspace"
    environment: str = "development"
    debug: bool = True

    # --- Database (the app's OWN store, never the user's production DB) ---
    # Default is a local SQLite file — zero external services required.
    # To use PostgreSQL instead, set DATABASE_URL to a
    # postgresql+asyncpg://... DSN (pgvector is NOT required; similarity is
    # computed in Python).
    database_url: str = "sqlite+aiosqlite:///./sqlopt.db"

    # --- Groq (LLM inference) ---
    groq_api_key: str = ""
    groq_model: str = "llama-3.3-70b-versatile"
    groq_timeout_seconds: int = 60

    # --- Embeddings (local, runs in-process via fastembed) ---
    embedding_model: str = "BAAI/bge-small-en-v1.5"
    embedding_dim: int = 384

    # --- Memory retrieval ---
    memory_top_k: int = 6
    memory_min_score: float = 0.25

    # --- Redis (optional cache) ---
    redis_url: str = ""

    # --- CORS ---
    cors_origins: str = "http://localhost:3000"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
