import logging
import time
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from .database import Base, engine, SessionLocal
from .models import *
from .routes import router
from .core.config import settings
from .core.security import hash_password

logging.basicConfig(level=logging.INFO, format='%(asctime)s %(levelname)s %(name)s %(message)s')
logger = logging.getLogger("scholarconnect")

app = FastAPI(title="ScholarConnect API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_url, "http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def timing_middleware(request: Request, call_next):
    start = time.perf_counter()
    response = await call_next(request)
    duration = round((time.perf_counter() - start) * 1000, 2)
    logger.info("http_request method=%s path=%s status=%s duration_ms=%s",
                request.method, request.url.path, response.status_code, duration)
    response.headers["X-Response-Time-Ms"] = str(duration)
    return response


@app.on_event("startup")
def startup():
    Base.metadata.create_all(bind=engine)
    seed_demo()
    seed_admin()


def seed_demo():
    db = SessionLocal()
    try:
        if db.query(Scholarship).count() == 0:
            demo = [
                Scholarship(title="National Merit Assistance Scholarship", organization="ScholarConnect DEMO", description="Demonstration need-based scholarship record. Verify with the official provider before applying.", amount=50000, education_level="Undergraduate", eligible_courses="Engineering, Science, Commerce", eligible_states="", maximum_income=500000, minimum_percentage=60, eligibility_details="DEMO DATA: applicants should confirm income and academic criteria with the official provider.", required_documents="Income certificate, academic records, identity proof", application_deadline=date(2027, 3, 31), official_url="https://scholarships.gov.in/", verification_status="DEMO DATA", last_verified_at=date(2026, 12, 1), featured=True),
                Scholarship(title="Engineering Student Support Award", organization="Private Foundation DEMO", description="Demonstration merit award for engineering students.", amount=75000, education_level="Engineering", eligible_courses="B.E, B.Tech", eligible_states="Karnataka, Tamil Nadu", maximum_income=800000, minimum_percentage=75, eligibility_details="DEMO DATA: confirm eligibility and availability directly with the provider.", required_documents="Marksheets, college ID, income proof", application_deadline=date(2027, 4, 15), official_url="https://www.aicte-india.org/", verification_status="DEMO DATA", last_verified_at=date(2026, 12, 1), featured=True),
                Scholarship(title="Karnataka Student Development Grant", organization="State Portal DEMO", description="Demonstration state scholarship record for Karnataka students.", amount=40000, education_level="Diploma", eligible_courses="Engineering, Polytechnic", eligible_states="Karnataka", maximum_income=600000, minimum_percentage=55, eligibility_details="DEMO DATA: use the official SSP portal for current eligibility.", required_documents="Domicile proof, marksheets, bank details", application_deadline=date(2027, 5, 30), official_url="https://ssp.postmatric.karnataka.gov.in/", verification_status="DEMO DATA", featured=True),
                Scholarship(title="Postgraduate Academic Excellence Grant", organization="Academic Foundation DEMO", description="Demonstration merit grant for postgraduate students.", amount=90000, education_level="Postgraduate", eligible_courses="M.E, M.Tech, M.Sc", eligible_states="", maximum_income=None, minimum_percentage=80, eligibility_details="DEMO DATA: verify merit criteria and application process with the provider.", required_documents="Degree certificates, research proposal, references", application_deadline=date(2027, 6, 15), official_url="https://scholarships.gov.in/", verification_status="DEMO DATA"),
            ]
            db.add_all(demo)
            db.commit()
    finally:
        db.close()


def seed_admin():
    if not settings.admin_email or not settings.admin_password:
        return
    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == settings.admin_email.lower()).first()
        if user:
            if user.role != "admin":
                user.role = "admin"
                db.commit()
            return
        db.add(User(full_name="ScholarConnect Administrator",
                    email=settings.admin_email.lower(),
                    hashed_password=hash_password(settings.admin_password),
                    role="admin"))
        db.commit()
    finally:
        db.close()


@app.get("/health")
def health():
    return {"status": "ok", "service": "scholarconnect"}


@app.get("/api/health")
def api_health():
    return {"status": "ok", "database": "unknown"}


@app.get("/api/health/ready")
def readiness():
    db = SessionLocal()
    try:
        db.execute(text("SELECT 1"))
        return {"status": "ready", "database": "connected"}
    finally:
        db.close()


app.include_router(router)
