from datetime import UTC, date, datetime

from sqlalchemy import Boolean, Date, DateTime, Float, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from ..database import Base


def utcnow_naive() -> datetime:
    return datetime.now(UTC).replace(tzinfo=None)


class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    full_name: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    hashed_password: Mapped[str] = mapped_column(String(255))
    role: Mapped[str] = mapped_column(String(20), default="student", index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow_naive)
    profile: Mapped["StudentProfile | None"] = relationship(
        back_populates="user", uselist=False, cascade="all, delete-orphan"
    )
    saved: Mapped[list["SavedScholarship"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    applications: Mapped[list["Application"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )


class StudentProfile(Base):
    __tablename__ = "student_profiles"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), unique=True, index=True)
    college: Mapped[str | None] = mapped_column(String(255))
    course: Mapped[str | None] = mapped_column(String(120))
    education_level: Mapped[str | None] = mapped_column(String(80))
    study_year: Mapped[int | None] = mapped_column(Integer)
    state: Mapped[str | None] = mapped_column(String(100))
    annual_income: Mapped[float | None] = mapped_column(Float)
    academic_percentage: Mapped[float | None] = mapped_column(Float)
    scholarship_category: Mapped[str | None] = mapped_column(String(100))
    gender: Mapped[str | None] = mapped_column(String(40))
    user: Mapped["User"] = relationship(back_populates="profile")


class Scholarship(Base):
    __tablename__ = "scholarships"
    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(255), index=True)
    organization: Mapped[str] = mapped_column(String(255))
    provider_type: Mapped[str] = mapped_column(String(30), default="Government", index=True)
    description: Mapped[str] = mapped_column(Text)
    amount: Mapped[float] = mapped_column(Float)
    education_level: Mapped[str] = mapped_column(String(80))
    eligible_courses: Mapped[str] = mapped_column(Text, default="")
    eligible_states: Mapped[str] = mapped_column(Text, default="")
    eligible_categories: Mapped[str] = mapped_column(Text, default="")
    eligible_gender: Mapped[str] = mapped_column(String(30), default="All")
    maximum_income: Mapped[float | None] = mapped_column(Float)
    minimum_percentage: Mapped[float | None] = mapped_column(Float)
    eligibility_details: Mapped[str] = mapped_column(Text)
    required_documents: Mapped[str] = mapped_column(Text)
    application_deadline: Mapped[date | None] = mapped_column(Date)
    official_source: Mapped[str] = mapped_column(String(120), default="Official Portal")
    official_url: Mapped[str] = mapped_column(String(500))
    verification_status: Mapped[str] = mapped_column(String(40), default="DEMO DATA")
    last_verified_at: Mapped[date | None] = mapped_column(Date)
    is_published: Mapped[bool] = mapped_column(Boolean, default=True)
    featured: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow_naive)
    saved_by: Mapped[list["SavedScholarship"]] = relationship(
        back_populates="scholarship", cascade="all, delete-orphan"
    )
    applications: Mapped[list["Application"]] = relationship(
        back_populates="scholarship", cascade="all, delete-orphan"
    )


class SavedScholarship(Base):
    __tablename__ = "saved_scholarships"
    __table_args__ = (UniqueConstraint("user_id", "scholarship_id", name="uq_saved_user_scholarship"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    scholarship_id: Mapped[int] = mapped_column(ForeignKey("scholarships.id"), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow_naive)
    user: Mapped["User"] = relationship(back_populates="saved")
    scholarship: Mapped["Scholarship"] = relationship(back_populates="saved_by")


class Application(Base):
    __tablename__ = "applications"
    __table_args__ = (UniqueConstraint("user_id", "scholarship_id", name="uq_application_user_scholarship"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    scholarship_id: Mapped[int] = mapped_column(ForeignKey("scholarships.id"), index=True)
    status: Mapped[str] = mapped_column(String(40), default="Interested")
    application_date: Mapped[date | None] = mapped_column(Date)
    notes: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow_naive)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow_naive, onupdate=utcnow_naive)
    user: Mapped["User"] = relationship(back_populates="applications")
    scholarship: Mapped["Scholarship"] = relationship(back_populates="applications")
