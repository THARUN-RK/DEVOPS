from datetime import date
from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import or_
from sqlalchemy.orm import Session
import jwt
from ..database import get_db
from ..core.security import create_access_token, decode_access_token, hash_password, verify_password
from ..models import User, StudentProfile, Scholarship, SavedScholarship, Application
from ..schemas import *

router = APIRouter()
bearer = HTTPBearer(auto_error=False)


def get_current_user(credentials: HTTPAuthorizationCredentials | None = Depends(bearer), db: Session = Depends(get_db)):
    if credentials is None:
        raise HTTPException(status_code=401, detail="Authentication required")
    try:
        user_id = int(decode_access_token(credentials.credentials))
    except (jwt.PyJWTError, ValueError):
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user


def require_admin(user: User = Depends(get_current_user)):
    if user.role != "admin":
        raise HTTPException(status_code=403, detail="Administrator access required")
    return user


@router.post("/api/auth/register", status_code=201)
def register(data: UserCreate, db: Session = Depends(get_db)):
    if db.query(User).filter(User.email == str(data.email).lower()).first():
        raise HTTPException(409, "An account already exists with this email")
    user = User(full_name=data.full_name, email=str(data.email).lower(), hashed_password=hash_password(data.password), role="student")
    db.add(user)
    db.flush()
    profile = StudentProfile(user_id=user.id, college=data.college, course=data.course, education_level=None, study_year=data.study_year)
    db.add(profile)
    db.commit()
    db.refresh(user)
    token = create_access_token(str(user.id))
    return TokenResponse(access_token=token, user=UserResponse.model_validate(user))


@router.post("/api/auth/login")
def login(data: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == str(data.email).lower()).first()
    if not user or not verify_password(data.password, user.hashed_password):
        raise HTTPException(401, "Incorrect email or password")
    token = create_access_token(str(user.id))
    return TokenResponse(access_token=token, user=UserResponse.model_validate(user))


@router.get("/api/auth/me")
def me(user: User = Depends(get_current_user)):
    return UserResponse.model_validate(user)


