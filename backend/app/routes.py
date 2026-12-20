from collections import Counter
from datetime import date, timedelta

import jwt
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from .core.security import create_access_token, decode_access_token, hash_password, verify_password
from .database import get_db
from .models import Application, SavedScholarship, Scholarship, StudentProfile, User
from .schemas import (
    APPLICATION_STATUS_LIST,
    AdminRoleUpdate,
    ApplicationCreate,
    ApplicationUpdate,
    EligibilityRequest,
    LoginRequest,
    ProfileUpdate,
    ScholarshipBase,
    ScholarshipImportRequest,
    ScholarshipResponse,
    TokenResponse,
    UserCreate,
    UserResponse,
)

router = APIRouter()
bearer = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: Session = Depends(get_db),
) -> User:
    if credentials is None:
        raise HTTPException(status_code=401, detail="Authentication required")
    try:
        user_id = int(decode_access_token(credentials.credentials))
    except (jwt.PyJWTError, ValueError):
        raise HTTPException(status_code=401, detail="Invalid or expired token") from None
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user


def get_optional_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: Session = Depends(get_db),
) -> User | None:
    if credentials is None:
        return None
    try:
        user_id = int(decode_access_token(credentials.credentials))
        return db.get(User, user_id)
    except (jwt.PyJWTError, ValueError):
        return None


def require_admin(user: User = Depends(get_current_user)) -> User:
    if user.role != "admin":
        raise HTTPException(status_code=403, detail="Administrator access required")
    return user


def _split_csv(value: str | None) -> list[str]:
    if not value:
        return []
    return [part.strip().lower() for part in value.split(",") if part.strip()]


def _serialize_scholarship(s: Scholarship) -> dict:
    return ScholarshipResponse.model_validate(s).model_dump(mode="json")


def _serialize_deadline(s: Scholarship, today: date) -> dict:
    data = _serialize_scholarship(s)
    data["days_left"] = (s.application_deadline - today).days if s.application_deadline else None
    return data


def _profile_to_dict(user: User, p: StudentProfile) -> dict:
    return {
        "name": user.full_name,
        "email": user.email,
        "role": user.role,
        "college": p.college,
        "course": p.course,
        "education_level": p.education_level,
        "study_year": p.study_year,
        "state": p.state,
        "annual_income": p.annual_income,
        "academic_percentage": p.academic_percentage,
        "scholarship_category": p.scholarship_category,
        "gender": p.gender,
    }


def _profile_completion(p: StudentProfile | None) -> int:
    if not p:
        return 0
    fields = [
        p.college,
        p.course,
        p.education_level,
        p.study_year,
        p.state,
        p.annual_income,
        p.academic_percentage,
        p.scholarship_category,
    ]
    filled = sum(1 for val in fields if val is not None and val != "")
    return round((filled / len(fields)) * 100)


