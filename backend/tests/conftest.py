"""Shared test setup. pytest loads this file automatically.

Fixtures defined here can be used by any test just by naming them as a
parameter, e.g. `def test_something(client): ...`.
"""

from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.config import settings
from app.database import get_db
from app.main import app

# Tests use their own database, so they can never damage development data.
test_engine = create_engine(settings.test_database_url)
TestSessionLocal = sessionmaker(bind=test_engine, autoflush=False)


def override_get_db() -> Iterator[Session]:
    db = TestSessionLocal()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture
def client() -> Iterator[TestClient]:
    """A fake browser that sends requests to the app without starting a server.

    dependency_overrides swaps the real get_db for the test one, so every
    endpoint talks to the test database during tests.
    """
    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()  # undo the swap after each test
