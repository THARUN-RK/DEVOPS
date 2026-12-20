import os
import tempfile
from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient

_TMP_DB = os.path.join(tempfile.gettempdir(), "scholarconnect_test.db")
os.environ["DATABASE_URL"] = f"sqlite:///{_TMP_DB}"
os.environ["SECRET_KEY"] = "test-secret-key-for-pytest-only-do-not-use-in-prod"
os.environ["ENVIRONMENT"] = "test"
os.environ["ADMIN_EMAIL"] = "admin@example.com"
os.environ["ADMIN_PASSWORD"] = "AdminStrongPass123!"

from app.core.config import normalize_database_url, normalize_origin, settings
from app.database import Base, engine
from app.main import app, seed_admin, seed_demo


@pytest.fixture(autouse=True)
def reset_db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    seed_demo()
    seed_admin()
    yield


@pytest.fixture()
def client():
    with TestClient(app) as test_client:
        yield test_client


def register_student(client: TestClient, email: str = "student@example.com", **extra) -> dict:
    payload = {
        "full_name": "Test Student",
        "email": email,
        "password": "StrongPass123",
        "college": "Test Engineering College",
        "course": "B.Tech",
        "education_level": "Engineering",
        "study_year": 3,
        "state": "Karnataka",
        **extra,
    }
    res = client.post("/api/auth/register", json=payload)
    assert res.status_code == 201, res.text
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def login_admin(client: TestClient) -> dict:
    res = client.post(
        "/api/auth/login",
        json={"email": "admin@example.com", "password": "AdminStrongPass123!"},
    )
    assert res.status_code == 200, res.text
    assert res.json()["user"]["role"] == "admin"
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_config_normalizers():
    from app.core.config import Settings

    assert (
        normalize_database_url("postgres://user:pass@host:5432/db")
        == "postgresql+psycopg://user:pass@host:5432/db"
    )
    assert (
        normalize_database_url("postgresql://user:pass@host:5432/db")
        == "postgresql+psycopg://user:pass@host:5432/db"
    )
    assert normalize_database_url("sqlite:///./local.db") == "sqlite:///./local.db"
    assert normalize_origin("https://tharun-rk.github.io/DEVOPS/") == "https://tharun-rk.github.io"
    assert "https://tharun-rk.github.io" in settings.allowed_origins

    prod = Settings(
        environment="production",
        frontend_url="https://tharun-rk.github.io/DEVOPS/",
        cors_origins="",
    )
    assert "https://tharun-rk.github.io" in prod.allowed_origins
    assert all("localhost" not in o and "127.0.0.1" not in o for o in prod.allowed_origins)


def test_health_and_metrics_endpoints(client: TestClient):
    assert client.get("/health").status_code == 200
    api_health = client.get("/api/health")
    assert api_health.status_code == 200
    assert api_health.json()["database"] == "connected"
    ready = client.get("/api/health/ready")
    assert ready.status_code == 200
    assert ready.json()["status"] == "ready"
    metrics = client.get("/metrics")
    assert metrics.status_code == 200
    assert "scholarconnect_http_requests_total" in metrics.text
    assert metrics.headers["x-content-type-options"] == "nosniff"


