"""Thin async wrapper around the Groq chat completions API.

Groq is OpenAI-compatible, so we use the official `groq` SDK. All LLM calls in
the app funnel through here so retries, timeouts, and JSON parsing live in one
place.
"""
import json
import re
from typing import Any

from groq import AsyncGroq, GroqError

from app.config import settings

_client: AsyncGroq | None = None


def _get_client() -> AsyncGroq:
    global _client
    if _client is None:
        if not settings.groq_api_key:
            raise RuntimeError(
                "GROQ_API_KEY is not set. Add it to your .env file."
            )
        _client = AsyncGroq(
            api_key=settings.groq_api_key,
            timeout=settings.groq_timeout_seconds,
        )
    return _client


async def chat(
    system: str,
    user: str,
    *,
    temperature: float = 0.2,
    json_mode: bool = False,
) -> str:
    """Send a single-turn chat request and return the text content."""
    client = _get_client()
    kwargs: dict[str, Any] = {
        "model": settings.groq_model,
        "temperature": temperature,
        "messages": [
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ],
    }
    if json_mode:
        kwargs["response_format"] = {"type": "json_object"}

    try:
        resp = await client.chat.completions.create(**kwargs)
    except GroqError as exc:  # surface a clean error to the API layer
        raise RuntimeError(f"Groq request failed: {exc}") from exc

    return resp.choices[0].message.content or ""


_JSON_FENCE = re.compile(r"```(?:json)?\s*(\{.*\})\s*```", re.DOTALL)


def parse_json(raw: str) -> dict[str, Any]:
    """Best-effort JSON extraction from a model response."""
    raw = raw.strip()
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        pass

    match = _JSON_FENCE.search(raw)
    if match:
        try:
            return json.loads(match.group(1))
        except json.JSONDecodeError:
            pass

    # last resort: grab the outermost braces
    start, end = raw.find("{"), raw.rfind("}")
    if start != -1 and end != -1 and end > start:
        try:
            return json.loads(raw[start : end + 1])
        except json.JSONDecodeError:
            pass

    raise ValueError("Model did not return valid JSON.")
