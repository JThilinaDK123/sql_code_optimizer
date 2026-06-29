"""Project conversation endpoints (chat with memory recall)."""


from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import Message, Project
from app.prompts.sql_prompts import CHAT_SYSTEM
from app.schemas import ChatRequest, ChatResponse, MessageOut
from app.services import groq_service, memory_service

router = APIRouter(prefix="/api/projects/{project_id}/chat", tags=["chat"])


@router.get("", response_model=list[MessageOut])
async def history(project_id: str, db: AsyncSession = Depends(get_db)):
    if await db.get(Project, project_id) is None:
        raise HTTPException(status_code=404, detail="Project not found")
    stmt = (
        select(Message)
        .where(Message.project_id == project_id)
        .order_by(Message.created_at.asc())
    )
    return (await db.execute(stmt)).scalars().all()


@router.post("", response_model=ChatResponse)
async def send_message(
    project_id: str,
    payload: ChatRequest,
    db: AsyncSession = Depends(get_db),
):
    project = await db.get(Project, project_id)
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")

    # store the user's message
    await memory_service.remember(db, project_id, "user", payload.content)

    recalled: list[str] = []
    if payload.use_memory:
        recalled = await memory_service.recall(db, project_id, payload.content)

    metadata_ctx = await memory_service.build_metadata_context(db, project_id)

    context_blocks = []
    if project.database_profile:
        context_blocks.append(f"Database profile: {project.database_profile}")
    if metadata_ctx:
        context_blocks.append(f"Stored metadata:\n{metadata_ctx}")
    if recalled:
        context_blocks.append(
            "Recalled project notes:\n" + "\n---\n".join(recalled)
        )

    user_prompt = payload.content
    if context_blocks:
        user_prompt = (
            "\n\n".join(context_blocks)
            + f"\n\n### User message\n{payload.content}"
        )

    try:
        reply_text = await groq_service.chat(
            CHAT_SYSTEM, user_prompt, temperature=0.4
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    reply = await memory_service.remember(
        db, project_id, "assistant", reply_text
    )
    await db.flush()

    return ChatResponse(
        reply=MessageOut.model_validate(reply),
        recalled_context=recalled,
    )
