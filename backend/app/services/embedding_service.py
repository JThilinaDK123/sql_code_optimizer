"""Local, in-process embeddings via fastembed (ONNX).

We deliberately avoid an external embedding API: it keeps the security story
clean (no query text leaves the box for embedding) and removes a dependency.
The model is small (~130MB) and downloaded once at first use.

If the model can't be loaded (e.g. fully offline on first run), embedding
returns None and memory gracefully falls back to recency-based recall.
"""
import logging
from functools import lru_cache

from app.config import settings

logger = logging.getLogger("embedding")


@lru_cache(maxsize=1)
def _model():
    from fastembed import TextEmbedding  # imported lazily

    return TextEmbedding(model_name=settings.embedding_model)


def embed(text: str) -> list[float] | None:
    """Return the embedding vector for a single string, or None on failure."""
    try:
        vectors = list(_model().embed([text]))
        return vectors[0].tolist()
    except Exception as exc:  # offline / model download failed
        logger.warning("Embedding unavailable, using recency fallback: %s", exc)
        return None
