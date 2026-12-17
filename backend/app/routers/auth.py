"""Sign-up, login, and "who am I?" endpoints."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.deps import CurrentUser, DbSession
from app.models import User
from app.schemas import Token, UserCreate, UserOut
from app.security import DUMMY_HASH, create_access_token, hash_password, verify_password

# All routes in this file start with /auth and are grouped under "auth" in /docs.
router = APIRouter(prefix="/auth", tags=["auth"])

USERNAME_TAKEN = HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Username already taken")


@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def register(data: UserCreate, db: DbSession) -> User:
    """Creates an account. The password is hashed before it's stored."""
    if db.scalar(select(User).where(User.username == data.username)):
        raise USERNAME_TAKEN

    user = User(username=data.username, password_hash=hash_password(data.password))
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        # Two people registered the same name at the same moment: the
        # database's unique constraint caught what the check above missed.
        db.rollback()
        raise USERNAME_TAKEN
    db.refresh(user)  # load created_at, which the database filled in
    return user


@router.post("/login", response_model=Token)
def login(form: Annotated[OAuth2PasswordRequestForm, Depends()], db: DbSession) -> Token:
    """Checks a username and password, and returns a token if they're right.

    Uses the standard OAuth2 form fields (username, password) so the
    "Authorize" button on the /docs page works.
    """
    user = db.scalar(select(User).where(User.username == form.username))

    if user is None:
        verify_password(form.password, DUMMY_HASH)  # same timing as a real check
        password_ok = False
    else:
        password_ok = verify_password(form.password, user.password_hash)

    if not password_ok:
        # The same message for both cases, so attackers can't discover
        # which usernames exist.
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return Token(access_token=create_access_token(user.id))


@router.post("/refresh", response_model=Token)
def refresh(user: CurrentUser) -> Token:
    """Swaps a still-valid token for a fresh one with a new 30-day expiry.

    The app calls this when it opens, so the login keeps renewing while the
    player keeps coming back. An expired or forged token is rejected (401) by
    CurrentUser, so this can't bring a dead login back to life.
    """
    return Token(access_token=create_access_token(user.id))


@router.get("/me", response_model=UserOut)
def read_me(user: CurrentUser) -> User:
    """Returns the logged-in user. Requires a valid token."""
    return user
