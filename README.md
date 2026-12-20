# ScholarConnect (`THARUN-RK/DEVOPS`)

ScholarConnect is a full-stack, DevOps-powered scholarship discovery and application tracking platform built to help students find matching scholarships, check eligibility rules, monitor upcoming deadlines, and manage applications end-to-end.

**Live Frontend (GitHub Pages):** https://tharun-rk.github.io/DEVOPS/

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router (HashRouter), Axios, Lucide Icons, Recharts
- **Backend:** Python 3.13, FastAPI, SQLAlchemy 2, Pydantic v2, Alembic, PyJWT, bcrypt
- **Database:** PostgreSQL 16 (production on Render & Docker Compose) / SQLite (unit tests & quick local dev)
- **DevOps:** Docker, Docker Compose, GitHub Actions CI/CD, GitHub Pages, Render Blueprint (`render.yaml`), Prometheus `/metrics`, Pytest, Ruff

## Architecture

```text
Browser (https://tharun-rk.github.io/DEVOPS/)
        │
        ▼  HTTPS / CORS + JWT Bearer
FastAPI REST API (Render Docker Web Service)
        │
        ▼  SQLAlchemy 2 + psycopg3 (Alembic migrations)
PostgreSQL (Render Managed Database)
```

## Database Tables

- `users` — accounts with bcrypt-hashed passwords and role (`student` / `admin`)
- `student_profiles` — college, course, education level, study year, state, annual income, percentage, category
- `scholarships` — title, organization, description, INR award, criteria, documents, deadline, official URL, published/featured flags
- `saved_scholarships` — unique `(user_id, scholarship_id)` bookmarks
- `applications` — unique `(user_id, scholarship_id)` status tracker (`Interested`, `Preparing`, `Submitted`, `Under Review`, `Approved`, `Rejected`), application date, and notes

## Key Features

1. **Landing Page** — interactive search bar, live backend stats strip, featured scholarships, closing-soon deadlines, 4-step workflow, FAQ accordion
2. **Authentication & Security** — student registration, login, bcrypt password hashing, signed JWT tokens, `/api/auth/me` startup validation, strict admin RBAC, security response headers
3. **Scholarship Discovery & Filtering** — keyword search, state/education/course/min-amount filters, upcoming-only toggle, sorting, pagination
4. **Rule-Based Eligibility Checker** — auto-fills from student profile, evaluates 5 criteria, shows matched / missing / unmet reasons per scholarship
5. **Upcoming Deadlines** — dedicated timeline with 30 / 60 / 90 / 365 day filters and urgency pills
6. **Saved Scholarships** — bookmark toggle everywhere, dedicated shortlist page, one-click “Start Tracking”
7. **Application Tracker** — add, filter by status, edit status/date/notes inline, delete with confirmation
8. **Student Dashboard** — profile completion bar, real computed eligible count, Recharts application pipeline chart, editable profile tab
9. **Admin Console** — KPI overview, Recharts bar & pie charts, full scholarship CRUD (draft/publish/featured), user listing & role promotion/demotion, application feed
10. **DevOps Observability** — `/health`, `/api/health`, `/api/health/ready`, and Prometheus `/metrics`

---

## Local Development

### 1. Backend (FastAPI)

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

API docs: `http://localhost:8000/docs`

### 2. Frontend (React + Vite)

```powershell
cd frontend
npm ci
$env:VITE_API_URL="http://localhost:8000"
$env:VITE_BASE_PATH="/"
npm run dev
```

App: `http://localhost:5173`

### 3. Full Stack with Docker Compose (PostgreSQL + FastAPI + Nginx)

```powershell
copy .env.example .env
docker compose up --build
```

- Frontend: `http://localhost`
- Backend API: `http://localhost:8000/docs`
- Health check: `http://localhost:8000/api/health/ready`

---

## Testing & Linting

```powershell
# Backend tests
cd backend
python -m pytest -v

# Backend lint
python -m ruff check app tests

# Alembic migration check
python -m alembic upgrade head

# Frontend lint & build
cd ../frontend
npm run lint
npm run build
```

---

## Deployment Guide

### Step 1: Push the Clean Repository Structure to GitHub

From inside this clean `DEVOPS` folder:

```powershell
git status
git push -u origin main
```

*(If your remote `THARUN-RK/DEVOPS` still has the old nested `OneDrive/Desktop/scholarship/` commits, push to a backup branch first or use `git push --force-with-lease origin main` once you confirm you want the clean root structure on `main`.)*

### Step 2: Deploy Backend + PostgreSQL on Render

1. Go to https://dashboard.render.com and click **New → Blueprint**.
2. Connect your `THARUN-RK/DEVOPS` repository — Render reads `render.yaml` automatically and creates:
   - `scholarconnect-db` (PostgreSQL, free plan)
   - `scholarconnect-api` (Docker web service built from `./backend/Dockerfile`)
3. Set the optional bootstrap admin env vars in Render (never commit them!):
   - `ADMIN_EMAIL`
   - `ADMIN_PASSWORD`
4. Verify `FRONTEND_URL` and `CORS_ORIGINS` are set to `https://tharun-rk.github.io` (no `/DEVOPS` path — browsers send only the origin in `Origin`).
5. Once deployed, copy your backend URL (e.g. `https://scholarconnect-api.onrender.com`) and verify:
   - `https://scholarconnect-api.onrender.com/health`
   - `https://scholarconnect-api.onrender.com/api/health/ready`
6. In Render service **Settings → Deploy Hook**, copy the deploy hook URL.

### Step 3: Configure GitHub Repository Variables & Secrets

In GitHub → **Settings → Secrets and variables → Actions**:

- **Variable** `VITE_API_URL` = `https://scholarconnect-api.onrender.com` *(no trailing slash)*
- **Secret** `RENDER_DEPLOY_HOOK` = your Render Deploy Hook URL

### Step 4: Enable GitHub Pages

1. In GitHub → **Settings → Pages**.
2. Under **Build and deployment → Source**, select **GitHub Actions**.
3. Run or push to `main` to trigger `.github/workflows/deploy-pages.yml`.
4. Open **https://tharun-rk.github.io/DEVOPS/** — your full ScholarConnect app is live!

---

## CI/CD Workflows

| Workflow | Trigger | Purpose |
| --- | --- | --- |
| `.github/workflows/ci.yml` | Push (all branches), PR to `main` | Ruff lint, Alembic roundtrip, Pytest, Frontend lint & build, Docker image builds |
| `.github/workflows/deploy-pages.yml` | Push to `main`, manual | Builds `frontend/dist` with `VITE_BASE_PATH=/DEVOPS/` and deploys to GitHub Pages |
| `.github/workflows/deploy.yml` | After `CI` succeeds on `main`, manual | Triggers Render backend deployment via `RENDER_DEPLOY_HOOK` |

---

## Security Checklist

- `.env` and `*.db` files are gitignored; secrets are never committed.
- `DATABASE_URL` accepts Render `postgres://` and `postgresql://` URLs and normalizes them to `postgresql+psycopg://`.
- Passwords hashed with `bcrypt`; JWT tokens signed with `HS256` and `SECRET_KEY`.
- Admin endpoints enforce `require_admin` (`403` for students).
- `official_url` validates `http://` or `https://` to prevent `javascript:` XSS.
- Student saved scholarships and applications are strictly scoped to `user.id`.

## Demo Data Disclaimer

Pre-seeded scholarship entries are clearly labeled `DEMO DATA`. Always confirm eligibility, award amounts, and deadlines on the official scholarship provider portal.
