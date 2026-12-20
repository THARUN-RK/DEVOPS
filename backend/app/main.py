import logging
import time
from contextlib import asynccontextmanager
from datetime import date, timedelta

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import PlainTextResponse
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from .core.config import settings
from .core.security import hash_password
from .database import Base, SessionLocal, engine
from .models import Scholarship, User
from .routes import router
from .seed_official import VERIFIED_OFFICIAL_SCHOLARSHIPS

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
logger = logging.getLogger("scholarconnect")

_request_metrics = {"total": 0, "errors": 0, "latency_ms_sum": 0.0}


_DEMO_METADATA: dict[str, dict[str, str]] = {
    "National Merit Assistance Scholarship": {
        "provider_type": "Government",
        "official_source": "National Scholarship Portal",
        "eligible_categories": "General, OBC, SC, ST, EWS, Minority",
        "eligible_gender": "All",
    },
    "Engineering Excellence Innovation Award": {
        "provider_type": "Private",
        "official_source": "Buddy4Study",
        "eligible_categories": "",
        "eligible_gender": "All",
    },
    "Karnataka Student Development Grant": {
        "provider_type": "Government",
        "official_source": "Karnataka SSP",
        "eligible_categories": "SC, ST, OBC, EWS, Minority",
        "eligible_gender": "All",
    },
    "Postgraduate Research Fellowship": {
        "provider_type": "Government",
        "official_source": "AICTE",
        "eligible_categories": "",
        "eligible_gender": "All",
    },
    "Women in STEM Future Leaders Grant": {
        "provider_type": "Private",
        "official_source": "Vidyasaarathi",
        "eligible_categories": "",
        "eligible_gender": "Female",
    },
    "First-Generation College Support Bursary": {
        "provider_type": "Private",
        "official_source": "Buddy4Study",
        "eligible_categories": "General, OBC, SC, ST, EWS, Minority",
        "eligible_gender": "All",
    },
    "Maharashtra Higher Education Merit Aid": {
        "provider_type": "Government",
        "official_source": "National Scholarship Portal",
        "eligible_categories": "OBC, SC, ST, EWS",
        "eligible_gender": "All",
    },
    "Delhi NCR Digital Skills Scholarship": {
        "provider_type": "Private",
        "official_source": "Vidyasaarathi",
        "eligible_categories": "",
        "eligible_gender": "All",
    },
    "Rural Talent Advancement Fellowship": {
        "provider_type": "Government",
        "official_source": "National Scholarship Portal",
        "eligible_categories": "SC, ST, OBC, EWS",
        "eligible_gender": "All",
    },
    "AI & Data Science Masters Grant": {
        "provider_type": "Private",
        "official_source": "Buddy4Study",
        "eligible_categories": "",
        "eligible_gender": "All",
    },
    "Tamil Nadu Graduate Tuition Relief": {
        "provider_type": "Government",
        "official_source": "National Scholarship Portal",
        "eligible_categories": "OBC, SC, ST, Minority",
        "eligible_gender": "All",
    },
    "Pre-University Achievers Stipend": {
        "provider_type": "Government",
        "official_source": "Karnataka SSP",
        "eligible_categories": "",
        "eligible_gender": "All",
    },
}


def backfill_demo_metadata():
    """Idempotently enrich existing DEMO DATA rows with provider_type, source, category, and gender."""
    db = SessionLocal()
    try:
        rows = db.query(Scholarship).filter(Scholarship.verification_status == "DEMO DATA").all()
        changed = False
        for row in rows:
            meta = _DEMO_METADATA.get(row.title)
            if not meta:
                continue
            if row.official_source in ("", "Official Portal"):
                row.provider_type = meta["provider_type"]
                row.official_source = meta["official_source"]
                row.eligible_categories = meta["eligible_categories"]
                row.eligible_gender = meta["eligible_gender"]
                changed = True
        if changed:
            db.commit()
    finally:
        db.close()


