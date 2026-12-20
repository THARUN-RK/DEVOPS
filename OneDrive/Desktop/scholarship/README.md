# ScholarConnect

ScholarConnect is a full-stack scholarship discovery and application management platform for students. It provides scholarship search, rule-based eligibility checks, saved opportunities, application tracking, and a role-based administrator experience.

## Technology

- React 19, TypeScript, Vite, Tailwind CSS, React Router, Axios, Lucide, Recharts
- FastAPI, SQLAlchemy 2, Pydantic, JWT, PostgreSQL/SQLite
- Docker Compose, GitHub Actions, Render, Alembic, Pytest, Ruff

## Architecture

```text
Browser -> React Static Site -> FastAPI REST API -> SQLAlchemy -> PostgreSQL
                                        |
                                     Health checks
```

## Database models

`users`, `student_profiles`, `scholarships`, `saved_scholarships`, and `applications` are related with foreign keys and constraints. Alembic is configured in `backend/alembic`.

## API

Authentication: `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`

Student: `GET/PUT /api/student/profile`, `GET /api/student/dashboard`

Scholarships: `GET /api/scholarships`, `GET /api/scholarships/{id}`, `GET /api/scholarships/featured`, `GET /api/scholarships/recommended`

Eligibility: `POST /api/eligibility/check`

Saved: `POST/GET /api/saved`, `DELETE /api/saved/{scholarship_id}`

Applications: `POST/GET /api/applications`, `PUT/DELETE /api/applications/{id}`

Admin: dashboard, scholarship CRUD, and user listing endpoints under `/api/admin`

System: `GET /health`, `GET /api/health`, `GET /api/health/ready`

## Local development

```powershell
cd frontend
npm install
npm run dev

cd ..\backend
py -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Open `http://localhost:5173`. The backend is available at `http://localhost:8000/docs`.

## Docker

```powershell
docker compose up --build
```

Open `http://localhost`. PostgreSQL data is stored in the `postgres_data` volume.

## Environment variables

Copy `.env.example` to `.env`. Never commit real secrets.

- `DATABASE_URL`: SQLAlchemy database URL
- `SECRET_KEY`: JWT signing key
- `ENVIRONMENT`: development or production
- `FRONTEND_URL`: allowed frontend origin
- `ACCESS_TOKEN_EXPIRE_MINUTES`: token lifetime
- `ADMIN_EMAIL` and `ADMIN_PASSWORD`: optional first-admin bootstrap
- `VITE_API_URL`: frontend backend URL

## Admin bootstrap

Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` before starting the backend. On startup, the system creates or promotes that account. Use a protected environment and rotate the password after bootstrap.

## Testing

```powershell
cd backend
pytest -q
cd ..\frontend
npm run build
```

## Render deployment

1. Create a Render PostgreSQL database.
2. Add the Render Blueprint `render.yaml`, or create services manually.
3. Set `DATABASE_URL` to the Render internal database URL.
4. Set `SECRET_KEY`, `FRONTEND_URL`, and `VITE_API_URL`.
5. Migrations run through the backend startup command.
6. Configure a Render deploy hook secret for the GitHub deployment workflow.

GitHub secrets:

- `RENDER_DEPLOY_HOOK`: Render service deploy hook URL

Render free-tier services can sleep, databases may expire or have storage limits, and temporary local files are not persistent. Use managed PostgreSQL and retain backups.

## Monitoring

The API exposes liveness and readiness endpoints and structured request timing logs. Prometheus configuration is in `monitoring/prometheus.yml`; it requires a separately deployed Prometheus host. Render logs and service dashboards provide deployed log visibility, but an external uptime service is not automatically active.

## Demo data disclaimer

Seeded scholarship records are explicitly marked `DEMO DATA`. They are not confirmed provider records and do not guarantee eligibility or award approval. The official provider's criteria and application portal are authoritative.

## Limitations and future work

Limitations include demo scholarship content, rule-based eligibility rather than provider APIs, and no email notifications. Future work can add provider data synchronization, document uploads, notification delivery, richer analytics, and automated test coverage for application and admin workflows.
