"""Core AI endpoints: optimize, explain, and diff."""


from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import Optimization, Project
from app.prompts.sql_prompts import (
    EXPLAINER_SYSTEM,
    OPTIMIZER_SYSTEM,
    explainer_user_prompt,
    optimizer_user_prompt,
)
from app.schemas import (
    DiffRequest,
    DiffResponse,
    ExplainRequest,
    ExplainResponse,
    OptimizeRequest,
    OptimizeResponse,
    SqlChange,
)
from app.services import diff_service, format_service, groq_service, memory_service

router = APIRouter(prefix="/api/projects/{project_id}", tags=["engine"])


async def _project_or_404(db: AsyncSession, project_id: str) -> Project:
    project = await db.get(Project, project_id)
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    return project


@router.post("/optimize", response_model=OptimizeResponse)
async def optimize(
    project_id: str,
    payload: OptimizeRequest,
    db: AsyncSession = Depends(get_db),
):
    project = await _project_or_404(db, project_id)

    metadata_ctx = await memory_service.build_metadata_context(db, project_id)
    if project.database_profile:
        metadata_ctx = (
            f"Database profile: {project.database_profile}\n\n{metadata_ctx}"
        ).strip()

    recalled = ""
    if payload.use_memory:
        snippets = await memory_service.recall(db, project_id, payload.sql)
        recalled = "\n\n".join(snippets)

    user_prompt = optimizer_user_prompt(
        sql=payload.sql,
        metadata=metadata_ctx,
        explain_output=payload.explain_output,
        extra_context=payload.extra_context,
        recalled_memory=recalled,
    )

    try:
        raw = await groq_service.chat(
            OPTIMIZER_SYSTEM, user_prompt, temperature=0.2, json_mode=True
        )
        data = groq_service.parse_json(raw)
    except (RuntimeError, ValueError) as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    changes = [
        SqlChange(
            summary=c.get("summary", ""),
            rationale=c.get("rationale", ""),
            impact=c.get("impact", "medium")
            if c.get("impact") in {"high", "medium", "low"}
            else "medium",
        )
        for c in data.get("changes", [])
        if isinstance(c, dict)
    ]

    # version number = count of existing optimizations with same title + 1
    count_stmt = (
        select(func.count())
        .select_from(Optimization)
        .where(Optimization.project_id == project_id)
        .where(Optimization.title == payload.title)
    )
    existing = (await db.execute(count_stmt)).scalar_one()

    # The model may return SQL collapsed onto one line; pretty-print it so the
    # stored value, the editor, and the diff are all consistently formatted.
    optimized_sql = format_service.format_sql(data.get("optimized_sql", ""))

    record = Optimization(
        project_id=project_id,
        title=payload.title,
        original_sql=payload.sql,
        optimized_sql=optimized_sql,
        explanation=data.get("explanation", ""),
        index_suggestions=[
            str(s) for s in data.get("index_suggestions", []) if s
        ],
        changes=[c.model_dump() for c in changes],
        estimated_gain=data.get("estimated_gain", ""),
        version=existing + 1,
    )
    db.add(record)

    # store the exchange in project memory
    await memory_service.remember(
        db, project_id, "user", f"Optimize request:\n{payload.sql}"
    )
    await memory_service.remember(
        db,
        project_id,
        "assistant",
        f"Optimized '{payload.title}': {record.estimated_gain}. "
        f"{record.explanation[:600]}",
    )
    await db.flush()

    return OptimizeResponse(
        optimization_id=record.id,
        title=record.title,
        original_sql=record.original_sql,
        optimized_sql=record.optimized_sql,
        explanation=record.explanation,
        index_suggestions=record.index_suggestions,
        changes=changes,
        estimated_gain=record.estimated_gain,
        version=record.version,
    )


@router.post("/explain", response_model=ExplainResponse)
async def explain(
    project_id: str,
    payload: ExplainRequest,
    db: AsyncSession = Depends(get_db),
):
    await _project_or_404(db, project_id)
    metadata_ctx = await memory_service.build_metadata_context(db, project_id)
    context = payload.extra_context
    if metadata_ctx:
        context = f"{context}\n\n{metadata_ctx}".strip()

    user_prompt = explainer_user_prompt(
        payload.sql, payload.explain_output, context
    )
    try:
        text = await groq_service.chat(
            EXPLAINER_SYSTEM, user_prompt, temperature=0.3
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    return ExplainResponse(explanation=text)


@router.post("/diff", response_model=DiffResponse)
async def diff(
    project_id: str,
    payload: DiffRequest,
    db: AsyncSession = Depends(get_db),
):
    await _project_or_404(db, project_id)
    # Normalize formatting on both sides so the diff reflects real changes,
    # not differences in indentation or keyword casing.
    left = format_service.format_sql(payload.left_sql)
    right = format_service.format_sql(payload.right_sql)
    result = diff_service.make_diff(left, right)
    # Flag the common case where the "optimized" query is the same query the
    # user submitted, just reformatted — so the UI can say so instead of
    # showing a misleading wall of removed/added lines.
    result.equivalent = format_service.normalized_equal(left, right)
    return result


@router.get("/optimizations/{optimization_id}", response_model=OptimizeResponse)
async def get_optimization(
    project_id: str,
    optimization_id: str,
    db: AsyncSession = Depends(get_db),
):
    record = await db.get(Optimization, optimization_id)
    if record is None or record.project_id != project_id:
        raise HTTPException(status_code=404, detail="Optimization not found")
    return OptimizeResponse(
        optimization_id=record.id,
        title=record.title,
        original_sql=record.original_sql,
        optimized_sql=record.optimized_sql,
        explanation=record.explanation,
        index_suggestions=record.index_suggestions,
        changes=[SqlChange(**c) for c in record.changes],
        estimated_gain=record.estimated_gain,
        version=record.version,
    )