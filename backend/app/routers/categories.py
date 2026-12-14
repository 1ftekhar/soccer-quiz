"""The categories a player can pick a quiz from: a whole league, or one team."""

from collections.abc import Sequence

from fastapi import APIRouter
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.deps import DbSession
from app.models import League
from app.schemas import LeagueOut

router = APIRouter(prefix="/categories", tags=["categories"])


@router.get("", response_model=list[LeagueOut])
def list_categories(db: DbSession) -> Sequence[League]:
    """Lists every league with its teams, sorted by name. No login needed."""
    query = (
        select(League)
        # Load all the teams in ONE extra query. Without this, reading
        # league.teams would run a separate query per league (the "N+1
        # queries" problem), which gets slow as the number of leagues grows.
        .options(selectinload(League.teams))
        .order_by(League.name)
    )
    return db.scalars(query).all()
