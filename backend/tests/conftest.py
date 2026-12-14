"""Shared test setup. pytest loads this file automatically.

Fixtures defined here can be used by any test just by naming them as a
parameter, e.g. `def test_something(client): ...`.
"""

from collections.abc import Iterator
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.main import app

BACKEND_DIR = Path(__file__).resolve().parents[1]

# Tests use their own database, so they can never damage development data.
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
