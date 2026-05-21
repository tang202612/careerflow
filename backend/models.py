import enum
from datetime import datetime
from sqlalchemy import Column, Integer, String, Date, DateTime, Enum, ForeignKey, Text, Boolean
from sqlalchemy.orm import relationship
from database import Base


class ApplicationStatus(str, enum.Enum):
    APPLIED = "已投递"
    WRITTEN_TEST = "待笔试"
    INTERVIEW = "面试中"
    OFFER = "Offer"
    CLOSED = "已终止"


class JobApplication(Base):
    __tablename__ = "job_applications"

    id = Column(Integer, primary_key=True, index=True)
    company_name = Column(String(200), nullable=False)
    job_title = Column(String(200), nullable=False)
    location = Column(String(200), default="")
    source_platform = Column(String(100), default="")
    apply_date = Column(Date, nullable=False)
    status = Column(
        Enum(ApplicationStatus),
        default=ApplicationStatus.APPLIED,
        nullable=False,
    )
    exam_datetime = Column(DateTime, nullable=True)
    screenshot_path = Column(String(500), default="")
    is_manual_entry = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False
    )

    notes = relationship(
        "InterviewNote", back_populates="application", cascade="all, delete-orphan"
    )
    stages = relationship(
        "InterviewStage",
        back_populates="application",
        cascade="all, delete-orphan",
        order_by="InterviewStage.sort_order",
    )


class InterviewStage(Base):
    __tablename__ = "interview_stages"

    id = Column(Integer, primary_key=True, index=True)
    application_id = Column(
        Integer, ForeignKey("job_applications.id"), nullable=False
    )
    stage_name = Column(String(100), nullable=False)
    stage_datetime = Column(DateTime, nullable=True)
    sort_order = Column(Integer, default=0)

    application = relationship("JobApplication", back_populates="stages")


class InterviewNote(Base):
    __tablename__ = "interview_notes"

    id = Column(Integer, primary_key=True, index=True)
    application_id = Column(
        Integer, ForeignKey("job_applications.id"), nullable=False
    )
    content = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    application = relationship("JobApplication", back_populates="notes")
