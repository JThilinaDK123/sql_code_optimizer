"""Project conversation memory.

Embeddings are computed locally (see embedding_service) and stored as JSON on
each message. Similarity search runs in Python with numpy, so this works
identically on SQLite or PostgreSQL with no vector extension required.
"""
import numpy as np
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models import MetadataItem, Message
from app.services import embedding_service


async def remember(
    db: AsyncSession,
    project_id: str,
    role: str,
    content: str,
) -> Message:
    """Persist a message with its embedding (None if embedding unavailable)."""
    embedding = embedding_service.embed(content)
    msg = Message(
        project_id=project_id,
        role=role,
        content=content,
        embedding=embedding,
    )
    db.add(msg)
    await db.flush()
    return msg


def _cosine(a: np.ndarray, b: np.ndarray) -> float:
    denom = (np.linalg.norm(a) * np.linalg.norm(b)) or 1.0
    return float(np.dot(a, b) / denom)


async def recall(
    db: AsyncSession,
    project_id: str,
    query: str,
    top_k: int | None = None,
) -> list[str]:
    """Return the most relevant prior messages for `query`.

    Falls back to the most recent messages if embeddings are unavailable.
    """
    top_k = top_k or settings.memory_top_k

    stmt = (
        select(Message.content, Message.embedding, Message.created_at)
        .where(Message.project_id == project_id)
        .order_by(Message.created_at.desc())
        .limit(200)  # cap how much we score in-process
    )
    rows = (await db.execute(stmt)).all()
    if not rows:
        return []

    q_vec = embedding_service.embed(query)
    embedded = [(c, e) for c, e, _ in rows if e]

    # No embeddings (offline / model unavailable): return recent messages.
    if q_vec is None or not embedded:
        return [c for c, _, _ in rows[:top_k]]

    q = np.asarray(q_vec, dtype=np.float32)
    scored = [(_cosine(q, np.asarray(e, dtype=np.float32)), c) for c, e in embedded]
    scored.sort(key=lambda x: x[0], reverse=True)

    return [c for score, c in scored[:top_k] if score >= settings.memory_min_score]


async def build_metadata_context(db: AsyncSession, project_id: str) -> str:
    """Concatenate all stored metadata for a project into a prompt block."""
    stmt = select(MetadataItem).where(MetadataItem.project_id == project_id)
    items = (await db.execute(stmt)).scalars().all()
    if not items:
        return ""

    blocks: list[str] = []
    for item in items:
        header = f"[{item.kind}] {item.name}".strip()
        blocks.append(f"{header}\n{item.content}".strip())
    return "\n\n".join(blocks)
