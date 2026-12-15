"""Tests for the production server (app/server.py).

They use a tiny fake React build in a temporary folder, so they don't need
`npm run build` to have been run.
"""

from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.database import get_db
from app.main import app as api
from app.server import create_server

INDEX_HTML = "<!doctype html><div id='root'></div>"


@pytest.fixture
def frontend_dir(tmp_path: Path) -> Path:
    """A fake dist folder, plus a "secret" file just outside it."""
    dist = tmp_path / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / "index.html").write_text(INDEX_HTML)
    (dist / "assets" / "app.js").write_text("console.log('app')")
    (dist / "robots.txt").write_text("User-agent: *")
    (tmp_path / "secret.env").write_text("JWT_SECRET_KEY=do-not-leak")
    return dist


@pytest.fixture
def server(frontend_dir: Path, db: Session) -> Iterator[TestClient]:
    # The API inside the server is the same app object, so the usual
    # test-database override applies to it.
    api.dependency_overrides[get_db] = lambda: db
    with TestClient(create_server(frontend_dir)) as client:
        yield client
    api.dependency_overrides.clear()


def test_api_is_served_under_api(server):
    response = server.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "ok"}


def test_api_endpoints_work_under_api(server, seeded):
    response = server.get("/api/categories")
    assert response.status_code == 200
    assert response.json()[0]["name"] == "Premier League"


def test_unknown_api_path_is_a_json_404_not_the_react_page(server):
    response = server.get("/api/no-such-endpoint")
    assert response.status_code == 404
    assert response.json() == {"detail": "Not Found"}


def test_home_page_is_index_html(server):
    response = server.get("/")
    assert response.status_code == 200
    assert response.text == INDEX_HTML


@pytest.mark.parametrize("path", ["/play", "/leaderboard?team_id=1", "/quiz/5/results", "/no/such/page"])
def test_react_pages_get_index_html_so_reloads_work(server, path):
    response = server.get(path)
    assert response.status_code == 200
    assert response.text == INDEX_HTML


def test_built_assets_are_served(server):
    response = server.get("/assets/app.js")
    assert response.status_code == 200
    assert response.text == "console.log('app')"
    assert "javascript" in response.headers["content-type"]


def test_other_files_in_dist_are_served(server):
    assert server.get("/robots.txt").text == "User-agent: *"


@pytest.mark.parametrize("path", ["/favicon.ico", "/images/logo.png", "/assets/missing.js"])
def test_missing_files_are_a_404_not_the_react_page(server, path):
    response = server.get(path)
    assert response.status_code == 404
    assert INDEX_HTML not in response.text


@pytest.mark.parametrize("path", ["/../secret.env", "/%2e%2e/secret.env", "/assets/../../secret.env"])
def test_files_outside_dist_cannot_be_reached(server, path):
    response = server.get(path)
    assert "do-not-leak" not in response.text


def test_api_docs_are_under_api(server):
    assert server.get("/api/docs").status_code == 200
    openapi = server.get("/api/openapi.json").json()
    login = openapi["components"]["securitySchemes"]["OAuth2PasswordBearer"]
    assert login["flows"]["password"]["tokenUrl"] == "auth/login"  # relative, so it works under /api