def evaluate_scholarship(
    s: Scholarship,
    education_level: str | None = None,
    course: str | None = None,
    state: str | None = None,
    annual_income: float | None = None,
    academic_percentage: float | None = None,
    category: str | None = None,
    gender: str | None = None,
) -> tuple[str, list[str], list[str], list[str]]:
    """Rule-based eligibility evaluator comparing student profile against published criteria.

    Returns (result, matched_criteria, unmet_criteria, pending_criteria).
    Gender is checked ONLY when the scholarship restricts `eligible_gender` beyond "All".
    """
    matched: list[str] = []
    unmet: list[str] = []
    pending: list[str] = []

    # Education level
    s_level = (s.education_level or "").strip().lower()
    if s_level and s_level not in ("all", "any"):
        if not education_level or not education_level.strip():
            pending.append(f"Education level required: {s.education_level}")
        else:
            u_level = education_level.strip().lower()
            if s_level in u_level or u_level in s_level:
                matched.append(f"Education level matches ({s.education_level})")
            else:
                unmet.append(f"Requires education level: {s.education_level}")

    # Course
    courses = _split_csv(s.eligible_courses)
    if courses and "all" not in courses:
        if not course or not course.strip():
            pending.append(f"Eligible courses: {s.eligible_courses}")
        else:
            u_course = course.strip().lower()
            if any(c in u_course or u_course in c for c in courses):
                matched.append(f"Course matches ({course.strip()})")
            else:
                unmet.append(f"Course not listed in eligible courses ({s.eligible_courses})")

    # State
    states = _split_csv(s.eligible_states)
    if states and "all" not in states and "all india" not in states:
        if not state or not state.strip():
            pending.append(f"Eligible states: {s.eligible_states}")
        else:
            u_state = state.strip().lower()
            if any(st in u_state or u_state in st for st in states):
                matched.append(f"State matches ({state.strip()})")
            else:
                unmet.append(f"Restricted to states: {s.eligible_states}")
    else:
        matched.append("Open to students from all states")

    # Category (only evaluated when restricted)
    categories = _split_csv(s.eligible_categories)
    if categories and "all" not in categories:
        if not category or not category.strip() or category.strip().lower() == "prefer not to say":
            pending.append(f"Eligible categories: {s.eligible_categories}")
        else:
            u_cat = category.strip().lower()
            if any(cat in u_cat or u_cat in cat for cat in categories):
                matched.append(f"Category matches ({category.strip()})")
            else:
                unmet.append(f"Restricted to categories: {s.eligible_categories}")

    # Gender (ONLY evaluated when scholarship specifies a published restriction)
    req_gender = (s.eligible_gender or "All").strip()
    if req_gender and req_gender.lower() != "all":
        if not gender or not gender.strip() or gender.strip().lower() == "prefer not to say":
            pending.append(f"Gender criteria applies: {req_gender}")
        elif gender.strip().lower() == req_gender.lower():
            matched.append(f"Meets gender criteria ({req_gender})")
        else:
            unmet.append(f"Published for {req_gender} applicants")

    # Income
    if s.maximum_income is not None:
        if annual_income is None:
            pending.append(f"Max family income: INR {int(s.maximum_income):,}")
        elif annual_income <= s.maximum_income:
            matched.append(f"Income within limit (<= INR {int(s.maximum_income):,})")
        else:
            unmet.append(f"Annual income exceeds limit of INR {int(s.maximum_income):,}")

    # Academic percentage
    if s.minimum_percentage is not None:
        if academic_percentage is None:
            pending.append(f"Minimum percentage: {s.minimum_percentage}%")
        elif academic_percentage >= s.minimum_percentage:
            matched.append(f"Academic score meets minimum ({s.minimum_percentage}%)")
        else:
            unmet.append(f"Minimum academic percentage is {s.minimum_percentage}%")

    if unmet:
        result = "Not eligible"
    elif pending:
        result = "Needs more information"
    else:
        result = "Eligible"
    return result, matched, unmet, pending


def _score_recommendations(
    scholarships: list[Scholarship],
    profile: StudentProfile | None,
    today: date,
) -> list[dict]:
    """Rule-based recommendation scorer (not ML/AI). Returns ranked scholarships with explicit reasons."""
    scored = []
    for s in scholarships:
        result, matched, unmet, _pending = evaluate_scholarship(
            s,
            education_level=profile.education_level if profile else None,
            course=profile.course if profile else None,
            state=profile.state if profile else None,
            annual_income=profile.annual_income if profile else None,
            academic_percentage=profile.academic_percentage if profile else None,
            category=profile.scholarship_category if profile else None,
            gender=profile.gender if profile else None,
        )
        rank = {"Eligible": 0, "Needs more information": 1, "Not eligible": 2}[result]
        score = max(0, len(matched) * 20 - len(unmet) * 25 + (30 if result == "Eligible" else 0))
        reasons = matched[:3] if matched else ["Listed in active scholarships matching upcoming deadlines"]
        scored.append((rank, -score, s.application_deadline or date.max, s, result, score, reasons))

    scored.sort(key=lambda t: (t[0], t[1], t[2]))
    output = []
    for _, _, _, s, result, score, reasons in scored[:6]:
        data = _serialize_deadline(s, today)
        data["eligibility_hint"] = result
        data["match_score"] = score
        data["match_reasons"] = reasons
        output.append(data)
    return output


# ---------------- Auth ----------------


@router.post("/api/auth/register", status_code=201, response_model=TokenResponse)
def register(data: UserCreate, db: Session = Depends(get_db)):
    email = str(data.email).strip().lower()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=409, detail="An account already exists with this email")
    user = User(
        full_name=data.full_name.strip(),
        email=email,
        hashed_password=hash_password(data.password),
        role="student",
    )
    db.add(user)
    db.flush()
    profile = StudentProfile(
        user_id=user.id,
        college=data.college.strip() if data.college else None,
        course=data.course.strip() if data.course else None,
        education_level=data.education_level.strip() if data.education_level else None,
        study_year=data.study_year,
        state=data.state.strip() if data.state else None,
        gender=data.gender.strip() if data.gender else None,
    )
    db.add(profile)
    db.commit()
    db.refresh(user)
    token = create_access_token(str(user.id), role=user.role)
    return TokenResponse(access_token=token, user=UserResponse.model_validate(user))