def seed_official_references():
    """Idempotently add verified, officially published Indian scholarship references without overwriting existing records."""
    db = SessionLocal()
    try:
        existing_titles = {row[0].strip().lower() for row in db.query(Scholarship.title).all()}
        added = 0
        for rec in VERIFIED_OFFICIAL_SCHOLARSHIPS:
            if rec["title"].strip().lower() in existing_titles:
                continue
            db.add(Scholarship(**rec))
            added += 1
        if added:
            db.commit()
            logger.info("seeded_official_references count=%s", added)
    finally:
        db.close()


def seed_demo():
    today = date.today()
    db = SessionLocal()
    try:
        if db.query(Scholarship).count() == 0:
            demo = [
                Scholarship(
                    title="National Merit Assistance Scholarship",
                    organization="ScholarConnect DEMO Portal",
                    provider_type="Government",
                    official_source="National Scholarship Portal",
                    description="Demonstration need-and-merit scholarship supporting undergraduate students across India. Verify criteria on the official portal before applying.",
                    amount=50000,
                    education_level="Undergraduate",
                    eligible_courses="B.E, B.Tech, B.Sc, B.Com, B.A",
                    eligible_states="",
                    eligible_categories="General, OBC, SC, ST, EWS, Minority",
                    eligible_gender="All",
                    maximum_income=500000,
                    minimum_percentage=60,
                    eligibility_details="DEMO DATA: Open to undergraduate students with family income up to INR 5,00,000 and minimum 60% academic score.",
                    required_documents="Income certificate, academic marksheets, identity proof, bank passbook",
                    application_deadline=today + timedelta(days=25),
                    official_url="https://scholarships.gov.in/",
                    verification_status="DEMO DATA",
                    last_verified_at=today,
                    featured=True,
                ),
                Scholarship(
                    title="Engineering Excellence Innovation Award",
                    organization="TechBridge Foundation DEMO",
                    provider_type="Private",
                    official_source="Buddy4Study",
                    description="Demonstration award helping high-performing engineering undergraduates cover tuition, lab gear, and research costs.",
                    amount=75000,
                    education_level="Engineering",
                    eligible_courses="B.E, B.Tech, Computer Science, AI, ECE, Mechanical",
                    eligible_states="Karnataka, Tamil Nadu, Telangana, Maharashtra",
                    eligible_categories="",
                    eligible_gender="All",
                    maximum_income=800000,
                    minimum_percentage=75,
                    eligibility_details="DEMO DATA: Engineering students with 75%+ aggregate and annual family income under INR 8,00,000.",
                    required_documents="College ID, semester marksheets, income proof, statement of purpose",
                    application_deadline=today + timedelta(days=42),
                    official_url="https://www.buddy4study.com/scholarships",
                    verification_status="DEMO DATA",
                    last_verified_at=today,
                    featured=True,
                ),
                Scholarship(
                    title="Karnataka Student Development Grant",
                    organization="State SSP DEMO",
                    provider_type="Government",
                    official_source="Karnataka SSP",
                    description="Demonstration state grant assisting diploma and polytechnic students domiciled in Karnataka.",
                    amount=40000,
                    education_level="Diploma",
                    eligible_courses="Diploma, Polytechnic, Engineering",
                    eligible_states="Karnataka",
                    eligible_categories="SC, ST, OBC, EWS, Minority",
                    eligible_gender="All",
                    maximum_income=600000,
                    minimum_percentage=55,
                    eligibility_details="DEMO DATA: Karnataka domicile students enrolled in recognized diploma or polytechnic programs.",
                    required_documents="Domicile certificate, marksheets, Aadhaar-linked bank details, fee receipt",
                    application_deadline=today + timedelta(days=18),
                    official_url="https://ssp.karnataka.gov.in/",
                    verification_status="DEMO DATA",
                    last_verified_at=today,
                    featured=True,
                ),
                Scholarship(
                    title="Postgraduate Research Fellowship",
                    organization="Academic Horizons DEMO",
                    provider_type="Government",
                    official_source="AICTE",
                    description="Demonstration fellowship supporting M.Tech, M.E, and M.Sc students pursuing applied science and computing research.",
                    amount=120000,
                    education_level="Postgraduate",
                    eligible_courses="M.E, M.Tech, M.Sc, MCA",
                    eligible_states="",
                    eligible_categories="",
                    eligible_gender="All",
                    maximum_income=None,
                    minimum_percentage=80,
                    eligibility_details="DEMO DATA: Merit-based fellowship with no income cap. Requires 80%+ in undergraduate degree.",
                    required_documents="UG degree certificate, research abstract, two faculty recommendation letters",
                    application_deadline=today + timedelta(days=68),
                    official_url="https://www.aicte.gov.in/",
                    verification_status="DEMO DATA",
                    last_verified_at=today,
                    featured=True,
                ),
                Scholarship(
                    title="Women in STEM Future Leaders Grant",
                    organization="BrightPath Initiative DEMO",
                    provider_type="Private",
                    official_source="Vidyasaarathi",
                    description="Demonstration scholarship encouraging female students in science, technology, engineering, and mathematics programs.",
                    amount=65000,
                    education_level="Undergraduate",
                    eligible_courses="B.Tech, B.E, B.Sc, BCA, Data Science",
                    eligible_states="",
                    eligible_categories="",
                    eligible_gender="Female",
                    maximum_income=750000,
                    minimum_percentage=70,
                    eligibility_details="DEMO DATA: Open to eligible female STEM students with strong academic standing and leadership potential.",
                    required_documents="Academic transcript, enrollment letter, income proof, short essay",
                    application_deadline=today + timedelta(days=54),
                    official_url="https://www.vidyasaarathi.co.in/",
                    verification_status="DEMO DATA",
                    last_verified_at=today,
                    featured=True,
                ),
                Scholarship(
                    title="First-Generation College Support Bursary",
                    organization="CivicEdu Trust DEMO",
                    provider_type="Private",
                    official_source="Buddy4Study",
                    description="Demonstration bursary providing financial relief and mentorship for first-generation undergraduate students.",
                    amount=35000,
                    education_level="Undergraduate",
                    eligible_courses="All",
                    eligible_states="Kerala, Tamil Nadu, Karnataka, Andhra Pradesh",
                    eligible_categories="General, OBC, SC, ST, EWS, Minority",
                    eligible_gender="All",
                    maximum_income=350000,
                    minimum_percentage=55,
                    eligibility_details="DEMO DATA: Family annual income up to INR 3,50,000 and enrolled full-time in a recognized college.",
                    required_documents="Income certificate, college admission letter, self-declaration, bank details",
                    application_deadline=today + timedelta(days=12),
                    official_url="https://www.buddy4study.com/scholarships",
                    verification_status="DEMO DATA",
                    last_verified_at=today,
                    featured=True,
                ),
                Scholarship(
                    title="Maharashtra Higher Education Merit Aid",
                    organization="MahaScholar DEMO",
                    provider_type="Government",
                    official_source="National Scholarship Portal",
                    description="Demonstration state merit-cum-means scholarship for students studying in Maharashtra institutions.",
                    amount=45000,
                    education_level="Undergraduate",
                    eligible_courses="B.E, B.Tech, B.Com, B.Sc, BBA",
                    eligible_states="Maharashtra",
                    eligible_categories="OBC, SC, ST, EWS",
                    eligible_gender="All",
                    maximum_income=800000,
                    minimum_percentage=65,
                    eligibility_details="DEMO DATA: Residents of Maharashtra with at least 65% in the previous qualifying exam.",
                    required_documents="Domicile proof, income certificate, previous exam marksheet, fee receipt",
                    application_deadline=today + timedelta(days=90),
                    official_url="https://scholarships.gov.in/",
                    verification_status="DEMO DATA",
                    last_verified_at=today,
                    featured=False,
                ),
                Scholarship(
                    title="Delhi NCR Digital Skills Scholarship",
                    organization="CloudSpark Foundation DEMO",
                    provider_type="Private",
                    official_source="Vidyasaarathi",
                    description="Demonstration grant for students pursuing computer science, cybersecurity, cloud, or DevOps tracks.",
                    amount=55000,
                    education_level="Engineering",
                    eligible_courses="B.Tech, BCA, MCA, Computer Science, IT",
                    eligible_states="Delhi, Haryana, Uttar Pradesh",
                    eligible_categories="",
                    eligible_gender="All",
                    maximum_income=600000,
                    minimum_percentage=68,
                    eligibility_details="DEMO DATA: Enrolled in a computing program with portfolio or GitHub project links.",
                    required_documents="College ID, marksheet, GitHub/project link, income proof",
                    application_deadline=today + timedelta(days=34),
                    official_url="https://www.vidyasaarathi.co.in/",
                    verification_status="DEMO DATA",
                    last_verified_at=today,
                    featured=False,
                ),
                Scholarship(
                    title="Rural Talent Advancement Fellowship",
                    organization="GramShiksha DEMO",
                    provider_type="Government",
                    official_source="National Scholarship Portal",
                    description="Demonstration scholarship supporting high-achieving students from rural and semi-urban districts.",
                    amount=30000,
                    education_level="Diploma",
                    eligible_courses="All",
                    eligible_states="",
                    eligible_categories="SC, ST, OBC, EWS",
                    eligible_gender="All",
                    maximum_income=300000,
                    minimum_percentage=60,
                    eligibility_details="DEMO DATA: Household income up to INR 3,00,000 with 60%+ score in previous academic year.",
                    required_documents="Income certificate, bonafide certificate, marksheet, residence proof",
                    application_deadline=today + timedelta(days=76),
                    official_url="https://scholarships.gov.in/",
                    verification_status="DEMO DATA",
                    last_verified_at=today,
                    featured=False,
                ),
                Scholarship(
                    title="AI & Data Science Masters Grant",
                    organization="OpenCompute Scholars DEMO",
                    provider_type="Private",
                    official_source="Buddy4Study",
                    description="Demonstration postgraduate award for students conducting thesis work in ML, data engineering, or distributed systems.",
                    amount=150000,
                    education_level="Postgraduate",
                    eligible_courses="M.Tech, M.Sc, Data Science, AI, Computer Science",
                    eligible_states="",
                    eligible_categories="",
                    eligible_gender="All",
                    maximum_income=1000000,
                    minimum_percentage=78,
                    eligibility_details="DEMO DATA: Full-time PG students with 78%+ score and an active research proposal.",
                    required_documents="Research proposal, UG transcript, advisor endorsement, CV",
                    application_deadline=today + timedelta(days=110),
                    official_url="https://www.buddy4study.com/scholarships",
                    verification_status="DEMO DATA",
                    last_verified_at=today,
                    featured=False,
                ),
                Scholarship(
                    title="Tamil Nadu Graduate Tuition Relief",
                    organization="SouthernEdu Portal DEMO",
                    provider_type="Government",
                    official_source="National Scholarship Portal",
                    description="Demonstration state assistance covering semester tuition for meritorious engineering and arts graduates.",
                    amount=42000,
                    education_level="Engineering",
                    eligible_courses="B.E, B.Tech, B.Sc",
                    eligible_states="Tamil Nadu",
                    eligible_categories="OBC, SC, ST, Minority",
                    eligible_gender="All",
                    maximum_income=500000,
                    minimum_percentage=62,
                    eligibility_details="DEMO DATA: Tamil Nadu residents with family income up to INR 5,00,000.",
                    required_documents="Community/domicile proof, income certificate, marksheets, bonafide letter",
                    application_deadline=today + timedelta(days=50),
                    official_url="https://scholarships.gov.in/",
                    verification_status="DEMO DATA",
                    last_verified_at=today,
                    featured=False,
                ),
                Scholarship(
                    title="Pre-University Achievers Stipend",
                    organization="EarlyBright Foundation DEMO",
                    provider_type="Government",
                    official_source="Karnataka SSP",
                    description="Demonstration stipend assisting high school and pre-university students preparing for college entrance exams.",
                    amount=20000,
                    education_level="High School",
                    eligible_courses="Science, Commerce, Arts, All",
                    eligible_states="",
                    eligible_categories="",
                    eligible_gender="All",
                    maximum_income=400000,
                    minimum_percentage=70,
                    eligibility_details="DEMO DATA: Students currently in Class 11/12 or PUC with 70%+ in Class 10 board exams.",
                    required_documents="Class 10 marksheet, school ID, income proof, bank account copy",
                    application_deadline=today + timedelta(days=29),
                    official_url="https://ssp.karnataka.gov.in/",
                    verification_status="DEMO DATA",
                    last_verified_at=today,
                    featured=False,
                ),
            ]
            db.add_all(demo)
            db.commit()
    finally:
        db.close()
    backfill_demo_metadata()
    seed_official_references()


