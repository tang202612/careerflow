from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from database import get_db
from models import JobApplication, InterviewNote, InterviewStage, ApplicationStatus
from schemas import (
    JobCreate, JobUpdate, JobOut, JobListOut,
    NoteCreate, NoteOut, StageCreate, StageOut,
)

router = APIRouter(prefix="/api/jobs", tags=["jobs"])


def _get_job_or_404(db: Session, job_id: int) -> JobApplication:
    job = db.query(JobApplication).filter(JobApplication.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="投递记录不存在")
    return job


# ── POST /api/jobs ─────────────────────────────────────────────

@router.post("", response_model=JobOut, status_code=201)
def create_job(payload: JobCreate, db: Session = Depends(get_db)):
    if not payload.company_name.strip():
        raise HTTPException(status_code=400, detail="公司名不能为空")
    if not payload.job_title.strip():
        raise HTTPException(status_code=400, detail="岗位名不能为空")
    status = ApplicationStatus(payload.status) if payload.status else ApplicationStatus.APPLIED
    job = JobApplication(
        company_name=payload.company_name,
        job_title=payload.job_title,
        location=payload.location,
        source_platform=payload.source_platform,
        apply_date=payload.apply_date,
        status=status,
        exam_datetime=payload.exam_datetime,
        screenshot_path=payload.screenshot_path,
        is_manual_entry=payload.is_manual_entry,
    )
    db.add(job)
    db.commit()
    db.refresh(job)
    return job


# ── GET /api/jobs ──────────────────────────────────────────────

@router.get("", response_model=JobListOut)
def list_jobs(
    status: str | None = Query(None, description="按状态过滤"),
    q: str | None = Query(None, description="关键词模糊搜索（公司名/岗位名）"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=500),
    db: Session = Depends(get_db),
):
    query = db.query(JobApplication)

    if status:
        query = query.filter(JobApplication.status == status)
    if q:
        like = f"%{q}%"
        query = query.filter(
            JobApplication.company_name.ilike(like)
            | JobApplication.job_title.ilike(like)
        )

    total = query.count()
    items = (
        query.order_by(JobApplication.updated_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
    return JobListOut(items=items, total=total)


# ── GET /api/jobs/{id} ─────────────────────────────────────────

@router.get("/{job_id}", response_model=JobOut)
def get_job(job_id: int, db: Session = Depends(get_db)):
    return _get_job_or_404(db, job_id)


# ── PUT /api/jobs/{id} ─────────────────────────────────────────

@router.put("/{job_id}", response_model=JobOut)
def update_job(job_id: int, payload: JobUpdate, db: Session = Depends(get_db)):
    job = _get_job_or_404(db, job_id)
    update_data = payload.model_dump(exclude_unset=True)

    if "company_name" in update_data and update_data["company_name"] is not None and not update_data["company_name"].strip():
        raise HTTPException(status_code=400, detail="公司名不能为空")
    if "job_title" in update_data and update_data["job_title"] is not None and not update_data["job_title"].strip():
        raise HTTPException(status_code=400, detail="岗位名不能为空")

    if "status" in update_data and update_data["status"] is not None:
        update_data["status"] = ApplicationStatus(update_data["status"])

    for field, value in update_data.items():
        setattr(job, field, value)

    db.commit()
    db.refresh(job)
    return job


# ── DELETE /api/jobs/{id} ──────────────────────────────────────

@router.delete("/{job_id}", status_code=204)
def delete_job(job_id: int, db: Session = Depends(get_db)):
    job = _get_job_or_404(db, job_id)
    db.delete(job)
    db.commit()


# ── POST /api/jobs/{id}/notes ──────────────────────────────────

@router.post("/{job_id}/notes", response_model=NoteOut, status_code=201)
def add_note(job_id: int, payload: NoteCreate, db: Session = Depends(get_db)):
    _get_job_or_404(db, job_id)
    note = InterviewNote(application_id=job_id, content=payload.content)
    db.add(note)
    db.commit()
    db.refresh(note)
    return note


# ── PUT /api/jobs/{id}/notes/{note_id} ─────────────────────────

@router.put("/{job_id}/notes/{note_id}", response_model=NoteOut)
def update_note(
    job_id: int,
    note_id: int,
    payload: NoteCreate,
    db: Session = Depends(get_db),
):
    _get_job_or_404(db, job_id)
    note = db.query(InterviewNote).filter(
        InterviewNote.id == note_id,
        InterviewNote.application_id == job_id,
    ).first()
    if not note:
        raise HTTPException(status_code=404, detail="备注不存在")
    note.content = payload.content
    db.commit()
    db.refresh(note)
    return note


# ── DELETE /api/jobs/{id}/notes/{note_id} ─────────────────────

@router.delete("/{job_id}/notes/{note_id}", status_code=204)
def delete_note(job_id: int, note_id: int, db: Session = Depends(get_db)):
    _get_job_or_404(db, job_id)
    note = db.query(InterviewNote).filter(
        InterviewNote.id == note_id,
        InterviewNote.application_id == job_id,
    ).first()
    if not note:
        raise HTTPException(status_code=404, detail="备注不存在")
    db.delete(note)
    db.commit()


# ── POST /api/jobs/{id}/stages ─────────────────────────────────

@router.post("/{job_id}/stages", response_model=StageOut, status_code=201)
def add_stage(job_id: int, payload: StageCreate, db: Session = Depends(get_db)):
    _get_job_or_404(db, job_id)
    stage = InterviewStage(
        application_id=job_id,
        stage_name=payload.stage_name,
        stage_datetime=payload.stage_datetime,
        sort_order=payload.sort_order,
    )
    db.add(stage)
    db.commit()
    db.refresh(stage)
    return stage


# ── PUT /api/jobs/{id}/stages/{stage_id} ───────────────────────

@router.put("/{job_id}/stages/{stage_id}", response_model=StageOut)
def update_stage(
    job_id: int,
    stage_id: int,
    payload: StageCreate,
    db: Session = Depends(get_db),
):
    _get_job_or_404(db, job_id)
    stage = db.query(InterviewStage).filter(
        InterviewStage.id == stage_id,
        InterviewStage.application_id == job_id,
    ).first()
    if not stage:
        raise HTTPException(status_code=404, detail="面试阶段不存在")

    stage.stage_name = payload.stage_name
    stage.stage_datetime = payload.stage_datetime
    stage.sort_order = payload.sort_order
    db.commit()
    db.refresh(stage)
    return stage


# ── DELETE /api/jobs/{id}/stages/{stage_id} ────────────────────

@router.delete("/{job_id}/stages/{stage_id}", status_code=204)
def delete_stage(job_id: int, stage_id: int, db: Session = Depends(get_db)):
    _get_job_or_404(db, job_id)
    stage = db.query(InterviewStage).filter(
        InterviewStage.id == stage_id,
        InterviewStage.application_id == job_id,
    ).first()
    if not stage:
        raise HTTPException(status_code=404, detail="面试阶段不存在")
    db.delete(stage)
    db.commit()
