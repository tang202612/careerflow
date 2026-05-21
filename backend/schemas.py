from datetime import date, datetime
from pydantic import BaseModel, ConfigDict


# ── InterviewNote ──────────────────────────────────────────────

class NoteCreate(BaseModel):
    content: str


class NoteOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    application_id: int
    content: str
    created_at: datetime


# ── InterviewStage ─────────────────────────────────────────────

class StageCreate(BaseModel):
    stage_name: str
    stage_datetime: datetime | None = None
    sort_order: int = 0


class StageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    application_id: int
    stage_name: str
    stage_datetime: datetime | None = None
    sort_order: int


# ── JobApplication ─────────────────────────────────────────────

class JobCreate(BaseModel):
    company_name: str
    job_title: str
    location: str = ""
    source_platform: str = ""
    apply_date: date
    status: str = "已投递"
    exam_datetime: datetime | None = None
    screenshot_path: str = ""
    is_manual_entry: bool = True


class JobUpdate(BaseModel):
    company_name: str | None = None
    job_title: str | None = None
    location: str | None = None
    source_platform: str | None = None
    apply_date: date | None = None
    status: str | None = None
    exam_datetime: datetime | None = None
    screenshot_path: str | None = None
    is_manual_entry: bool | None = None


class JobOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    company_name: str
    job_title: str
    location: str
    source_platform: str
    apply_date: date
    status: str
    exam_datetime: datetime | None = None
    screenshot_path: str = ""
    is_manual_entry: bool = True
    created_at: datetime
    updated_at: datetime
    notes: list[NoteOut] = []
    stages: list[StageOut] = []


class JobListOut(BaseModel):
    items: list[JobOut]
    total: int
