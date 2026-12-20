from urllib.parse import urlsplit

from pydantic_settings import BaseSettings, SettingsConfigDict


def normalize_origin(url: str) -> str:
    """Return scheme://host[:port] with no trailing path or slash."""
    raw = url.strip()
    if not raw:
        return ""
    if raw == "*":
        return "*"
    parsed = urlsplit(raw)
    if parsed.scheme and parsed.netloc:
        return f"{parsed.scheme}://{parsed.netloc}"
    return raw.rstrip("/")


def normalize_database_url(url: str) -> str:
    """Ensure PostgreSQL URLs from Render/Heroku work with SQLAlchemy + psycopg3."""
    if url.startswith("postgres://"):
        return "postgresql+psycopg://" + url[len("postgres://") :]
    if url.startswith("postgresql://"):
        return "postgresql+psycopg://" + url[len("postgresql://") :]
    return url


class Settings(BaseSettings):
    database_url: str = "sqlite:///./scholarconnect.db"
    secret_key: str = "change-this-local-development-key"
    environment: str = "development"
    frontend_url: str = "http://localhost:5173"
    cors_origins: str = ""
    access_token_expire_minutes: int = 60 * 24
    admin_email: str | None = None
    admin_password: str | None = None

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    @property
    def normalized_database_url(self) -> str:
        return normalize_database_url(self.database_url)

    @property
    def allowed_origins(self) -> list[str]:
        candidates = [
            self.frontend_url,
            "https://tharun-rk.github.io",
        ]
        if self.environment.lower() != "production":
            candidates.extend(
                [
                    "http://localhost:5173",
                    "http://127.0.0.1:5173",
                    "http://localhost:4173",
                    "http://127.0.0.1:4173",
                    "http://localhost:3000",
                    "http://localhost",
                ]
            )
        if self.cors_origins:
            candidates.extend(self.cors_origins.split(","))
        seen: list[str] = []
        for item in candidates:
            origin = normalize_origin(item)
            if origin and origin != "*" and origin not in seen:
                seen.append(origin)
        return seen


settings = Settings()
