"""Shapes of the JSON going in and out of the API (Pydantic models).

These are separate from the database models on purpose: the API decides
exactly what it accepts and what it reveals. For example, UserOut has no
password_hash field, so the hash can never leak into a response by accident.

FastAPI uses these to validate requests (bad input gets a 422 response
automatically) and to build the /docs page.
"""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


# --- Auth ---------------------------------------------------------------------
class UserCreate(BaseModel):
    username: str = Field(
        min_length=3,
        max_length=30,
        pattern=r"^[A-Za-z0-9_]+$",  # letters, numbers and underscores only
        examples=["alex_smith"],
    )
    # A maximum stops someone sending a huge "password" to make hashing slow.
    password: str = Field(min_length=8, max_length=128, examples=["correct-horse-battery"])


class UserOut(BaseModel):
    # Lets Pydantic read attributes from a SQLAlchemy User object.
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    created_at: datetime


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


# --- Categories ---------------------------------------------------------------
class TeamOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str


class LeagueOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    teams: list[TeamOut]  # Pydantic reads league.teams and converts each Team