def seed_admin():
    if not settings.admin_email or not settings.admin_password:
        return
    db = SessionLocal()
    try:
        email = settings.admin_email.strip().lower()
        user = db.query(User).filter(User.email == email).first()
        if user:
            if user.role != "admin":
                user.role = "admin"
                db.commit()
            return
        db.add(
            User(
                full_name="ScholarConnect Administrator",
                email=email,
                hashed_password=hash_password(settings.admin_password),
                role="admin",
            )
        )
        db.commit()
    finally:
        db.close()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    if settings.environment == "production" and settings.secret_key == "change-this-local-development-key":
        logger.warning("SECRET_KEY is using the default development value in production!")
    Base.metadata.create_all(bind=engine)
    seed_demo()
    seed_admin()
    yield


app = FastAPI(
    title="ScholarConnect API",
    version="2.0.0",
    description="Full-stack scholarship discovery, eligibility checking, and application tracking API.",
    lifespan=lifespan,
)

@app.middleware("http")
async def security_and_timing_middleware(request: Request, call_next):
    start = time.perf_counter()
    response = await call_next(request)
    duration = round((time.perf_counter() - start) * 1000, 2)
    _request_metrics["total"] += 1
    _request_metrics["latency_ms_sum"] += duration
    if response.status_code >= 500:
        _request_metrics["errors"] += 1
    logger.info(
        "http_request method=%s path=%s status=%s duration_ms=%s",
        request.method,
        request.url.path,
        response.status_code,
        duration,
    )
    response.headers["X-Response-Time-Ms"] = str(duration)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    return response


