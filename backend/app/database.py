"""Database connection setup.

- engine:        manages the actual connections to PostgreSQL.
- SessionLocal:  a factory that creates a new Session (one "conversation"
                 with the database) whenever we call it.
- get_db:        a FastAPI dependency that gives each request its own
                 session and always closes it afterwards.
"""

from collections.abc import Iterator

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.config import settings

engine = create_engine(settings.database_url)

SessionLocal = sessionmaker(bind=engine, autoflush=False)


def get_db() -> Iterator[Session]:
    db = SessionLocal()
    try:
        yield db  # the endpoint runs while we're paused here
    finally:
        db.close()  # runs after the response, even if the endpoint crashed
