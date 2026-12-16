"""The categories a player can pick a quiz from: a whole league, or one team."""

from fastapi import APIRouter
from sqlalchemy import func, select
from sqlalchemy.orm import selectinload

from app.deps import DbSession
from app.models import League, Question
from app.quiz_engine import MIN_QUESTIONS_TO_PLAY
from app.schemas import LeagueOut, TeamOut

router = APIRouter(prefix="/categories", tags=["categories"])


def count_questions_by(db: DbSession, column, *extra) -> dict[int, int]:
    """Active questions per league (or per team), in ONE grouped query: {id: count}."""
    rows = db.execute(
        select(column, func.count()).where(Question.is_active, column.is_not(None), *extra).group_by(column)
    )
    return dict(rows.all())


@router.get("", response_model=list[LeagueOut])
def list_categories(db: DbSession) -> list[LeagueOut]:
    """Lists every league with its teams, and whether each can be played. No login needed.

    Leagues come in their chosen order (position); teams by name. Categories
    without enough questions yet are still listed, marked playable: false,
    so the page can show them as "coming soon".
    """
    leagues = db.scalars(
        select(League)
        # Load all the teams in ONE extra query. Without this, reading
        # league.teams would run a separate query per league (the "N+1
        # queries" problem), which gets slow as the number of leagues grows.
        .options(selectinload(League.teams))
        .order_by(League.position, League.name)
    ).all()
    # A league quiz uses only league-wide questions (see quizzes.category_filter).
    per_league = count_questions_by(db, Question.league_id, Question.team_id.is_(None))
    per_team = count_questions_by(db, Question.team_id)

    return [
        LeagueOut(
            id=league.id,
            name=league.name,
            country=league.country,
            short_name=league.short_name,
            colour=league.colour,
            secondary_colour=league.secondary_colour,
            question_count=per_league.get(league.id, 0),
            playable=per_league.get(league.id, 0) >= MIN_QUESTIONS_TO_PLAY,
            teams=[
                TeamOut(
                    id=team.id,
                    name=team.name,
                    short_name=team.short_name,
                    colour=team.colour,
                    secondary_colour=team.secondary_colour,
                    question_count=per_team.get(team.id, 0),
                    playable=per_team.get(team.id, 0) >= MIN_QUESTIONS_TO_PLAY,
                )
                for team in league.teams
            ],
        )
        for league in leagues
    ]
