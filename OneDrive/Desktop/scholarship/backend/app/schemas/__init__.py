from datetime import date, datetime
from pydantic import BaseModel, EmailStr, Field


class UserCreate(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    phone: str | None = None
    college: str | None = None
    course: str | None = None
    study_year: int | None = Field(default=None, ge=1, le=10)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: "UserResponse"


class UserResponse(BaseModel):
    id: int
    full_name: str
    email: str
    role: str
    created_at: datetime
    model_config = {"from_attributes": True}


class ProfileUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2)
    college: str | None = None
    course: str | None = None
    education_level: str | None = None
    study_year: int | None = Field(default=None, ge=1, le=10)
    state: str | None = None
    annual_income: float | None = Field(default=None, ge=0)
    academic_percentage: float | None = Field(default=None, ge=0, le=100)
    scholarship_category: str | None = None


class ScholarshipBase(BaseModel):
    title: str
    organization: str
    description: str
    amount: float = Field(ge=0)
    education_level: str
    eligible_courses: str = ""
    eligible_states: str = ""
    maximum_income: float | None = Field(default=None, ge=0)
    minimum_percentage: float | None = Field(default=None, ge=0, le=100)
    eligibility_details: str
    required_documents: str
    application_deadline: date | None = None
    official_url: str
    verification_status: str = "DEMO DATA"
    last_verified_at: date | None = None
    is_published: bool = True
    featured: bool = False


class ScholarshipResponse(ScholarshipBase):
    id: int
    created_at: datetime
    model_config = {"from_attributes": True}


class EligibilityRequest(BaseModel):
    education_level: str | None = None
    course: str | None = None
    study_year: int | None = None
    state: str | None = None
    annual_income: float | None = Field(default=None, ge=0)
    academic_percentage: float | None = Field(default=None, ge=0, le=100)


class ApplicationCreate(BaseModel):
    scholarship_id: int
    status: str = "Interested"
    application_date: date | None = None
    notes: str | None = None


class ApplicationUpdate(BaseModel):
    status: str | None = None
    application_date: date | None = None
    notes: str | None = None
