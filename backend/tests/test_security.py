"""Unit tests for password hashing and tokens (no database or HTTP needed)."""

import jwt
import pytest

from app.security import create_access_token, decode_access_token, hash_password, verify_password


# --- Passwords ----------------------------------------------------------------
def test_hash_is_not_the_password():
    hashed = hash_password("correct-horse")

    assert hashed != "correct-horse"
    assert hashed.startswith("$argon2")  # the hash records which algorithm made it


def test_verify_accepts_right_password_and_rejects_wrong_one():
    hashed = hash_password("correct-horse")

    assert verify_password("correct-horse", hashed) is True
    assert verify_password("wrong-horse", hashed) is False


def test_same_password_gives_different_hashes():
    # A random salt is mixed in, so identical passwords don't look identical.
    assert hash_password("correct-horse") != hash_password("correct-horse")


# --- Tokens -------------------------------------------------------------------
def test_token_round_trip_returns_the_user_id():
    token = create_access_token(user_id=42)

    assert decode_access_token(token) == 42


def test_expired_token_is_rejected():
    token = create_access_token(user_id=42, expires_minutes=-1)  # expired a minute ago

    with pytest.raises(jwt.ExpiredSignatureError):
        decode_access_token(token)


def test_token_signed_with_another_key_is_rejected():
    forged = jwt.encode({"sub": "42", "exp": 9_999_999_999}, "not-our-secret-key-" * 3, algorithm="HS256")

    with pytest.raises(jwt.InvalidSignatureError):
        decode_access_token(forged)


def test_edited_token_is_rejected():
    # A JWT is header.payload.signature. Changing the payload (say, to claim
    # to be a different user) breaks the signature.
    header, payload, signature = create_access_token(user_id=42).split(".")
    other_payload = create_access_token(user_id=1).split(".")[1]
    tampered = f"{header}.{other_payload}x.{signature}"

    with pytest.raises(jwt.InvalidTokenError):
        decode_access_token(tampered)


def test_unsigned_token_is_rejected():
    # The classic "alg: none" attack: a token with no signature at all.
    unsigned = jwt.encode({"sub": "42", "exp": 9_999_999_999}, key=None, algorithm="none")

    with pytest.raises(jwt.InvalidTokenError):
        decode_access_token(unsigned)
