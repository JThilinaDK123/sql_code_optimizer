"""Project + metadata CRUD endpoints."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import MetadataItem, Optimization, Project
from app.schemas import (
    MetadataCreate,
    MetadataOut,
    OptimizationSummary,
    ProjectCreate,
    ProjectOut,
    ProjectUpdate,
)

router = APIRouter(prefix="/api/projects", tags=["projects"])

DEFAULT_PROJECT_NAME = "Default workspace"


async def _get_project_or_404(db: AsyncSession, project_id: str) -> Project:
    project = await db.get(Project, project_id)
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    return project


@router.get("", response_model=list[ProjectOut])
async def list_projects(db: AsyncSession = Depends(get_db)):
    stmt = select(Project).order_by(Project.updated_at.desc())
    return (await db.execute(stmt)).scalars().all()


# NOTE: declared before "/{project_id}" so "default" isn't treated as an id.
@router.get("/default", response_model=ProjectOut)
async def get_or_create_default(db: AsyncSession = Depends(get_db)):
    """Return the default workspace, creating it on first run.

    This lets the UI drop you straight into the optimizer with no setup step.
    """
    stmt = select(Project).where(Project.name == DEFAULT_PROJECT_NAME).limit(1)
    project = (await db.execute(stmt)).scalars().first()
    if project is None:
        project = Project(
            name=DEFAULT_PROJECT_NAME,
            description="Your optimization workspace.",
        )
        db.add(project)
        await db.flush()
    return project


@router.post("", response_model=ProjectOut, status_code=201)
async def create_project(payload: ProjectCreate, db: AsyncSession = Depends(get_db)):
    project = Project(**payload.model_dump())
    db.add(project)
    await db.flush()
    return project


@router.get("/{project_id}", response_model=ProjectOut)
async def get_project(project_id: str, db: AsyncSession = Depends(get_db)):
    return await _get_project_or_404(db, project_id)


@router.patch("/{project_id}", response_model=ProjectOut)
async def update_project(
    project_id: str,
    payload: ProjectUpdate,
    db: AsyncSession = Depends(get_db),
):
    project = await _get_project_or_404(db, project_id)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(project, field, value)
    await db.flush()
    return project


@router.delete("/{project_id}", status_code=204)
async def delete_project(project_id: str, db: AsyncSession = Depends(get_db)):
    project = await _get_project_or_404(db, project_id)
    await db.delete(project)


# --------------------------------------------------------------------------- #
# Metadata
# --------------------------------------------------------------------------- #
@router.get("/{project_id}/metadata", response_model=list[MetadataOut])
async def list_metadata(project_id: str, db: AsyncSession = Depends(get_db)):
    await _get_project_or_404(db, project_id)
    stmt = (
        select(MetadataItem)
        .where(MetadataItem.project_id == project_id)
        .order_by(MetadataItem.created_at.desc())
    )
    return (await db.execute(stmt)).scalars().all()


@router.post("/{project_id}/metadata", response_model=MetadataOut, status_code=201)
async def add_metadata(
    project_id: str,
    payload: MetadataCreate,
    db: AsyncSession = Depends(get_db),
):
    await _get_project_or_404(db, project_id)
    item = MetadataItem(project_id=project_id, **payload.model_dump())
    db.add(item)
    await db.flush()
    return item


@router.delete("/{project_id}/metadata/{item_id}", status_code=204)
async def delete_metadata(
    project_id: str,
    item_id: str,
    db: AsyncSession = Depends(get_db),
):
    item = await db.get(MetadataItem, item_id)
    if item is None or item.project_id != project_id:
        raise HTTPException(status_code=404, detail="Metadata item not found")
    await db.delete(item)


# --------------------------------------------------------------------------- #
# Optimization history (for version comparison)
# --------------------------------------------------------------------------- #
@router.get("/{project_id}/optimizations", response_model=list[OptimizationSummary])
async def list_optimizations(project_id: str, db: AsyncSession = Depends(get_db)):
    await _get_project_or_404(db, project_id)
    stmt = (
        select(Optimization)
        .where(Optimization.project_id == project_id)
        .order_by(Optimization.created_at.desc())
    )
    return (await db.execute(stmt)).scalars().all()