# Register CORSMiddleware last so it wraps outermost (preflight & error responses always include CORS headers).
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    return {
        "service": "ScholarConnect API",
        "version": "2.0.0",
        "status": "ok",
        "frontend": "https://tharun-rk.github.io/DEVOPS/",
        "docs": "/docs",
        "health": "/health",
        "readiness": "/api/health/ready",
        "scholarships": "/api/scholarships",
        "stats": "/api/scholarships/stats",
    }


@app.get("/health")
def health():
    return {"status": "ok", "service": "scholarconnect", "version": "2.0.0"}


@app.get("/api/health")
def api_health():
    db = SessionLocal()
    try:
        db.execute(text("SELECT 1"))
        return {"status": "ok", "database": "connected", "environment": settings.environment}
    except (SQLAlchemyError, OSError):
        return {"status": "degraded", "database": "unreachable", "environment": settings.environment}
    finally:
        db.close()


@app.get("/api/health/ready")
def readiness():
    db = SessionLocal()
    try:
        db.execute(text("SELECT 1"))
        return {"status": "ready", "database": "connected"}
    except (SQLAlchemyError, OSError) as exc:
        raise HTTPException(status_code=503, detail="Database unavailable") from exc
    finally:
        db.close()


@app.get("/metrics", response_class=PlainTextResponse)
def metrics():
    total = _request_metrics["total"]
    errors = _request_metrics["errors"]
    avg = round(_request_metrics["latency_ms_sum"] / total, 2) if total else 0.0
    body = "\n".join(
        [
            "# HELP scholarconnect_http_requests_total Total HTTP requests handled",
            "# TYPE scholarconnect_http_requests_total counter",
            f"scholarconnect_http_requests_total {total}",
            "# HELP scholarconnect_http_errors_total Total 5xx HTTP responses",
            "# TYPE scholarconnect_http_errors_total counter",
            f"scholarconnect_http_errors_total {errors}",
            "# HELP scholarconnect_http_avg_latency_ms Average HTTP request latency in milliseconds",
            "# TYPE scholarconnect_http_avg_latency_ms gauge",
            f"scholarconnect_http_avg_latency_ms {avg}",
            "",
        ]
    )
    return PlainTextResponse(content=body, media_type="text/plain; version=0.0.4")


app.include_router(router)
