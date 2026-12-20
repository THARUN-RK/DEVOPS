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

from app.core.config import Settings, normalize_database_url, normalize_origin, settings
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
    root_res = client.get("/")
    assert root_res.status_code == 200
    assert root_res.json()["status"] == "ok"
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


def test_profile_recommendations_and_dashboard(client: TestClient):
    headers = register_student(client)
    empty_dash = client.get("/api/student/dashboard", headers=headers).json()
    assert empty_dash["total_available"] == 24
    assert empty_dash["eligible_scholarships"] == 0  # income & % not yet provided
    assert empty_dash["recommendation_engine"] == "rule-based"
    assert len(empty_dash["recent"]) == 3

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
            "scholarship_category": "OBC",
            "gender": "Male",
        },
    )
    assert upd.status_code == 200
    assert upd.json()["gender"] == "Male"

    recs = client.get("/api/scholarships/recommended", headers=headers).json()
    assert recs["engine"] == "rule-based"
    assert len(recs["items"]) > 0
    assert len(recs["items"][0]["match_reasons"]) >= 1

    dash = client.get("/api/student/dashboard", headers=headers).json()
    assert dash["eligible_scholarships"] >= 1
    assert dash["profile_completion"] == 100
    assert [s["status"] for s in dash["status_breakdown"]] == [
        "Interested",
        "Planning to Apply",
        "Applied",
        "Under Review",
        "Approved",
        "Rejected",
    ]


def test_scholarship_stats_provider_type_category_and_deadlines(client: TestClient):
    stats = client.get("/api/scholarships/stats").json()
    assert stats["total"] == 24
    assert stats["government"] + stats["private"] + stats["corporate"] == stats["total"]
    assert stats["verified"] == 12
    assert stats["demo"] == 12
    assert "National Scholarship Portal" in stats["sources"]
    assert "Karnataka SSP" in stats["sources"]
    assert "AICTE" in stats["sources"]
    assert "Buddy4Study" in stats["sources"]
    assert "Vidyasaarathi" in stats["sources"]

    sources = client.get("/api/sources/status").json()
    assert len(sources["portals"]) == 5
    assert sources["total_published"] == 24

    gov = client.get("/api/scholarships", params={"provider_type": "Government", "page_size": 50}).json()
    assert gov["total"] == stats["government"]
    assert all(s["provider_type"] == "Government" for s in gov["items"])

    priv = client.get("/api/scholarships", params={"provider_type": "Private", "page_size": 50}).json()
    assert priv["total"] == stats["private"]
    assert all(s["provider_type"] == "Private" for s in priv["items"])

    corp = client.get("/api/scholarships", params={"provider_type": "Corporate", "page_size": 50}).json()
    assert corp["total"] == stats["corporate"]
    assert all(s["provider_type"] == "Corporate" for s in corp["items"])

    cat = client.get("/api/scholarships", params={"category": "SC", "page_size": 50}).json()
    assert cat["total"] >= 1

    sorted_amt = client.get("/api/scholarships", params={"sort": "amount", "page_size": 5}).json()
    amounts = [s["amount"] for s in sorted_amt["items"]]
    assert amounts == sorted(amounts, reverse=True)

    filters = client.get("/api/scholarships/filters").json()
    assert filters["provider_types"] == ["Government", "Private", "Corporate"]
    assert "Karnataka" in filters["states"]

    deadlines = client.get("/api/scholarships/deadlines", params={"days": 365}).json()
    assert len(deadlines) > 0
    assert "days_left" in deadlines[0]


def test_eligibility_checker_category_and_conditional_gender(client: TestClient):
    empty = client.post("/api/eligibility/check", json={}).json()
    assert empty["result"] == "Needs more information"
    assert empty["matches"] == []

    partial = client.post("/api/eligibility/check", json={"state": "Karnataka"}).json()
    assert partial["summary"]["needs_info"] > 0

    female_stem = client.post(
        "/api/eligibility/check",
        json={
            "education_level": "Undergraduate",
            "course": "B.Tech",
            "state": "Karnataka",
            "annual_income": 300000,
            "academic_percentage": 82,
            "category": "General",
            "gender": "Female",
        },
    ).json()
    women_match = next(
        m for m in female_stem["matches"] if "Women in STEM" in m["scholarship"]["title"]
    )
    assert women_match["result"] == "Eligible"

    male_stem = client.post(
        "/api/eligibility/check",
        json={
            "education_level": "Undergraduate",
            "course": "B.Tech",
            "state": "Karnataka",
            "annual_income": 300000,
            "academic_percentage": 82,
            "category": "General",
            "gender": "Male",
        },
    ).json()
    women_male = next(
        m for m in male_stem["matches"] if "Women in STEM" in m["scholarship"]["title"]
    )
    assert women_male["result"] == "Not eligible"