@router.get("/api/student/profile")
def profile(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    p = user.profile or StudentProfile(user_id=user.id)
    if p.id is None:
        db.add(p)
        db.commit()
        db.refresh(p)
    return {"name": user.full_name, "college": p.college, "course": p.course, "education_level": p.education_level,
            "study_year": p.study_year, "state": p.state, "annual_income": p.annual_income,
            "academic_percentage": p.academic_percentage, "scholarship_category": p.scholarship_category}


@router.put("/api/student/profile")
def update_profile(data: ProfileUpdate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    p = user.profile
    if p is None:
        p = StudentProfile(user_id=user.id)
        db.add(p)
    if data.name is not None:
        user.full_name = data.name
    for field in ("college", "course", "education_level", "study_year", "state", "annual_income", "academic_percentage", "scholarship_category"):
        value = getattr(data, field)
        if value is not None:
            setattr(p, field, value)
    db.commit()
    db.refresh(p)
    return {"name": user.full_name, "college": p.college, "course": p.course, "education_level": p.education_level,
            "study_year": p.study_year, "state": p.state, "annual_income": p.annual_income,
            "academic_percentage": p.academic_percentage, "scholarship_category": p.scholarship_category}


@router.get("/api/scholarships")
def list_scholarships(q: str | None = None, state: str | None = None, education_level: str | None = None,
                      course: str | None = None, page: int = Query(1, ge=1),
                      page_size: int = Query(12, ge=1, le=100),
                      sort: str = "deadline", db: Session = Depends(get_db)):
    query = db.query(Scholarship).filter(Scholarship.is_published == True)
    if q:
        query = query.filter(or_(Scholarship.title.ilike(f"%{q}%"), Scholarship.organization.ilike(f"%{q}%")))
    if state:
        query = query.filter(or_(Scholarship.eligible_states.ilike(f"%{state}%"), Scholarship.eligible_states == ""))
    if education_level:
        query = query.filter(Scholarship.education_level.ilike(f"%{education_level}%"))
    if course:
        query = query.filter(Scholarship.eligible_courses.ilike(f"%{course}%"))
    if sort == "amount":
        query = query.order_by(Scholarship.amount.desc())
    else:
        query = query.order_by(Scholarship.application_deadline.asc())
    total = query.count()
    items = query.offset((page - 1) * page_size).limit(page_size).all()
    return {"items": [ScholarshipResponse.model_validate(x).model_dump(mode="json") for x in items],
            "total": total, "page": page, "page_size": page_size}


@router.get("/api/scholarships/featured")
def featured(db: Session = Depends(get_db)):
    items = db.query(Scholarship).filter(Scholarship.is_published == True, Scholarship.featured == True).limit(6).all()
    return [ScholarshipResponse.model_validate(x).model_dump(mode="json") for x in items]


@router.get("/api/scholarships/recommended")
def recommended(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    profile = user.profile
    query = db.query(Scholarship).filter(Scholarship.is_published == True)
    if profile and profile.education_level:
        query = query.filter(Scholarship.education_level.ilike(f"%{profile.education_level}%"))
    items = query.limit(6).all()
    return [ScholarshipResponse.model_validate(x).model_dump(mode="json") for x in items]


@router.get("/api/scholarships/{scholarship_id}")
def scholarship_detail(scholarship_id: int, db: Session = Depends(get_db)):
    item = db.get(Scholarship, scholarship_id)
    if not item:
        raise HTTPException(404, "Scholarship not found")
    return ScholarshipResponse.model_validate(item).model_dump(mode="json")


@router.post("/api/eligibility/check")
def eligibility_check(data: EligibilityRequest, db: Session = Depends(get_db)):
    missing = [name for name, value in data.model_dump().items() if value is None]
    if missing:
        return {"result": "Needs additional information", "reason": f"Please provide: {', '.join(missing)}.",
                "disclaimer": "Final eligibility is determined by the scholarship provider.", "matches": []}
    matches = []
    for s in db.query(Scholarship).filter(Scholarship.is_published == True).all():
        reasons = []
        if s.minimum_percentage is not None and (data.academic_percentage or 0) < s.minimum_percentage:
            reasons.append(f"Minimum academic percentage: {s.minimum_percentage}%")
        if s.maximum_income is not None and (data.annual_income or 0) > s.maximum_income:
            reasons.append(f"Annual income exceeds the stated limit of {s.maximum_income}")
        if s.eligible_states and data.state and data.state.lower() not in s.eligible_states.lower():
            reasons.append("State is outside the listed eligibility states")
        if s.eligible_courses and data.course and data.course.lower() not in s.eligible_courses.lower():
            reasons.append("Course is outside the listed eligible courses")
        matches.append({"scholarship": ScholarshipResponse.model_validate(s).model_dump(mode="json"),
                        "result": "Eligible" if not reasons else "Not eligible", "reason": "Matches the available criteria." if not reasons else "; ".join(reasons)})
    return {"result": "Eligible" if any(x["result"] == "Eligible" for x in matches) else "Not eligible",
            "reason": "Based on the information provided against the criteria stored in ScholarConnect.",
            "disclaimer": "Final eligibility is determined by the scholarship provider.", "matches": matches}


@router.post("/api/saved/{scholarship_id}", status_code=201)
def save_scholarship(scholarship_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not db.get(Scholarship, scholarship_id):
        raise HTTPException(404, "Scholarship not found")
    existing = db.query(SavedScholarship).filter_by(user_id=user.id, scholarship_id=scholarship_id).first()
    if existing:
        raise HTTPException(409, "Scholarship already saved")
    item = SavedScholarship(user_id=user.id, scholarship_id=scholarship_id)
    db.add(item)
    db.commit()
    return {"message": "Scholarship saved"}


@router.get("/api/saved")
def saved(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    items = db.query(SavedScholarship).filter_by(user_id=user.id).all()
    return [ScholarshipResponse.model_validate(x.scholarship).model_dump(mode="json") for x in items]


@router.delete("/api/saved/{scholarship_id}", status_code=204)
def unsave(scholarship_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    item = db.query(SavedScholarship).filter_by(user_id=user.id, scholarship_id=scholarship_id).first()
    if item:
        db.delete(item)
        db.commit()
    return None


@router.post("/api/applications", status_code=201)
def add_application(data: ApplicationCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not db.get(Scholarship, data.scholarship_id):
        raise HTTPException(404, "Scholarship not found")
    item = Application(user_id=user.id, scholarship_id=data.scholarship_id, status=data.status,
                       application_date=data.application_date, notes=data.notes)
    db.add(item)
    db.commit()
    db.refresh(item)
    return {"id": item.id, "scholarship": ScholarshipResponse.model_validate(item.scholarship).model_dump(mode="json"),
            "status": item.status, "application_date": item.application_date, "notes": item.notes}


@router.get("/api/applications")
def applications(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    items = db.query(Application).filter_by(user_id=user.id).order_by(Application.updated_at.desc()).all()
    return [{"id": x.id, "scholarship": ScholarshipResponse.model_validate(x.scholarship).model_dump(mode="json"),
             "status": x.status, "application_date": x.application_date, "notes": x.notes,
             "created_at": x.created_at, "updated_at": x.updated_at} for x in items]


@router.put("/api/applications/{application_id}")
def update_application(application_id: int, data: ApplicationUpdate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    item = db.get(Application, application_id)
    if not item or item.user_id != user.id:
        raise HTTPException(404, "Application record not found")
    for field in ("status", "application_date", "notes"):
        value = getattr(data, field)
        if value is not None:
            setattr(item, field, value)
    db.commit()
    db.refresh(item)
    return {"id": item.id, "status": item.status, "application_date": item.application_date, "notes": item.notes}


@router.delete("/api/applications/{application_id}", status_code=204)
def delete_application(application_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    item = db.get(Application, application_id)
    if not item or item.user_id != user.id:
        raise HTTPException(404, "Application record not found")
    db.delete(item)
    db.commit()
    return None


@router.get("/api/student/dashboard")
def dashboard(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    available = db.query(Scholarship).filter_by(is_published=True).count()
    saved_count = db.query(SavedScholarship).filter_by(user_id=user.id).count()
    apps = db.query(Application).filter_by(user_id=user.id).all()
    today = date.today()
    upcoming = db.query(Scholarship).filter(Scholarship.is_published == True,
                                             Scholarship.application_deadline >= today).order_by(Scholarship.application_deadline).limit(5).all()
    recent = db.query(Scholarship).filter_by(is_published=True).order_by(Scholarship.created_at.desc()).limit(5).all()
    return {"total_available": available, "eligible_scholarships": available,
            "saved_scholarships": saved_count, "applications_in_progress": len([x for x in apps if x.status not in ("Approved", "Rejected")]),
            "upcoming_deadlines": len(upcoming),
            "recommended": [ScholarshipResponse.model_validate(x).model_dump(mode="json") for x in upcoming],
            "recent": [ScholarshipResponse.model_validate(x).model_dump(mode="json") for x in recent]}


@router.get("/api/admin/dashboard")
def admin_dashboard(user: User = Depends(require_admin), db: Session = Depends(get_db)):
    return {"users": db.query(User).count(), "scholarships": db.query(Scholarship).count(),
            "published": db.query(Scholarship).filter_by(is_published=True).count(),
            "applications": db.query(Application).count()}


@router.post("/api/admin/scholarships", status_code=201)
def admin_create(data: ScholarshipBase, user: User = Depends(require_admin), db: Session = Depends(get_db)):
    item = Scholarship(**data.model_dump())
    db.add(item)
    db.commit()
    db.refresh(item)
    return ScholarshipResponse.model_validate(item).model_dump(mode="json")


@router.put("/api/admin/scholarships/{scholarship_id}")
def admin_update(scholarship_id: int, data: ScholarshipBase, user: User = Depends(require_admin), db: Session = Depends(get_db)):
    item = db.get(Scholarship, scholarship_id)
    if not item:
        raise HTTPException(404, "Scholarship not found")
    for key, value in data.model_dump().items():
        setattr(item, key, value)
    db.commit()
    db.refresh(item)
    return ScholarshipResponse.model_validate(item).model_dump(mode="json")


@router.delete("/api/admin/scholarships/{scholarship_id}", status_code=204)
def admin_delete(scholarship_id: int, user: User = Depends(require_admin), db: Session = Depends(get_db)):
    item = db.get(Scholarship, scholarship_id)
    if not item:
        raise HTTPException(404, "Scholarship not found")
    db.delete(item)
    db.commit()
    return None


@router.get("/api/admin/users")
def admin_users(user: User = Depends(require_admin), db: Session = Depends(get_db)):
    return [UserResponse.model_validate(x).model_dump(mode="json") for x in db.query(User).all()]
