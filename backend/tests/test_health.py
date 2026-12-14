from collections.abc import Iterator

from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.database import get_db
from app.main import app


def test_health_returns_ok_when_database_is_up(client):
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "ok"}


def test_health_returns_503_when_database_is_down(client):
    # Point the app at a port where no database is listening.
    broken_engine = create_engine(
        "postgresql+psycopg://nobody:wrong@localhost:1/nothing",
        connect_args={"connect_timeout": 1},
    )

    def broken_get_db() -> Iterator[Session]:
        with Session(broken_engine) as db:
            yield db

    app.dependency_overrides[get_db] = broken_get_db

    response = client.get("/health")

    assert response.status_code == 503
    assert response.json() == {"detail": "Database unavailable"}