@router.post("/api/auth/login", response_model=TokenResponse)
def login(data: LoginRequest, db: Session = Depends(get_db)):
    email = str(data.email).strip().lower()
    user = db.query(User).filter(User.email == email).first()
    if not user or not verify_password(data.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Incorrect email or password")
    token = create_access_token(str(user.id), role=user.role)
    return TokenResponse(access_token=token, user=UserResponse.model_validate(user))


@router.get("/api/auth/me", response_model=UserResponse)
def me(user: User = Depends(get_current_user)):
    return UserResponse.model_validate(user)


# ---------------- Student Profile ----------------


@router.get("/api/student/profile")
def get_profile(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    p = user.profile
    if p is None:
        p = StudentProfile(user_id=user.id)
        db.add(p)
        db.commit()
        db.refresh(p)
    return _profile_to_dict(user, p)


@router.put("/api/student/profile")
def update_profile(data: ProfileUpdate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    p = user.profile
    if p is None:
        p = StudentProfile(user_id=user.id)
        db.add(p)
    payload = data.model_dump(exclude_unset=True)
    if "name" in payload and payload["name"] is not None:
        user.full_name = payload["name"].strip()
    for field in (
        "college",
        "course",
        "education_level",
        "study_year",
        "state",
        "annual_income",
        "academic_percentage",
        "scholarship_category",
        "gender",
    ):
        if field in payload:
            value = payload[field]
            if isinstance(value, str):
                value = value.strip() or None
            setattr(p, field, value)
    db.commit()
    db.refresh(p)
    return _profile_to_dict(user, p)


# ---------------- Scholarships Discovery ----------------


EXTERNAL_PORTALS = [
    {
        "name": "National Scholarship Portal",
        "provider_type": "Government",
        "url": "https://scholarships.gov.in/All-Scholarships",
        "integration_mode": "Verified Reference & Admin Import",
        "api_status": "No open public API (authorized departmental access only)",
    },
    {
        "name": "Karnataka SSP",
        "provider_type": "Government",
        "url": "https://ssp.karnataka.gov.in/",
        "integration_mode": "Verified Reference & Admin Import",
        "api_status": "No open public API (state portal auth required)",
    },
    {
        "name": "AICTE",
        "provider_type": "Government",
        "url": "https://www.aicte.gov.in/",
        "integration_mode": "Verified Reference & Admin Import",
        "api_status": "No open public API (applications processed via NSP)",
    },
    {
        "name": "Buddy4Study",
        "provider_type": "Private / Corporate",
        "url": "https://www.buddy4study.com/scholarships",
        "integration_mode": "Verified Reference & Admin Import",
        "api_status": "Closed platform (no public API; scraping prohibited by Terms)",
    },
    {
        "name": "Vidyasaarathi",
        "provider_type": "Private / Corporate",
        "url": "https://www.vidyasaarathi.co.in/",
        "integration_mode": "Verified Reference & Admin Import",
        "api_status": "Closed CSR platform (no public API; scraping prohibited by Terms)",
    },
]


@router.get("/api/sources/status")
def sources_status(db: Session = Depends(get_db)):
    published = db.query(Scholarship).filter(Scholarship.is_published == True).all()
    counts = Counter(s.official_source or "" for s in published)
    return {
        "total_published": len(published),
        "portals": [
            {
                **portal,
                "record_count": counts.get(portal["name"], 0),
                "verified_count": sum(
                    1
                    for s in published
                    if s.official_source == portal["name"]
                    and s.verification_status in ("Official Reference", "Verified")
                ),
            }
            for portal in EXTERNAL_PORTALS
        ],
    }


@router.get("/api/scholarships/stats")
def scholarship_stats(db: Session = Depends(get_db)):
    published = db.query(Scholarship).filter(Scholarship.is_published == True).all()
    today = date.today()
    gov_count = sum(1 for s in published if (s.provider_type or "Government").lower() == "government")
    priv_count = sum(1 for s in published if (s.provider_type or "").lower() == "private")
    corp_count = sum(1 for s in published if (s.provider_type or "").lower() == "corporate")
    upcoming_count = sum(
        1 for s in published if s.application_deadline and s.application_deadline >= today
    )
    verified_count = sum(
        1 for s in published if s.verification_status in ("Official Reference", "Verified")
    )
    sources = sorted({s.official_source for s in published if s.official_source})
    return {
        "total": len(published),
        "government": gov_count,
        "private": priv_count,
        "corporate": corp_count,
        "verified": verified_count,
        "demo": len(published) - verified_count,
        "upcoming_deadlines": upcoming_count,
        "total_award_pool": sum(s.amount for s in published),
        "sources": sources,
    }


@router.get("/api/scholarships/filters")
def scholarship_filters(db: Session = Depends(get_db)):
    items = db.query(Scholarship).filter(Scholarship.is_published == True).all()
    levels = sorted({s.education_level.strip() for s in items if s.education_level})
    states_set: set[str] = set()
    courses_set: set[str] = set()
    categories_set: set[str] = set()
    sources_set: set[str] = set()
    for s in items:
        for st in (s.eligible_states or "").split(","):
            st = st.strip()
            if st:
                states_set.add(st)
        for c in (s.eligible_courses or "").split(","):
            c = c.strip()
            if c:
                courses_set.add(c)
        for cat in (s.eligible_categories or "").split(","):
            cat = cat.strip()
            if cat:
                categories_set.add(cat)
        if s.official_source:
            sources_set.add(s.official_source.strip())
    return {
        "provider_types": ["Government", "Private", "Corporate"],
        "education_levels": levels,
        "states": sorted(states_set),
        "courses": sorted(courses_set),
        "categories": sorted(categories_set) or ["General", "OBC", "SC", "ST", "EWS", "Minority"],
        "official_sources": sorted(sources_set),
    }


@router.get("/api/scholarships/featured")
def featured_scholarships(db: Session = Depends(get_db)):
    items = (
        db.query(Scholarship)
        .filter(Scholarship.is_published == True, Scholarship.featured == True)
        .order_by(Scholarship.application_deadline.asc())
        .limit(6)
        .all()
    )
    return [_serialize_scholarship(x) for x in items]


@router.get("/api/scholarships/deadlines")
def upcoming_deadlines(
    days: int = Query(180, ge=1, le=730),
    limit: int = Query(12, ge=1, le=50),
    db: Session = Depends(get_db),
):
    today = date.today()
    cutoff = today + timedelta(days=days)
    items = (
        db.query(Scholarship)
        .filter(
            Scholarship.is_published == True,
            Scholarship.application_deadline.is_not(None),
            Scholarship.application_deadline >= today,
            Scholarship.application_deadline <= cutoff,
        )
        .order_by(Scholarship.application_deadline.asc())
        .limit(limit)
        .all()
    )
    return [_serialize_deadline(x, today) for x in items]


@router.get("/api/scholarships/recommended")
def recommended_scholarships(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    items = db.query(Scholarship).filter(Scholarship.is_published == True).all()
    return {
        "engine": "rule-based",
        "disclaimer": "Recommendations are generated using rule-based matching against published criteria.",
        "items": _score_recommendations(items, user.profile, date.today()),
    }


@router.get("/api/scholarships")
def list_scholarships(
    q: str | None = None,
    provider_type: str | None = None,
    state: str | None = None,
    education_level: str | None = None,
    course: str | None = None,
    category: str | None = None,
    official_source: str | None = None,
    min_amount: float | None = Query(None, ge=0),
    max_income: float | None = Query(None, ge=0),
    upcoming_only: bool = False,
    featured: bool | None = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(12, ge=1, le=100),
    sort: str = "deadline",
    db: Session = Depends(get_db),
):
    query = db.query(Scholarship).filter(Scholarship.is_published == True)
    if q and q.strip():
        term = f"%{q.strip()}%"
        query = query.filter(
            or_(
                Scholarship.title.ilike(term),
                Scholarship.organization.ilike(term),
                Scholarship.description.ilike(term),
                Scholarship.eligible_courses.ilike(term),
                Scholarship.official_source.ilike(term),
            )
        )
    if provider_type and provider_type.strip():
        query = query.filter(Scholarship.provider_type.ilike(provider_type.strip()))
    if state and state.strip():
        query = query.filter(
            or_(
                Scholarship.eligible_states.ilike(f"%{state.strip()}%"),
                Scholarship.eligible_states == "",
                Scholarship.eligible_states.ilike("%All India%"),
            )
        )
    if education_level and education_level.strip():
        query = query.filter(Scholarship.education_level.ilike(f"%{education_level.strip()}%"))
    if course and course.strip():
        query = query.filter(
            or_(
                Scholarship.eligible_courses.ilike(f"%{course.strip()}%"),
                Scholarship.eligible_courses == "",
                Scholarship.eligible_courses.ilike("%All%"),
            )
        )
    if category and category.strip():
        query = query.filter(
            or_(
                Scholarship.eligible_categories.ilike(f"%{category.strip()}%"),
                Scholarship.eligible_categories == "",
                Scholarship.eligible_categories.ilike("%All%"),
            )
        )
    if official_source and official_source.strip():
        query = query.filter(Scholarship.official_source.ilike(f"%{official_source.strip()}%"))
    if min_amount is not None:
        query = query.filter(Scholarship.amount >= min_amount)
    if max_income is not None:
        query = query.filter(
            or_(Scholarship.maximum_income.is_(None), Scholarship.maximum_income >= max_income)
        )
    if upcoming_only:
        query = query.filter(
            Scholarship.application_deadline.is_not(None),
            Scholarship.application_deadline >= date.today(),
        )
    if featured is not None:
        query = query.filter(Scholarship.featured == featured)

    if sort == "amount":
        query = query.order_by(Scholarship.amount.desc())
    elif sort == "amount_asc":
        query = query.order_by(Scholarship.amount.asc())
    elif sort == "newest":
        query = query.order_by(Scholarship.created_at.desc())
    else:
        query = query.order_by(Scholarship.application_deadline.asc().nulls_last())

    total = query.count()
    items = query.offset((page - 1) * page_size).limit(page_size).all()
    return {
        "items": [_serialize_scholarship(x) for x in items],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@router.get("/api/scholarships/{scholarship_id}")
def scholarship_detail(
    scholarship_id: int,
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    item = db.get(Scholarship, scholarship_id)
    if not item or (not item.is_published and (user is None or user.role != "admin")):
        raise HTTPException(status_code=404, detail="Scholarship not found")
    data = _serialize_deadline(item, date.today())
    if user:
        data["is_saved"] = (
            db.query(SavedScholarship)
            .filter_by(user_id=user.id, scholarship_id=item.id)
            .first()
            is not None
        )
        existing_app = (
            db.query(Application)
            .filter_by(user_id=user.id, scholarship_id=item.id)
            .first()
        )
        data["application"] = (
            {
                "id": existing_app.id,
                "status": existing_app.status,
                "application_date": existing_app.application_date.isoformat()
                if existing_app.application_date
                else None,
                "notes": existing_app.notes,
            }
            if existing_app
            else None
        )
    else:
        data["is_saved"] = False
        data["application"] = None
    return data


# ---------------- Eligibility Checker ----------------


@router.post("/api/eligibility/check")
def eligibility_check(data: EligibilityRequest, db: Session = Depends(get_db)):
    provided_fields = [
        name
        for name, val in data.model_dump().items()
        if val is not None and (not isinstance(val, str) or val.strip() != "")
    ]
    if not provided_fields:
        return {
            "result": "Needs more information",
            "reason": "Enter at least one detail (such as education level, state, category, income, or percentage) to check your matches.",
            "disclaimer": "Rule-based estimate only. ScholarConnect does not guarantee approval; final eligibility is determined by the official scholarship authority.",
            "summary": {"eligible": 0, "needs_info": 0, "not_eligible": 0},
            "matches": [],
        }

    scholarships = (
        db.query(Scholarship)
        .filter(Scholarship.is_published == True)
        .order_by(Scholarship.application_deadline.asc().nulls_last())
        .all()
    )
    matches = []
    counts = {"Eligible": 0, "Needs more information": 0, "Not eligible": 0}
    for s in scholarships:
        result, matched, unmet, pending = evaluate_scholarship(
            s,
            education_level=data.education_level,
            course=data.course,
            state=data.state,
            annual_income=data.annual_income,
            academic_percentage=data.academic_percentage,
            category=data.category,
            gender=data.gender,
        )
        counts[result] += 1
        if result == "Eligible":
            reason = "Meets all published criteria stored in ScholarConnect."
        elif result == "Needs more information":
            reason = "Provide missing details to confirm: " + "; ".join(pending)
        else:
            reason = "; ".join(unmet)
        matches.append(
            {
                "scholarship": _serialize_scholarship(s),
                "result": result,
                "reason": reason,
                "matched_criteria": matched,
                "unmet_criteria": unmet,
                "pending_criteria": pending,
            }
        )

    order = {"Eligible": 0, "Needs more information": 1, "Not eligible": 2}
    matches.sort(key=lambda m: (order[m["result"]], -len(m["matched_criteria"])))

    if counts["Eligible"] > 0:
        overall = "Eligible"
        summary_msg = f"You matched {counts['Eligible']} scholarship(s) based on the criteria provided."
    elif counts["Needs more information"] > 0:
        overall = "Needs more information"
        summary_msg = f"{counts['Needs more information']} scholarship(s) need a few more details to verify eligibility."
    else:
        overall = "Not eligible"
        summary_msg = "No published scholarships matched all of the entered criteria."

    return {
        "result": overall,
        "reason": summary_msg,
        "disclaimer": "Rule-based estimate only. ScholarConnect does not guarantee approval; final eligibility is determined by the official scholarship authority.",
        "summary": {
            "eligible": counts["Eligible"],
            "needs_info": counts["Needs more information"],
            "not_eligible": counts["Not eligible"],
        },
        "matches": matches,
    }


# ---------------- Saved Scholarships ----------------


@router.post("/api/saved/{scholarship_id}", status_code=201)
def save_scholarship(
    scholarship_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    scholarship = db.get(Scholarship, scholarship_id)
    if not scholarship or not scholarship.is_published:
        raise HTTPException(status_code=404, detail="Scholarship not found")
    existing = (
        db.query(SavedScholarship)
        .filter_by(user_id=user.id, scholarship_id=scholarship_id)
        .first()
    )
    if existing:
        return {"message": "Scholarship already saved", "scholarship_id": scholarship_id}
    item = SavedScholarship(user_id=user.id, scholarship_id=scholarship_id)
    db.add(item)
    db.commit()
    return {"message": "Scholarship saved", "scholarship_id": scholarship_id}


@router.get("/api/saved")
def list_saved(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    items = (
        db.query(SavedScholarship)
        .filter_by(user_id=user.id)
        .order_by(SavedScholarship.created_at.desc())
        .all()
    )
    today = date.today()
    return [_serialize_deadline(x.scholarship, today) for x in items]


@router.delete("/api/saved/{scholarship_id}", status_code=204)
def unsave_scholarship(
    scholarship_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = (
        db.query(SavedScholarship)
        .filter_by(user_id=user.id, scholarship_id=scholarship_id)
        .first()
    )
    if item:
        db.delete(item)
        db.commit()


# ---------------- Applications ----------------


@router.post("/api/applications", status_code=201)
def add_application(
    data: ApplicationCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    scholarship = db.get(Scholarship, data.scholarship_id)
    if not scholarship or not scholarship.is_published:
        raise HTTPException(status_code=404, detail="Scholarship not found")
    existing = (
        db.query(Application)
        .filter_by(user_id=user.id, scholarship_id=data.scholarship_id)
        .first()
    )
    if existing:
        raise HTTPException(status_code=409, detail="You are already tracking this scholarship")
    item = Application(
        user_id=user.id,
        scholarship_id=data.scholarship_id,
        status=data.status,
        application_date=data.application_date,
        notes=data.notes,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return {
        "id": item.id,
        "scholarship": _serialize_deadline(item.scholarship, date.today()),
        "status": item.status,
        "application_date": item.application_date.isoformat() if item.application_date else None,
        "notes": item.notes,
        "created_at": item.created_at.isoformat(),
        "updated_at": item.updated_at.isoformat(),
    }


@router.get("/api/applications")
def list_applications(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    items = (
        db.query(Application)
        .filter_by(user_id=user.id)
        .order_by(Application.updated_at.desc())
        .all()
    )
    today = date.today()
    return [
        {
            "id": x.id,
            "scholarship": _serialize_deadline(x.scholarship, today),
            "status": x.status,
            "application_date": x.application_date.isoformat() if x.application_date else None,
            "notes": x.notes,
            "created_at": x.created_at.isoformat(),
            "updated_at": x.updated_at.isoformat(),
        }
        for x in items
    ]


@router.put("/api/applications/{application_id}")
def update_application(
    application_id: int,
    data: ApplicationUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = db.get(Application, application_id)
    if not item or item.user_id != user.id:
        raise HTTPException(status_code=404, detail="Application record not found")
    payload = data.model_dump(exclude_unset=True)
    for field in ("status", "application_date", "notes"):
        if field in payload and (field != "status" or payload[field] is not None):
            setattr(item, field, payload[field])
    db.commit()
    db.refresh(item)
    return {
        "id": item.id,
        "scholarship": _serialize_deadline(item.scholarship, date.today()),
        "status": item.status,
        "application_date": item.application_date.isoformat() if item.application_date else None,
        "notes": item.notes,
        "created_at": item.created_at.isoformat(),
        "updated_at": item.updated_at.isoformat(),
    }


@router.delete("/api/applications/{application_id}", status_code=204)
def delete_application(
    application_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = db.get(Application, application_id)
    if not item or item.user_id != user.id:
        raise HTTPException(status_code=404, detail="Application record not found")
    db.delete(item)
    db.commit()


# ---------------- Student Dashboard ----------------


@router.get("/api/student/dashboard")
def student_dashboard(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    profile = user.profile
    published = db.query(Scholarship).filter(Scholarship.is_published == True).all()
    saved_count = db.query(SavedScholarship).filter_by(user_id=user.id).count()
    apps = db.query(Application).filter_by(user_id=user.id).all()
    today = date.today()

    eligible_count = 0
    for s in published:
        result, _m, _u, _p = evaluate_scholarship(
            s,
            education_level=profile.education_level if profile else None,
            course=profile.course if profile else None,
            state=profile.state if profile else None,
            annual_income=profile.annual_income if profile else None,
            academic_percentage=profile.academic_percentage if profile else None,
            category=profile.scholarship_category if profile else None,
            gender=profile.gender if profile else None,
        )
        if result == "Eligible":
            eligible_count += 1

    recommended = _score_recommendations(published, profile, today)
    upcoming = sorted(
        [s for s in published if s.application_deadline and s.application_deadline >= today],
        key=lambda s: s.application_deadline or date.max,
    )[:5]
    recent = sorted(published, key=lambda s: s.created_at, reverse=True)[:3]

    status_counts = Counter(a.status for a in apps)
    status_breakdown = [{"status": st, "count": status_counts.get(st, 0)} for st in APPLICATION_STATUS_LIST]

    return {
        "total_available": len(published),
        "eligible_scholarships": eligible_count,
        "saved_scholarships": saved_count,
        "total_applications": len(apps),
        "applications_in_progress": len(
            [x for x in apps if x.status in ("Interested", "Planning to Apply", "Applied", "Under Review")]
        ),
        "applications_approved": len([x for x in apps if x.status == "Approved"]),
        "upcoming_deadlines": len(upcoming),
        "profile_completion": _profile_completion(profile),
        "recommendation_engine": "rule-based",
        "status_breakdown": status_breakdown,
        "upcoming_deadlines_list": [_serialize_deadline(s, today) for s in upcoming],
        "recent": [_serialize_deadline(s, today) for s in recent],
        "recommended": recommended,
    }


# ---------------- Admin APIs ----------------


@router.get("/api/admin/dashboard")
def admin_dashboard(user: User = Depends(require_admin), db: Session = Depends(get_db)):
    users = db.query(User).all()
    scholarships = db.query(Scholarship).all()
    apps = db.query(Application).all()
    saved_count = db.query(func.count(SavedScholarship.id)).scalar() or 0

    app_status_counts = Counter(a.status for a in apps)
    level_counts = Counter(s.education_level for s in scholarships)
    provider_counts = Counter(s.provider_type or "Government" for s in scholarships)
    today = date.today()
    expiring_soon = [
        s
        for s in scholarships
        if s.is_published and s.application_deadline and 0 <= (s.application_deadline - today).days <= 30
    ]

    return {
        "users": len(users),
        "students": len([u for u in users if u.role == "student"]),
        "admins": len([u for u in users if u.role == "admin"]),
        "scholarships": len(scholarships),
        "published": len([s for s in scholarships if s.is_published]),
        "drafts": len([s for s in scholarships if not s.is_published]),
        "government": provider_counts.get("Government", 0),
        "private": provider_counts.get("Private", 0),
        "corporate": provider_counts.get("Corporate", 0),
        "verified": sum(1 for s in scholarships if s.verification_status in ("Official Reference", "Verified")),
        "demo": sum(1 for s in scholarships if s.verification_status == "DEMO DATA"),
        "expired": sum(
            1 for s in scholarships if s.application_deadline and s.application_deadline < today
        ),
        "applications": len(apps),
        "saved_total": saved_count,
        "expiring_30_days": len(expiring_soon),
        "applications_by_status": [
            {"status": st, "count": app_status_counts.get(st, 0)} for st in APPLICATION_STATUS_LIST
        ],
        "scholarships_by_level": [{"level": lvl, "count": cnt} for lvl, cnt in sorted(level_counts.items())],
        "scholarships_by_provider": [
            {"provider": p, "count": provider_counts.get(p, 0)}
            for p in ("Government", "Private", "Corporate")
        ],
    }


@router.post("/api/admin/scholarships/import")
def admin_import_scholarships(
    data: ScholarshipImportRequest,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    imported = 0
    updated = 0
    skipped = 0
    for rec in data.records:
        existing = (
            db.query(Scholarship)
            .filter(
                func.lower(Scholarship.title) == rec.title.strip().lower(),
                func.lower(Scholarship.official_source) == rec.official_source.strip().lower(),
            )
            .first()
        )
        if existing:
            if data.update_existing:
                for key, value in rec.model_dump().items():
                    setattr(existing, key, value)
                updated += 1
            else:
                skipped += 1
            continue
        db.add(Scholarship(**rec.model_dump()))
        imported += 1
    db.commit()
    return {"imported": imported, "updated": updated, "skipped": skipped}


@router.delete("/api/admin/scholarships/expired")
def admin_delete_expired_scholarships(
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    today = date.today()
    expired = (
        db.query(Scholarship)
        .filter(
            Scholarship.application_deadline.is_not(None),
            Scholarship.application_deadline < today,
        )
        .all()
    )
    count = len(expired)
    for item in expired:
        db.delete(item)
    db.commit()
    return {"deleted": count}


@router.post("/api/admin/scholarships/{scholarship_id}/verify")
def admin_verify_scholarship(
    scholarship_id: int,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    item = db.get(Scholarship, scholarship_id)
    if not item:
        raise HTTPException(status_code=404, detail="Scholarship not found")
    item.verification_status = "Verified"
    item.last_verified_at = date.today()
    db.commit()
    db.refresh(item)
    return _serialize_scholarship(item)


@router.get("/api/admin/scholarships")
def admin_list_scholarships(
    q: str | None = None,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    query = db.query(Scholarship)
    if q and q.strip():
        term = f"%{q.strip()}%"
        query = query.filter(
            or_(Scholarship.title.ilike(term), Scholarship.organization.ilike(term))
        )
    items = query.order_by(Scholarship.created_at.desc()).all()
    output = []
    for s in items:
        data = _serialize_scholarship(s)
        data["application_count"] = db.query(Application).filter_by(scholarship_id=s.id).count()
        data["saved_count"] = db.query(SavedScholarship).filter_by(scholarship_id=s.id).count()
        output.append(data)
    return output


@router.post("/api/admin/scholarships", status_code=201)
def admin_create_scholarship(
    data: ScholarshipBase,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    item = Scholarship(**data.model_dump())
    db.add(item)
    db.commit()
    db.refresh(item)
    return _serialize_scholarship(item)


@router.put("/api/admin/scholarships/{scholarship_id}")
def admin_update_scholarship(
    scholarship_id: int,
    data: ScholarshipBase,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    item = db.get(Scholarship, scholarship_id)
    if not item:
        raise HTTPException(status_code=404, detail="Scholarship not found")
    for key, value in data.model_dump().items():
        setattr(item, key, value)
    db.commit()
    db.refresh(item)
    return _serialize_scholarship(item)


@router.delete("/api/admin/scholarships/{scholarship_id}", status_code=204)
def admin_delete_scholarship(
    scholarship_id: int,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    item = db.get(Scholarship, scholarship_id)
    if not item:
        raise HTTPException(status_code=404, detail="Scholarship not found")
    db.delete(item)
    db.commit()


@router.get("/api/admin/users")
def admin_list_users(user: User = Depends(require_admin), db: Session = Depends(get_db)):
    users = db.query(User).order_by(User.created_at.desc()).all()
    output = []
    for u in users:
        p = u.profile
        output.append(
            {
                "id": u.id,
                "full_name": u.full_name,
                "email": u.email,
                "role": u.role,
                "created_at": u.created_at.isoformat(),
                "college": p.college if p else None,
                "course": p.course if p else None,
                "state": p.state if p else None,
                "saved_count": db.query(SavedScholarship).filter_by(user_id=u.id).count(),
                "application_count": db.query(Application).filter_by(user_id=u.id).count(),
            }
        )
    return output


@router.put("/api/admin/users/{user_id}/role")
def admin_update_user_role(
    user_id: int,
    data: AdminRoleUpdate,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    target = db.get(User, user_id)
    if not target:
        raise HTTPException(status_code=404, detail="User not found")
    if target.id == admin.id and data.role != "admin":
        raise HTTPException(status_code=400, detail="You cannot remove your own admin role")
    target.role = data.role
    db.commit()
    db.refresh(target)
    return UserResponse.model_validate(target).model_dump(mode="json")


@router.get("/api/admin/applications")
def admin_list_applications(user: User = Depends(require_admin), db: Session = Depends(get_db)):
    apps = db.query(Application).order_by(Application.updated_at.desc()).all()
    return [
        {
            "id": a.id,
            "student_name": a.user.full_name,
            "student_email": a.user.email,
            "scholarship_id": a.scholarship_id,
            "scholarship_title": a.scholarship.title,
            "status": a.status,
            "application_date": a.application_date.isoformat() if a.application_date else None,
            "updated_at": a.updated_at.isoformat(),
        }
        for a in apps
    ]
