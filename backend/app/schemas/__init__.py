from datetime import date, datetime
from typing import Literal
from urllib.parse import urlsplit

from pydantic import BaseModel, EmailStr, Field, field_validator

ApplicationStatus = Literal[
    "Interested",
    "Planning to Apply",
    "Applied",
    "Under Review",
    "Approved",
    "Rejected",
]

APPLICATION_STATUS_LIST: tuple[str, ...] = (
    "Interested",
    "Planning to Apply",
    "Applied",
    "Under Review",
    "Approved",
    "Rejected",
)

ProviderType = Literal["Government", "Private", "Corporate"]
EligibleGender = Literal["All", "Female", "Male", "Other"]
UserRole = Literal["student", "admin"]


def _validate_http_url(value: str) -> str:
    v = value.strip()
    parsed = urlsplit(v)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        raise ValueError("URL must be a valid http:// or https:// address")
    return v


class UserCreate(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=72)
    college: str | None = Field(default=None, max_length=255)
    course: str | None = Field(default=None, max_length=120)
    education_level: str | None = Field(default=None, max_length=80)
    study_year: int | None = Field(default=None, ge=1, le=12)
    state: str | None = Field(default=None, max_length=100)
    gender: str | None = Field(default=None, max_length=40)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=72)


class UserResponse(BaseModel):
    id: int
    full_name: str
    email: str
    role: str
    created_at: datetime
    model_config = {"from_attributes": True}


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class ProfileUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    college: str | None = Field(default=None, max_length=255)
    course: str | None = Field(default=None, max_length=120)
    education_level: str | None = Field(default=None, max_length=80)
    study_year: int | None = Field(default=None, ge=1, le=12)
    state: str | None = Field(default=None, max_length=100)
    annual_income: float | None = Field(default=None, ge=0)
    academic_percentage: float | None = Field(default=None, ge=0, le=100)
    scholarship_category: str | None = Field(default=None, max_length=100)
    gender: str | None = Field(default=None, max_length=40)


class ScholarshipBase(BaseModel):
    title: str = Field(min_length=3, max_length=255)
    organization: str = Field(min_length=2, max_length=255)
    provider_type: ProviderType = "Government"
    description: str = Field(min_length=10)
    amount: float = Field(ge=0)
    education_level: str = Field(min_length=2, max_length=80)
    eligible_courses: str = ""
    eligible_states: str = ""
    eligible_categories: str = ""
    eligible_gender: EligibleGender = "All"
    maximum_income: float | None = Field(default=None, ge=0)
    minimum_percentage: float | None = Field(default=None, ge=0, le=100)
    eligibility_details: str = Field(min_length=3)
    required_documents: str = Field(min_length=3)
    application_deadline: date | None = None
    official_source: str = Field(default="Official Portal", min_length=2, max_length=120)
    official_url: str = Field(max_length=500)
    verification_status: str = Field(default="DEMO DATA", max_length=40)
    last_verified_at: date | None = None
    is_published: bool = True
    featured: bool = False

    @field_validator("official_url")
    @classmethod
    def check_official_url(cls, value: str) -> str:
        return _validate_http_url(value)


class ScholarshipResponse(ScholarshipBase):
    id: int
    created_at: datetime
    model_config = {"from_attributes": True}


class EligibilityRequest(BaseModel):
    education_level: str | None = None
    course: str | None = None
    study_year: int | None = Field(default=None, ge=1, le=12)
    state: str | None = None
    annual_income: float | None = Field(default=None, ge=0)
    academic_percentage: float | None = Field(default=None, ge=0, le=100)
    category: str | None = None
    gender: str | None = None


class ApplicationCreate(BaseModel):
    scholarship_id: int
    status: ApplicationStatus = "Interested"
    application_date: date | None = None
    notes: str | None = Field(default=None, max_length=2000)


class ApplicationUpdate(BaseModel):
    status: ApplicationStatus | None = None
    application_date: date | None = None
    notes: str | None = Field(default=None, max_length=2000)


class AdminRoleUpdate(BaseModel):
    role: UserRole


class ScholarshipImportRequest(BaseModel):
    records: list[ScholarshipBase] = Field(min_length=1, max_length=200)
    update_existing: bool = False