def test_registration_login_and_me(client: TestClient):
    headers = register_student(client)
    dup = client.post(
        "/api/auth/register",
        json={"full_name": "Dup", "email": "student@example.com", "password": "StrongPass123"},
    )
    assert dup.status_code == 409

    bad = client.post(
        "/api/auth/login", json={"email": "student@example.com", "password": "wrong"}
    )
    assert bad.status_code == 401

    login_res = client.post(
        "/api/auth/login", json={"email": "student@example.com", "password": "StrongPass123"}
    )
    assert login_res.status_code == 200

    assert client.get("/api/auth/me").status_code == 401
    me = client.get("/api/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["email"] == "student@example.com"


def test_profile_and_real_dashboard_eligibility(client: TestClient):
    headers = register_student(client)
    empty_dash = client.get("/api/student/dashboard", headers=headers).json()
    assert empty_dash["total_available"] >= 10
    assert empty_dash["eligible_scholarships"] == 0  # income & % not yet provided

    upd = client.put(
        "/api/student/profile",
        headers=headers,
        json={
            "name": "Aarav Kumar",
            "education_level": "Engineering",
            "course": "B.Tech",
            "state": "Karnataka",
            "annual_income": 300000,
            "academic_percentage": 85,
            "scholarship_category": "Merit",
        },
    )
    assert upd.status_code == 200
    assert upd.json()["name"] == "Aarav Kumar"
    assert upd.json()["state"] == "Karnataka"

    dash = client.get("/api/student/dashboard", headers=headers).json()
    assert dash["eligible_scholarships"] >= 1
    assert dash["profile_completion"] == 100
    assert len(dash["upcoming_deadlines_list"]) > 0
    assert len(dash["status_breakdown"]) == 6


def test_scholarship_search_filters_and_deadlines(client: TestClient):
    all_res = client.get("/api/scholarships").json()
    assert all_res["total"] >= 10

    eng = client.get("/api/scholarships", params={"education_level": "Engineering"}).json()
    assert eng["total"] >= 1
    assert all("engineering" in s["education_level"].lower() for s in eng["items"])

    search = client.get("/api/scholarships", params={"q": "Karnataka"}).json()
    assert search["total"] >= 1

    sorted_amt = client.get("/api/scholarships", params={"sort": "amount", "page_size": 5}).json()
    amounts = [s["amount"] for s in sorted_amt["items"]]
    assert amounts == sorted(amounts, reverse=True)

    filters = client.get("/api/scholarships/filters").json()
    assert "Karnataka" in filters["states"]
    assert "Engineering" in filters["education_levels"]

    deadlines = client.get("/api/scholarships/deadlines", params={"days": 365}).json()
    assert len(deadlines) > 0
    assert "days_left" in deadlines[0]


def test_eligibility_checker_logic(client: TestClient):
    empty = client.post("/api/eligibility/check", json={}).json()
    assert empty["result"] == "Needs additional information"
    assert empty["matches"] == []

    partial = client.post("/api/eligibility/check", json={"state": "Karnataka"}).json()
    assert partial["summary"]["needs_info"] > 0

    full = client.post(
        "/api/eligibility/check",
        json={
            "education_level": "Engineering",
            "course": "B.Tech",
            "study_year": 3,
            "state": "Karnataka",
            "annual_income": 300000,
            "academic_percentage": 88,
        },
    ).json()
    assert full["result"] == "Eligible"
    assert full["summary"]["eligible"] >= 1

    strict = client.post(
        "/api/eligibility/check",
        json={
            "education_level": "Postgraduate",
            "course": "PhD History",
            "study_year": 1,
            "state": "Goa",
            "annual_income": 5000000,
            "academic_percentage": 40,
        },
    ).json()
    assert strict["result"] == "Not eligible"


def test_saved_and_applications_crud_and_isolation(client: TestClient):
    h1 = register_student(client, "one@example.com")
    h2 = register_student(client, "two@example.com")
    sid = client.get("/api/scholarships").json()["items"][0]["id"]

    # Saved
    assert client.post(f"/api/saved/{sid}", headers=h1).status_code == 201
    assert client.post(f"/api/saved/{sid}", headers=h1).status_code == 201  # idempotent
    saved = client.get("/api/saved", headers=h1).json()
    assert len(saved) == 1 and saved[0]["id"] == sid
    assert client.delete(f"/api/saved/{sid}", headers=h1).status_code == 204
    assert client.get("/api/saved", headers=h1).json() == []

    # Invalid status
    bad_status = client.post(
        "/api/applications",
        headers=h1,
        json={"scholarship_id": sid, "status": "NotAStatus"},
    )
    assert bad_status.status_code == 422

    # Create / duplicate / update / cross-user isolation / delete
    created = client.post(
        "/api/applications",
        headers=h1,
        json={"scholarship_id": sid, "status": "Preparing", "notes": "Gathering marksheets"},
    )
    assert created.status_code == 201
    app_id = created.json()["id"]

    dup = client.post(
        "/api/applications",
        headers=h1,
        json={"scholarship_id": sid, "status": "Submitted"},
    )
    assert dup.status_code == 409

    # Another student cannot modify or delete h1's application
    assert (
        client.put(f"/api/applications/{app_id}", headers=h2, json={"status": "Approved"}).status_code
        == 404
    )
    assert client.delete(f"/api/applications/{app_id}", headers=h2).status_code == 404

    upd = client.put(
        f"/api/applications/{app_id}",
        headers=h1,
        json={"status": "Submitted", "application_date": date.today().isoformat()},
    )
    assert upd.status_code == 200
    assert upd.json()["status"] == "Submitted"

    assert client.delete(f"/api/applications/{app_id}", headers=h1).status_code == 204
    assert client.get("/api/applications", headers=h1).json() == []


def test_admin_auth_crud_and_unpublished_protection(client: TestClient):
    student_headers = register_student(client)
    assert client.get("/api/admin/dashboard", headers=student_headers).status_code == 403
    assert client.get("/api/admin/scholarships", headers=student_headers).status_code == 403

    admin_headers = login_admin(client)

    # Bad URL rejected
    bad_url = client.post(
        "/api/admin/scholarships",
        headers=admin_headers,
        json={
            "title": "Bad URL Scholarship",
            "organization": "Org",
            "description": "A valid description string here.",
            "amount": 10000,
            "education_level": "Undergraduate",
            "eligibility_details": "Details",
            "required_documents": "Docs",
            "official_url": "javascript:alert(1)",
        },
    )
    assert bad_url.status_code == 422

    # Create draft (unpublished)
    create_res = client.post(
        "/api/admin/scholarships",
        headers=admin_headers,
        json={
            "title": "Draft Cloud DevOps Fellowship",
            "organization": "DevOps Foundation",
            "description": "Special scholarship for cloud engineering and DevOps learners.",
            "amount": 85000,
            "education_level": "Engineering",
            "eligible_courses": "B.Tech, Computer Science",
            "eligible_states": "",
            "maximum_income": 600000,
            "minimum_percentage": 70,
            "eligibility_details": "Must have open-source DevOps contributions.",
            "required_documents": "GitHub profile, marksheet",
            "application_deadline": (date.today() + timedelta(days=40)).isoformat(),
            "official_url": "https://scholarships.gov.in/",
            "verification_status": "Verified",
            "is_published": False,
            "featured": False,
        },
    )
    assert create_res.status_code == 201
    new_id = create_res.json()["id"]

    # Non-admin cannot view draft
    assert client.get(f"/api/scholarships/{new_id}").status_code == 404
    assert client.get(f"/api/scholarships/{new_id}", headers=admin_headers).status_code == 200

    # Admin publishes it
    upd_payload = create_res.json()
    upd_payload.pop("id")
    upd_payload.pop("created_at")
    upd_payload["is_published"] = True
    upd_payload["amount"] = 95000
    upd_res = client.put(f"/api/admin/scholarships/{new_id}", headers=admin_headers, json=upd_payload)
    assert upd_res.status_code == 200
    assert upd_res.json()["amount"] == 95000
    assert client.get(f"/api/scholarships/{new_id}").status_code == 200

    # Admin dashboard & users & role protection
    adm_dash = client.get("/api/admin/dashboard", headers=admin_headers).json()
    assert adm_dash["scholarships"] >= 11
    users = client.get("/api/admin/users", headers=admin_headers).json()
    assert len(users) >= 2
    admin_user = next(u for u in users if u["email"] == "admin@example.com")
    assert (
        client.put(
            f"/api/admin/users/{admin_user['id']}/role",
            headers=admin_headers,
            json={"role": "student"},
        ).status_code
        == 400
    )

    # Delete
    assert client.delete(f"/api/admin/scholarships/{new_id}", headers=admin_headers).status_code == 204
    assert client.get(f"/api/scholarships/{new_id}", headers=admin_headers).status_code == 404
