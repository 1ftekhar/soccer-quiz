"""Reusable FastAPI dependencies.

An endpoint asks for one by naming it as a parameter type, for example:
    def my_endpoint(db: DbSession, user: CurrentUser): ...
FastAPI runs the dependency first and passes in the result.
"""

from datetime import UTC, datetime
from typing import Annotated

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User
from app.security import decode_access_token

# "Give me a database session."
DbSession = Annotated[Session, Depends(get_db)]

# Reads the token from the "Authorization: Bearer <token>" header.
# tokenUrl tells the /docs page where to log in (its "Authorize" button).
# It's relative (no leading "/"), so it also works when the API is served
# under /api in production: the docs page then logs in at /api/auth/login.
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="auth/login")


def get_current_user(db: DbSession, token: Annotated[str, Depends(oauth2_scheme)]) -> User:
    """Returns the logged-in user, or responds 401 if the token isn't valid."""
    not_authenticated = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},  # the standard reply for a bad token
    )
    try:
        user_id = decode_access_token(token)
    except jwt.InvalidTokenError:
        raise not_authenticated

    # The token could belong to a user that has since been deleted.
    user = db.get(User, user_id)
    if user is None:
        raise not_authenticated
    return user


# "Give me the logged-in user." Any endpoint using this requires a valid token.
CurrentUser = Annotated[User, Depends(get_current_user)]


def get_now() -> datetime:
    """The current time, in UTC.

    Endpoints ask for the time through this dependency instead of calling
    datetime.now() themselves, so a test can swap in a fake clock and jump
    90 seconds ahead instantly (see the `clock` fixture in conftest.py).
    """
    return datetime.now(UTC)


# "Give me the current time."
Now = Annotated[datetime, Depends(get_now)]
