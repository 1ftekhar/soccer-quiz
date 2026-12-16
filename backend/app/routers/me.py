"""Your own numbers, for the Play home page: stats, rank and recent games."""

from collections import defaultdict

from fastapi import APIRouter
from sqlalchemy import select

from app.deps import CurrentUser, DbSession
from app.models import Answer, League, QuizSession, Team
from app.quiz_engine import longest_streak
from app.routers.leaderboard import best_quizzes
from app.schemas import MySummary, RecentGame

router = APIRouter(prefix="/me", tags=["me"])

RECENT_GAMES = 4  # how many score bugs the page shows


def result_of(correct: int, wrong: int) -> str:
    """W, D or L for one game: right answers against wrong ones."""
    if correct > wrong:
        return "W"
    if correct < wrong:
        return "L"
    return "D"


@router.get("/summary", response_model=MySummary)
def my_summary(db: DbSession, user: CurrentUser) -> MySummary:
    """Everything the Play home page shows about the logged-in player.

    Counts the same games as the leaderboard (finished, timed), so the
    best score and rank here always agree with the leaderboard page.
    """
    quizzes = list(
        db.scalars(
            select(QuizSession)
            .where(
                QuizSession.user_id == user.id,
                QuizSession.status == "finished",
                QuizSession.mode == "timed",
            )
            .order_by(QuizSession.finished_at.desc(), QuizSession.id.desc())
        )
    )

    # Every answer in those games, grouped by game and kept in the order
    # given. One query; a player has at most a few thousand answers.
    results: dict[int, list[bool]] = defaultdict(list)
    if quizzes:
        rows = db.execute(
            select(Answer.quiz_session_id, Answer.is_correct)
            .where(Answer.quiz_session_id.in_([quiz.id for quiz in quizzes]))
            .order_by(Answer.quiz_session_id, Answer.answered_at, Answer.id)
        )
        for quiz_id, is_correct in rows:
            results[quiz_id].append(is_correct)

    all_answers = [is_correct for game in results.values() for is_correct in game]

    # Your rank on the all-categories board: the same query the leaderboard uses.
    ranked = best_quizzes(league_id=None, team_id=None)
    rank = db.scalar(select(ranked.c.rank).where(ranked.c.user_id == user.id))

    return MySummary(
        games=len(quizzes),
        best_score=max((quiz.score for quiz in quizzes), default=None),
        accuracy=round(100 * sum(all_answers) / len(all_answers)) if all_answers else None,
        best_streak=max((longest_streak(game) for game in results.values()), default=0),
        overall_rank=rank,
        recent=[recent_game(db, quiz, results[quiz.id]) for quiz in quizzes[:RECENT_GAMES]],
    )


def recent_game(db: DbSession, quiz: QuizSession, answers: list[bool]) -> RecentGame:
    """One game as a score bug: the club's tag if it was a team quiz, else the league's."""
    category = db.get(Team, quiz.team_id) if quiz.team_id else db.get(League, quiz.league_id)
    correct = sum(answers)
    wrong = len(answers) - correct
    return RecentGame(
        quiz_id=quiz.id,
        code=category.short_name,
        name=category.name,
        colour=category.colour,
        secondary_colour=category.secondary_colour,
        score=quiz.score,
        correct=correct,
        wrong=wrong,
        result=result_of(correct, wrong),
        finished_at=quiz.finished_at,
    )
