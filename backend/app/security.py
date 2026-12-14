"""Password hashing and login tokens (JWTs).

This file has no FastAPI or database code in it, just small functions that
are easy to understand and test on their own.
"""

from datetime import UTC, datetime, timedelta

import jwt
from pwdlib import PasswordHash

from app.config import settings

# --- Passwords ----------------------------------------------------------------
# Argon2 is a slow-on-purpose hashing algorithm, so guessing passwords from a
# stolen database is very expensive. Each hash also includes a random "salt",
# so two users with the same password get different hashes.
password_hasher = PasswordHash.recommended()


def hash_password(password: str) -> str:
    return password_hasher.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    return password_hasher.verify(password, password_hash)


# A real hash of a random password, used when a login names a user that
# doesn't exist. We still run one (slow) verify, so "unknown user" and
# "wrong password" take the same time and an attacker can't use the
# response time to find out which usernames exist.
DUMMY_HASH = hash_password("dummy-password-for-timing")


# --- Tokens -------------------------------------------------------------------
def create_access_token(user_id: int, expires_minutes: int | None = None) -> str:
    """Creates a signed token that says "this is user <user_id>" until it expires."""
    if expires_minutes is None:
        expires_minutes = settings.access_token_expire_minutes
    now = datetime.now(UTC)
    payload = {
        "sub": str(user_id),  # "subject": who the token is about (must be a string)
        "iat": now,  # "issued at"
        "exp": now + timedelta(minutes=expires_minutes),  # "expires"
    }
    return jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)


def decode_access_token(token: str) -> int:
    """Returns the user id inside a token.

    Raises jwt.InvalidTokenError if the token is malformed, has been
    tampered with (signature doesn't match), or has expired.
    """
    payload = jwt.decode(
        token,
        settings.jwt_secret_key,
        # Only accept the algorithm we chose. Never let the token pick.
        algorithms=[settings.jwt_algorithm],
        options={"require": ["sub", "exp"]},
    )
    return int(payload["sub"])
