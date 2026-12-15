"""The leaderboard: each player's best finished quiz, highest score first."""

from typing import Annotated

from fastapi import APIRouter, Query
from sqlalchemy import func, select

from app.deps import DbSession
from app.models import QuizSession, User
from app.schemas import LeaderboardEntry

router = APIRouter(prefix="/leaderboard", tags=["leaderboard"])

# How quizzes are ranked: higher score first; on a tie, whoever got it first.
# (The id is a final tie-breaker so the order is always the same.)
RANKING = (QuizSession.score.desc(), QuizSession.finished_at.asc(), QuizSession.id.asc())


@router.get("", response_model=list[LeaderboardEntry])
def leaderboard(
    db: DbSession,
    limit: Annotated[int, Query(ge=1, le=100)] = 10,
    league_id: int | None = None,
    team_id: int | None = None,
) -> list[LeaderboardEntry]:
    """Top players by their best finished quiz. No login needed.

    Filters (optional):
    - team_id:   only quizzes about that team
    - league_id: only whole-league quizzes in that league
    - neither:   every finished quiz

    Only timed quizzes count: old 10-question scores can't be compared with them.
    """
    conditions = [QuizSession.status == "finished", QuizSession.mode == "timed"]
    if team_id is not None:
        conditions.append(QuizSession.team_id == team_id)
    elif league_id is not None:
        conditions += [QuizSession.league_id == league_id, QuizSession.team_id.is_(None)]

    # Step 1: number each player's quizzes from best (1) to worst, using a
    # window function: row_number() restarts at 1 for every user_id.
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
            func.row_number()
            .over(partition_by=QuizSession.user_id, order_by=RANKING)
            .label("best_for_player"),
        )
        .where(*conditions)
        .subquery()
    )

    # Step 2: keep only each player's best quiz, rank those, add usernames.
    rows = db.execute(
        select(User.username, numbered.c.score, numbered.c.highest_level, numbered.c.finished_at)
        .join(User, User.id == numbered.c.user_id)
        .where(numbered.c.best_for_player == 1)
        .order_by(numbered.c.score.desc(), numbered.c.finished_at.asc(), numbered.c.id.asc())
        .limit(limit)
    ).all()

    return [
        LeaderboardEntry(
            rank=position,
            username=row.username,
            score=row.score,
            highest_level=row.highest_level,
            finished_at=row.finished_at,
        )
        for position, row in enumerate(rows, start=1)
    ]
