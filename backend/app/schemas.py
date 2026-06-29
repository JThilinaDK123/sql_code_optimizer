"""Pydantic request/response schemas."""

from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, Field


# --------------------------------------------------------------------------- #
# Projects
# --------------------------------------------------------------------------- #
class ProjectCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    description: str = ""
    database_profile: str = ""


class ProjectUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    database_profile: Optional[str] = None


class ProjectOut(BaseModel):
    id: str
    name: str
    description: str
    database_profile: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# --------------------------------------------------------------------------- #
# Metadata
# --------------------------------------------------------------------------- #
class MetadataCreate(BaseModel):
    kind: Literal["table", "index", "statistic", "note"] = "table"
    name: str = ""
    content: str = ""


class MetadataOut(BaseModel):
    id: str
    kind: str
    name: str
    content: str
    created_at: datetime

    class Config:
        from_attributes = True


# --------------------------------------------------------------------------- #
# Optimization
# --------------------------------------------------------------------------- #
class OptimizeRequest(BaseModel):
    sql: str = Field(..., min_length=1)
    title: str = "Untitled query"
    # Optional context the user supplies manually (never read from a live DB)
    explain_output: str = ""
    extra_context: str = ""
    use_memory: bool = True


class SqlChange(BaseModel):
    summary: str
    rationale: str
    impact: Literal["high", "medium", "low"] = "medium"


class OptimizeResponse(BaseModel):
    optimization_id: str
    title: str
    original_sql: str
    optimized_sql: str
    explanation: str
    index_suggestions: list[str]
    changes: list[SqlChange]
    estimated_gain: str
    version: int


class ExplainRequest(BaseModel):
    sql: str = Field(..., min_length=1)
    explain_output: str = ""
    extra_context: str = ""


class ExplainResponse(BaseModel):
    explanation: str


# --------------------------------------------------------------------------- #
# Conversation / chat
# --------------------------------------------------------------------------- #
class ChatRequest(BaseModel):
    content: str = Field(..., min_length=1)
    use_memory: bool = True


class MessageOut(BaseModel):
    id: str
    role: str
    content: str
    created_at: datetime

    class Config:
        from_attributes = True


class ChatResponse(BaseModel):
    reply: MessageOut
    recalled_context: list[str] = []


# --------------------------------------------------------------------------- #
# Diff / comparison
# --------------------------------------------------------------------------- #
class DiffRequest(BaseModel):
    left_sql: str
    right_sql: str


class DiffLine(BaseModel):
    type: Literal["add", "remove", "context"]
    left_no: Optional[int] = None
    right_no: Optional[int] = None
    text: str


class DiffResponse(BaseModel):
    lines: list[DiffLine]
    added: int
    removed: int
    equivalent: bool = False


class OptimizationSummary(BaseModel):
    id: str
    title: str
    estimated_gain: str
    version: int
    created_at: datetime

    class Config:
        from_attributes = True
