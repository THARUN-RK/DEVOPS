from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from .core.config import settings

db_url = settings.normalized_database_url
is_sqlite = db_url.startswith("sqlite")
connect_args: dict[str, object] = {}
if is_sqlite:
    connect_args["check_same_thread"] = False
elif "-pooler" in db_url and db_url.startswith("postgresql+psycopg"):
    # Avoid DuplicatePreparedStatement errors behind Neon's PgBouncer pooler.
    connect_args["prepare_threshold"] = None
engine_kwargs = {"connect_args": connect_args}
if not is_sqlite:
    engine_kwargs["pool_pre_ping"] = True

engine = create_engine(db_url, **engine_kwargs)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
