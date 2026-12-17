"""Tests for the /auth endpoints: register, login and me."""

import time

import jwt
import pytest
from sqlalchemy import select

from app.models import User
from app.security import create_access_token


# --- Helpers ------------------------------------------------------------------
def register(client, username="alex", password="correct-horse"):
    return client.post("/auth/register", json={"username": username, "password": password})


def login(client, username="alex", password="correct-horse"):
    # The login endpoint takes a form (data=...), not JSON, as OAuth2 requires.
    return client.post("/auth/login", data={"username": username, "password": password})


def bearer(token):
    return {"Authorization": f"Bearer {token}"}


# --- Register -----------------------------------------------------------------
def test_register_creates_user(client):
    response = register(client)

    assert response.status_code == 201
    body = response.json()
    assert body["username"] == "alex"
    assert isinstance(body["id"], int)
    assert "created_at" in body


def test_register_never_returns_the_password_or_hash(client):
    body = register(client).json()

    assert "password" not in body
    assert "password_hash" not in body


def test_register_stores_a_hash_not_the_password(client, db):
    register(client, password="correct-horse")

    user = db.scalar(select(User).where(User.username == "alex"))
    assert user.password_hash != "correct-horse"
    assert user.password_hash.startswith("$argon2")


def test_register_rejects_duplicate_username(client):
    register(client)
    response = register(client, password="another-password")

    assert response.status_code == 409
    assert response.json() == {"detail": "Username already taken"}


@pytest.mark.parametrize(
    "username, password",
    [
        ("al", "correct-horse"),  # username too short
        ("a" * 31, "correct-horse"),  # username too long
        ("alex smith", "correct-horse"),  # space not allowed
        ("alex!", "correct-horse"),  # symbol not allowed
        ("alex", "short"),  # password too short
        ("alex", "x" * 129),  # password too long
    ],
)
def test_register_rejects_invalid_input(client, username, password):
    response = register(client, username=username, password=password)

    # 422 = "Unprocessable Content": FastAPI's automatic validation error.
    assert response.status_code == 422


# --- Login --------------------------------------------------------------------
def test_login_returns_a_bearer_token(client):
    register(client)
    response = login(client)

    assert response.status_code == 200
    body = response.json()
    assert body["token_type"] == "bearer"
    assert body["access_token"].count(".") == 2  # a JWT has 3 dot-separated parts


def test_login_rejects_wrong_password(client):
    register(client)
    response = login(client, password="wrong-password")

    assert response.status_code == 401
    assert response.json() == {"detail": "Incorrect username or password"}


def test_login_gives_same_error_for_unknown_user(client):
    # Identical to the wrong-password reply, so usernames can't be discovered.
    response = login(client, username="nobody")

    assert response.status_code == 401
    assert response.json() == {"detail": "Incorrect username or password"}


# --- Me (a protected endpoint) ------------------------------------------------
def test_me_returns_the_logged_in_user(client):
    register(client)
    token = login(client).json()["access_token"]

    response = client.get("/auth/me", headers=bearer(token))

    assert response.status_code == 200
    assert response.json()["username"] == "alex"


def test_me_without_token_is_rejected(client):
    response = client.get("/auth/me")

    assert response.status_code == 401


def test_me_with_garbage_token_is_rejected(client):
    response = client.get("/auth/me", headers=bearer("not-a-real-token"))

    assert response.status_code == 401
    assert response.json() == {"detail": "Could not validate credentials"}


def test_me_with_expired_token_is_rejected(client):
    user_id = register(client).json()["id"]
    expired = create_access_token(user_id, expires_minutes=-1)

    response = client.get("/auth/me", headers=bearer(expired))

    assert response.status_code == 401


def test_me_with_token_for_deleted_user_is_rejected(client):
    token = create_access_token(user_id=999_999)  # valid signature, but no such user

    response = client.get("/auth/me", headers=bearer(token))

    assert response.status_code == 401


# --- Staying logged in -------------------------------------------------------
def test_login_token_lasts_thirty_days(client):
    register(client)
    token = login(client).json()["access_token"]

    claims = jwt.decode(token, options={"verify_signature": False})

    assert claims["exp"] - claims["iat"] == 30 * 24 * 60 * 60


def test_refresh_gives_a_fresh_token_that_works(client):
    user_id = register(client).json()["id"]
    old = create_access_token(user_id, expires_minutes=5)  # about to run out

    response = client.post("/auth/refresh", headers=bearer(old))

    assert response.status_code == 200
    fresh = response.json()["access_token"]
    claims = jwt.decode(fresh, options={"verify_signature": False})
    assert claims["exp"] - time.time() > 29 * 24 * 60 * 60  # good for about 30 more days
    assert client.get("/auth/me", headers=bearer(fresh)).json()["username"] == "alex"


def test_refresh_cannot_revive_an_expired_token(client):
    user_id = register(client).json()["id"]
    expired = create_access_token(user_id, expires_minutes=-1)

    assert client.post("/auth/refresh", headers=bearer(expired)).status_code == 401


def test_refresh_without_a_token_is_rejected(client):
    assert client.post("/auth/refresh").status_code == 401
