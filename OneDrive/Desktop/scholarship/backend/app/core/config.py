from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    database_url: str = "sqlite:///./scholarconnect.db"
    secret_key: str = "change-this-local-development-key"
    environment: str = "development"
    frontend_url: str = "http://localhost:5173"
    access_token_expire_minutes: int = 60 * 24
    admin_email: str | None = None
    admin_password: str | None = None

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()
