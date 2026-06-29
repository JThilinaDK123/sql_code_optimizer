"""Deterministic SQL pretty-printing and equivalence checking.

The LLM often returns the optimized query collapsed onto one line. We reformat
its output so every query is indented and readable, and so diffs compare
like-for-like formatting instead of flagging whitespace noise.

Formatting strategy (best tool first, with graceful fallback):
  1. sqlglot  — a real SQL parser/transpiler. Handles CTEs, window functions,
                CASE, quoted "Identifiers", and CREATE TABLE AS in the Postgres
                dialect. This is the reliable path.
  2. sqlparse — a lightweight tokenizer. Used only if sqlglot can't parse the
                statement (it is weak on CTEs, hence not the primary choice).
  3. original — returned unchanged if neither can format it.
"""
import logging
import re

logger = logging.getLogger("sql_format")


def _format_with_sqlglot(sql: str) -> str | None:
    try:
        import sqlglot

        statements = sqlglot.transpile(
            sql,
            read="postgres",
            write="postgres",
            pretty=True,
        )
        statements = [s.strip() for s in statements if s.strip()]
        if not statements:
            return None
        # transpile() strips trailing semicolons; re-add one per statement.
        return ";\n\n".join(statements) + ";"
    except Exception as exc:  # ImportError, ParseError, etc.
        logger.debug("sqlglot formatting failed, will fall back: %s", exc)
        return None


def _format_with_sqlparse(sql: str) -> str | None:
    try:
        import sqlparse

        formatted = sqlparse.format(
            sql,
            reindent=True,
            keyword_case="upper",
            use_space_around_operators=True,
            indent_width=2,
        )
        return formatted.strip() or None
    except Exception as exc:
        logger.debug("sqlparse formatting failed: %s", exc)
        return None


def format_sql(sql: str) -> str:
    """Return a nicely indented version of `sql`.

    Tries sqlglot, then sqlparse, then returns the original string unchanged.
    """
    if not sql or not sql.strip():
        return sql
    return _format_with_sqlglot(sql) or _format_with_sqlparse(sql) or sql.strip()


def _canonical_tokens(sql: str) -> str:
    """A whitespace-insensitive view of a query for equivalence checks.

    Collapses every run of whitespace to a single space. This intentionally
    does NOT change case, so two queries that differ only by indentation or
    line breaks compare equal, while genuine token changes (including string
    literal case) still register as different. Works even when no SQL parser
    is installed.
    """
    return re.sub(r"\s+", " ", sql or "").strip()


def normalized_equal(left: str, right: str) -> bool:
    """True when two (already formatted) queries differ only in whitespace."""
    a, b = _canonical_tokens(left), _canonical_tokens(right)
    return bool(a) and a == b
