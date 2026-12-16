"""The leaderboard: each player's best finished quiz, highest score first."""

from typing import Annotated

from fastapi import APIRouter, Query
from sqlalchemy import Select, Subquery, func, select

from app.deps import CurrentUser, DbSession
from app.models import League, QuizSession, Team, User
from app.schemas import LeaderboardEntry

router = APIRouter(prefix="/leaderboard", tags=["leaderboard"])

# How quizzes are ranked: higher score first; on a tie, whoever got it first.
# (The id is a final tie-breaker so the order is always the same.)
RANKING = (QuizSession.score.desc(), QuizSession.finished_at.asc(), QuizSession.id.asc())


def best_quizzes(league_id: int | None, team_id: int | None) -> Subquery:
    """Each player's best finished quiz in a category, numbered by rank.

    Filters (optional):
    - team_id:   only quizzes about that team
    - league_id: only whole-league quizzes in that league
    - neither:   every finished quiz

    Only timed quizzes count: old 10-question scores can't be compared with them.

    Two window functions do the work:
      1. row_number() per player (PARTITION BY user_id) numbers each player's
         quizzes from best to worst; we keep only number 1, their best.
      2. row_number() over everyone's bests gives each player their rank.
    """
    conditions = [QuizSession.status == "finished", QuizSession.mode == "timed"]
    if team_id is not None:
        conditions.append(QuizSession.team_id == team_id)
    elif league_id is not None:
        conditions += [QuizSession.league_id == league_id, QuizSession.team_id.is_(None)]

    # 1. Number each player's quizzes from best (1) to worst:
    #   user_id | score | best_for_player
    #   7       | 19    | 1   <- alex's best
    #   7       | 12    | 2
    #   9       | 15    | 1   <- sam's best
    numbered = (
        select(
            QuizSession.user_id,
            QuizSession.score,
            QuizSession.highest_level,
            QuizSession.finished_at,
            QuizSession.id,
            QuizSession.league_id,
            QuizSession.team_id,
            func.row_number().over(partition_by=QuizSession.user_id, order_by=RANKING).label("best_for_player"),
        )
        .where(*conditions)
        .subquery()
    )

    # 2. Keep each player's best quiz, and rank those against each other.
    rank_order = (numbered.c.score.desc(), numbered.c.finished_at.asc(), numbered.c.id.asc())
    return (
        select(
            numbered.c.user_id,
            numbered.c.score,
            numbered.c.highest_level,
            numbered.c.finished_at,
            numbered.c.league_id,
            numbered.c.team_id,
            func.row_number().over(order_by=rank_order).label("rank"),
        )
        .where(numbered.c.best_for_player == 1)
        .subquery()
    )


def ranked_rows(ranked: Subquery) -> Select:
    """Adds usernames and each score's category to ranked rows.

    Used by both endpoints so they match exactly. The category is the club for a
    team quiz (an outer join, since league quizzes have no team), else the league.
    """
    return (
        select(
            ranked.c.rank,
            User.username,
            ranked.c.score,
            ranked.c.highest_level,
            ranked.c.finished_at,
            func.coalesce(Team.short_name, League.short_name).label("code"),
            func.coalesce(Team.name, League.name).label("category"),
            func.coalesce(Team.colour, League.colour).label("colour"),
            func.coalesce(Team.secondary_colour, League.secondary_colour).label("secondary_colour"),
        )
        .join(User, User.id == ranked.c.user_id)
        .join(League, League.id == ranked.c.league_id)
        .outerjoin(Team, Team.id == ranked.c.team_id)
    )


def entry(row) -> LeaderboardEntry:
    return LeaderboardEntry(
        rank=row.rank,
        username=row.username,
        score=row.score,
        highest_level=row.highest_level,
        finished_at=row.finished_at,
        code=row.code,
        category=row.category,
        colour=row.colour,
        secondary_colour=row.secondary_colour,
    )


@router.get("", response_model=list[LeaderboardEntry])
def leaderboard(
    db: DbSession,
    limit: Annotated[int, Query(ge=1, le=100)] = 10,
    league_id: int | None = None,
    team_id: int | None = None,
) -> list[LeaderboardEntry]:
    """Top players by their best finished quiz. No login needed."""
    ranked = best_quizzes(league_id, team_id)
    rows = db.execute(ranked_rows(ranked).order_by(ranked.c.rank).limit(limit)).all()
    return [entry(row) for row in rows]


@router.get("/me", response_model=LeaderboardEntry | None)
def my_position(
    db: DbSession,
    user: CurrentUser,
    league_id: int | None = None,
    team_id: int | None = None,
) -> LeaderboardEntry | None:
    """The logged-in player's own rank and best score, wherever they are.

    The page pins this at the bottom, so you can see your position even
    when you're not in the top 10. Uses the same ranking as the list, so
    the numbers always agree. Returns null if you haven't finished a quiz
    in this category yet.
    """
    ranked = best_quizzes(league_id, team_id)
    row = db.execute(ranked_rows(ranked).where(ranked.c.user_id == user.id)).one_or_none()
    return entry(row) if row else None
