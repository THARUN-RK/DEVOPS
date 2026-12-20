import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app


engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
TestingSession = sessionmaker(autocommit=False, autoflush=False, bind=engine)


@pytest.fixture()
def db():
    Base.metadata.create_all(bind=engine)
    session = TestingSession()
    yield session
    session.close()
    Base.metadata.drop_all(bind=engine)


@pytest.fixture()
def client(db):
    def override_db():
        yield db
    app.dependency_overrides[get_db] = override_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def auth(client, suffix="student"):
    payload = {"full_name": "Test Student", "email": f"{suffix}@example.com", "password": "StrongPass123", "college": "Test College", "course": "B.Tech", "study_year": 3}
    response = client.post("/api/auth/register", json=payload)
    assert response.status_code == 201
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def test_registration_and_login(client):
    headers = auth(client)
    assert headers["Authorization"].startswith("Bearer ")
    response = client.post("/api/auth/login", json={"email": "student@example.com", "password": "StrongPass123"})
    assert response.status_code == 200


def test_me_requires_authentication(client):
    assert client.get("/api/auth/me").status_code == 401
    headers = auth(client)
    assert client.get("/api/auth/me", headers=headers).status_code == 200


def test_scholarship_listing_and_health(client):
    assert client.get("/api/scholarships").status_code == 200
    assert client.get("/health").status_code == 200
    assert client.get("/api/health/ready").status_code == 200


def test_profile_update(client):
    headers = auth(client)
    response = client.put("/api/student/profile", headers=headers, json={"name": "Updated Name", "state": "Karnataka", "annual_income": 400000, "academic_percentage": 80})
    assert response.status_code == 200
    assert response.json()["state"] == "Karnataka"


def test_admin_requires_admin_role(client):
    headers = auth(client)
    assert client.get("/api/admin/dashboard", headers=headers).status_code == 403
