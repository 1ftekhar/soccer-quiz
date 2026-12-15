"""Shared test setup. pytest loads this file automatically.

Fixtures defined here can be used by any test just by naming them as a
parameter, e.g. `def test_something(client): ...`.
"""

from collections.abc import Callable, Iterator
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.deps import get_now
from app.main import app
from scripts.seed import seed

BACKEND_DIR = Path(__file__).resolve().parents[1]

# Tests use their own database, so they can never damage development data.
if not settings.test_database_url:
    raise RuntimeError("Set TEST_DATABASE_URL (in .env, or as an environment variable) to run the tests.")
test_engine = create_engine(settings.test_database_url)


@pytest.fixture(scope="session", autouse=True)
def migrated_test_database() -> None:
    """Builds the test database's tables once, before any test runs.

    It runs the real Alembic migrations (not a shortcut), so every test run
    also proves the migrations work. Downgrading first wipes anything left
    over from the last run.
    """
    alembic_config = Config(BACKEND_DIR / "alembic.ini")
    alembic_config.set_main_option("sqlalchemy.url", settings.test_database_url)
    command.downgrade(alembic_config, "base")
    command.upgrade(alembic_config, "head")


@pytest.fixture
def db() -> Iterator[Session]:
    """A database session whose changes are thrown away after each test.

    Everything a test does happens inside one transaction, which is rolled
    back at the end, so every test starts with empty tables and tests can't
    affect each other.
    """
    connection = test_engine.connect()
    transaction = connection.begin()
    # "create_savepoint": if code under test calls commit() or rollback(),
    # it only affects a savepoint inside our outer transaction.
    session = Session(bind=connection, join_transaction_mode="create_savepoint")
    try:
        yield session
    finally:
        session.close()
        transaction.rollback()
        connection.close()


@pytest.fixture
def client(db: Session) -> Iterator[TestClient]:
    """A fake browser that sends requests to the app without starting a server.

    dependency_overrides swaps the real get_db for one that returns the test
    session above, so endpoints use the test database, and a test can check
    what an endpoint wrote using the same `db` fixture.
    """
    app.dependency_overrides[get_db] = lambda: db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()  # undo the swap after each test


class FakeClock:
    """A clock that only moves when a test says so."""

    def __init__(self) -> None:
        self.now = datetime(2026, 12, 14, 12, 0, 0, tzinfo=UTC)

    def advance(self, seconds: float) -> None:
        self.now += timedelta(seconds=seconds)


@pytest.fixture
def clock(client: TestClient) -> FakeClock:
    """Freezes the API's clock, the same way `client` swaps in the test database.

    Usage:  clock.advance(91)  # the quiz's 90 seconds are up, instantly.
    Tests that don't ask for `clock` use the real time.
    """
    fake = FakeClock()
    app.dependency_overrides[get_now] = lambda: fake.now
    return fake  # `client` clears every override after the test


@pytest.fixture
def seeded(db: Session) -> Session:
    """The test database with the 50 sample questions loaded."""
    seed(db)
    return db


@pytest.fixture
def login_as(client: TestClient) -> Callable[[str], dict[str, str]]:
    """Returns a function that registers + logs in a user and gives their auth header.

    Usage:  headers = login_as("alex");  client.get("/auth/me", headers=headers)
    """

    def _login_as(username: str) -> dict[str, str]:
        password = "test-password"
        client.post("/auth/register", json={"username": username, "password": password})
        token = client.post("/auth/login", data={"username": username, "password": password}).json()
        return {"Authorization": f"Bearer {token['access_token']}"}

    return _login_as


@pytest.fixture
def auth_headers(login_as: Callable[[str], dict[str, str]]) -> dict[str, str]:
    """Auth header for a ready-made player called "player"."""
    return login_as("player")
