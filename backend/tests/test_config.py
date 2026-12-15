"""Tests for the settings in app/config.py."""

import pytest

from app.config import Settings, normalize_database_url

URL_REST = "user:pass@db.example.com:5432/soccer_quiz"


@pytest.mark.parametrize(
    "given",
    [
        f"postgresql://{URL_REST}",  # what Render gives
        f"postgres://{URL_REST}",  # the older short form some platforms use
        f"postgresql+psycopg://{URL_REST}",  # already right (our .env)
    ],
)
def test_postgres_urls_are_made_to_use_psycopg(given):
    assert normalize_database_url(given) == f"postgresql+psycopg://{URL_REST}"


def test_query_string_is_kept():
    given = f"postgresql://{URL_REST}?sslmode=require"
    assert normalize_database_url(given) == f"postgresql+psycopg://{URL_REST}?sslmode=require"


@pytest.mark.parametrize("given", ["sqlite:///test.db", "postgresql+asyncpg://x/y", "not a url"])
def test_other_urls_are_left_alone(given):
    assert normalize_database_url(given) == given


@pytest.fixture
def production_env(monkeypatch):
    """Environment variables like on Render: no .env file, no test database."""
    monkeypatch.setenv("DATABASE_URL", f"postgresql://{URL_REST}")
    monkeypatch.setenv("JWT_SECRET_KEY", "a-production-secret")
    monkeypatch.delenv("TEST_DATABASE_URL", raising=False)


def test_settings_work_without_a_test_database(production_env):
    settings = Settings(_env_file=None)  # ignore the .env file, like on Render
    assert settings.test_database_url is None


def test_settings_convert_the_database_url(production_env):
    settings = Settings(_env_file=None)
    assert settings.database_url == f"postgresql+psycopg://{URL_REST}"


def test_frontend_dist_dir_can_be_set_by_environment(production_env, monkeypatch, tmp_path):
    monkeypatch.setenv("FRONTEND_DIST_DIR", str(tmp_path))
    assert Settings(_env_file=None).frontend_dist_dir == tmp_path