def test_saved_and_applications_crud_and_isolation(client: TestClient):
    h1 = register_student(client, "one@example.com")
    h2 = register_student(client, "two@example.com")
    sid = client.get("/api/scholarships").json()["items"][0]["id"]

    assert client.post(f"/api/saved/{sid}", headers=h1).status_code == 201
    assert client.post(f"/api/saved/{sid}", headers=h1).status_code == 201
    saved = client.get("/api/saved", headers=h1).json()
    assert len(saved) == 1 and saved[0]["id"] == sid
    assert client.delete(f"/api/saved/{sid}", headers=h1).status_code == 204
    assert client.get("/api/saved", headers=h1).json() == []

    # Legacy status rejected
    bad_status = client.post(
        "/api/applications",
        headers=h1,
        json={"scholarship_id": sid, "status": "Preparing"},
    )
    assert bad_status.status_code == 422

    created = client.post(
        "/api/applications",
        headers=h1,
        json={"scholarship_id": sid, "status": "Planning to Apply", "notes": "Gathering marksheets"},
    )
    assert created.status_code == 201
    app_id = created.json()["id"]

    dup = client.post(
        "/api/applications",
        headers=h1,
        json={"scholarship_id": sid, "status": "Applied"},
    )
    assert dup.status_code == 409

    assert (
        client.put(f"/api/applications/{app_id}", headers=h2, json={"status": "Approved"}).status_code
        == 404
    )
    assert client.delete(f"/api/applications/{app_id}", headers=h2).status_code == 404

    upd = client.put(
        f"/api/applications/{app_id}",
        headers=h1,
        json={"status": "Applied", "application_date": date.today().isoformat()},
    )
    assert upd.status_code == 200
    assert upd.json()["status"] == "Applied"

    assert client.delete(f"/api/applications/{app_id}", headers=h1).status_code == 204
    assert client.get("/api/applications", headers=h1).json() == []


def test_admin_auth_crud_and_unpublished_protection(client: TestClient):
    student_headers = register_student(client)
    assert client.get("/api/admin/dashboard", headers=student_headers).status_code == 403
    assert client.get("/api/admin/scholarships", headers=student_headers).status_code == 403

    admin_headers = login_admin(client)

    bad_url = client.post(
        "/api/admin/scholarships",
        headers=admin_headers,
        json={
            "title": "Bad URL Scholarship",
            "organization": "Org",
            "provider_type": "Private",
            "official_source": "Buddy4Study",
            "description": "A valid description string here.",
            "amount": 10000,
            "education_level": "Undergraduate",
            "eligibility_details": "Details",
            "required_documents": "Docs",
            "official_url": "javascript:alert(1)",
        },
    )
    assert bad_url.status_code == 422

    create_res = client.post(
        "/api/admin/scholarships",
        headers=admin_headers,
        json={
            "title": "Draft Cloud DevOps Fellowship",
            "organization": "DevOps Foundation",
            "provider_type": "Private",
            "official_source": "Vidyasaarathi",
            "description": "Special scholarship for cloud engineering and DevOps learners.",
            "amount": 85000,
            "education_level": "Engineering",
            "eligible_courses": "B.Tech, Computer Science",
            "eligible_states": "",
            "eligible_categories": "General, OBC",
            "eligible_gender": "All",
            "maximum_income": 600000,
            "minimum_percentage": 70,
            "eligibility_details": "Must have open-source DevOps contributions.",
            "required_documents": "GitHub profile, marksheet",
            "application_deadline": (date.today() + timedelta(days=40)).isoformat(),
            "official_url": "https://www.vidyasaarathi.co.in/",
            "verification_status": "Verified",
            "is_published": False,
            "featured": False,
        },
    )
    assert create_res.status_code == 201
    new_id = create_res.json()["id"]

    assert client.get(f"/api/scholarships/{new_id}").status_code == 404
    assert client.get(f"/api/scholarships/{new_id}", headers=admin_headers).status_code == 200

    adm_dash = client.get("/api/admin/dashboard", headers=admin_headers).json()
    assert adm_dash["scholarships"] == 25
    assert adm_dash["government"] + adm_dash["private"] + adm_dash["corporate"] == 25
    assert len(adm_dash["scholarships_by_provider"]) == 3

    # Verify action
    ver = client.post(f"/api/admin/scholarships/{new_id}/verify", headers=admin_headers)
    assert ver.status_code == 200
    assert ver.json()["verification_status"] == "Verified"

    # Bulk import & duplicate skip + expired cleanup
    imp_payload = {
        "records": [
            {
                "title": "Expired Imported Test Grant",
                "organization": "Test Org",
                "provider_type": "Private",
                "official_source": "Buddy4Study",
                "description": "Test expired scholarship record for automated cleanup.",
                "amount": 10000,
                "education_level": "Undergraduate",
                "eligibility_details": "Test criteria.",
                "required_documents": "Test docs.",
                "application_deadline": (date.today() - timedelta(days=5)).isoformat(),
                "official_url": "https://www.buddy4study.com/scholarships",
                "verification_status": "Official Reference",
            }
        ]
    }
    imp1 = client.post("/api/admin/scholarships/import", headers=admin_headers, json=imp_payload)
    assert imp1.status_code == 200
    assert imp1.json() == {"imported": 1, "updated": 0, "skipped": 0}
    imp2 = client.post("/api/admin/scholarships/import", headers=admin_headers, json=imp_payload)
    assert imp2.json() == {"imported": 0, "updated": 0, "skipped": 1}
    cleaned = client.delete("/api/admin/scholarships/expired", headers=admin_headers)
    assert cleaned.status_code == 200
    assert cleaned.json()["deleted"] == 1

    assert client.delete(f"/api/admin/scholarships/{new_id}", headers=admin_headers).status_code == 204
    assert client.get(f"/api/scholarships/{new_id}", headers=admin_headers).status_code == 404
