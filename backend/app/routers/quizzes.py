"""Quiz endpoints: start a quiz, see the current question, answer it, see the results.

The server keeps all quiz state in the quiz_sessions table and is the only
one who knows the answers, so the browser can't cheat. The rules themselves
(levels, streaks, points) live in app/quiz_engine.py; this file loads the
state, calls those rules, and saves the result.
"""

from datetime import UTC, datetime

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.sql.elements import ColumnElement

from app.deps import CurrentUser, DbSession
from app.models import Answer, League, Question, QuizSession, Team, User
from app.quiz_engine import QUESTIONS_PER_QUIZ, QuizState, apply_answer, level_search_order
from app.schemas import (
    AnswerIn,
    AnswerResult,
    QuestionOut,
    QuizOut,
    QuizStart,
    QuizSummary,
    QuizWithQuestion,
)

router = APIRouter(prefix="/quizzes", tags=["quizzes"])

QUIZ_NOT_FOUND = HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Quiz not found")
QUIZ_FINISHED = HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This quiz is already finished")


# =============================================================================
# Helpers
# =============================================================================
def category_filter(league_id: int, team_id: int | None) -> ColumnElement[bool]:
    """The WHERE condition for "active questions in this category"."""
    condition = (Question.league_id == league_id) & Question.is_active
    if team_id is not None:
        condition &= Question.team_id == team_id
    return condition


def pick_question(db: DbSession, quiz: QuizSession) -> Question | None:
    """Picks a random question in the quiz's category that hasn't been asked yet.

    Tries the player's level first, then the nearest levels (see
    quiz_engine.level_search_order). Returns None only if the category has
    no unasked questions left at all.
    """
    already_asked = select(Answer.question_id).where(Answer.quiz_session_id == quiz.id)

    for level in level_search_order(quiz.current_level):
        question = db.scalar(
            select(Question)
            .where(
                category_filter(quiz.league_id, quiz.team_id),
                Question.difficulty == level,
                Question.id.not_in(already_asked),
            )
            .order_by(func.random())  # a random one of the matching questions
            .limit(1)
        )
        if question is not None:
            return question
    return None


def serve(quiz: QuizSession, question: Question) -> None:
    """Makes `question` the one on screen and starts its timer."""
    quiz.current_question_id = question.id
    quiz.question_served_at = datetime.now(UTC)


def question_out(question: Question) -> QuestionOut:
    """Converts a Question to what the player may see (no correct answer)."""
    return QuestionOut(
        id=question.id,
        text=question.text,
        difficulty=question.difficulty,
        options={
            "A": question.option_a,
            "B": question.option_b,
            "C": question.option_c,
            "D": question.option_d,
        },
    )


def get_own_quiz(db: DbSession, quiz_id: int, user: User, lock: bool = False) -> QuizSession:
    """Loads a quiz that belongs to `user`, or responds 404.

    Someone else's quiz also gets a 404 (not 403), so nobody can even find
    out which quiz ids exist. `lock=True` locks the row until we commit, so
    two answers sent at the same moment can't both be counted.
    """
    quiz = db.get(QuizSession, quiz_id, with_for_update=lock)
    if quiz is None or quiz.user_id != user.id:
        raise QUIZ_NOT_FOUND
    return quiz


def state_of(quiz: QuizSession) -> QuizState:
    """Copies the database row into the engine's QuizState."""
    return QuizState(
        level=quiz.current_level,
        highest_level=quiz.highest_level,
        streak=quiz.streak,
        score=quiz.score,
        questions_answered=quiz.questions_answered,
    )


def save_state(quiz: QuizSession, state: QuizState) -> None:
    """Copies the engine's QuizState back onto the database row."""
    quiz.current_level = state.level
    quiz.highest_level = state.highest_level
    quiz.streak = state.streak
    quiz.score = state.score
    quiz.questions_answered = state.questions_answered


# =============================================================================
# Endpoints
# =============================================================================
@router.post("", response_model=QuizWithQuestion, status_code=status.HTTP_201_CREATED)
def start_quiz(data: QuizStart, db: DbSession, user: CurrentUser) -> QuizWithQuestion:
    """① Starts a new quiz in a category and returns its first question."""
    if db.get(League, data.league_id) is None:
        raise HTTPException(status_code=404, detail="League not found")
    if data.team_id is not None:
        team = db.get(Team, data.team_id)
        if team is None or team.league_id != data.league_id:
            raise HTTPException(status_code=404, detail="Team not found in this league")

    # Make sure a full quiz is possible before starting one.
    available = db.scalar(
        select(func.count()).select_from(Question).where(category_filter(data.league_id, data.team_id))
    )
    if available < QUESTIONS_PER_QUIZ:
        raise HTTPException(
            status_code=409,
            detail=f"This category has only {available} questions; a quiz needs {QUESTIONS_PER_QUIZ}",
        )

    quiz = QuizSession(user_id=user.id, league_id=data.league_id, team_id=data.team_id)
    db.add(quiz)
    db.flush()  # get the quiz's id and its database defaults (level "easy", etc.)
    db.refresh(quiz)

    question = pick_question(db, quiz)
    serve(quiz, question)
    db.commit()

    return QuizWithQuestion(quiz=QuizOut.model_validate(quiz), question=question_out(question))


@router.get("/{quiz_id}/question", response_model=QuestionOut)
def current_question(quiz_id: int, db: DbSession, user: CurrentUser) -> QuestionOut:
    """② Returns the question currently on screen (safe to call after a page refresh)."""
    quiz = get_own_quiz(db, quiz_id, user)
    if quiz.status == "finished":
        raise QUIZ_FINISHED
    return question_out(db.get(Question, quiz.current_question_id))


@router.post("/{quiz_id}/answer", response_model=AnswerResult)
def answer_question(quiz_id: int, data: AnswerIn, db: DbSession, user: CurrentUser) -> AnswerResult:
    """③ Answers the current question, applies the rules, and serves the next question."""
    quiz = get_own_quiz(db, quiz_id, user, lock=True)
    if quiz.status == "finished":
        raise QUIZ_FINISHED
    if data.question_id != quiz.current_question_id:
        raise HTTPException(status_code=409, detail="That is not the current question")

    question = db.get(Question, quiz.current_question_id)
    is_correct = data.chosen_option == question.correct_option
    elapsed = datetime.now(UTC) - quiz.question_served_at

    # Save the raw answer, with a snapshot of the situation right now.
    db.add(
        Answer(
            user_id=user.id,
            question_id=question.id,
            quiz_session_id=quiz.id,
            chosen_option=data.chosen_option,
            is_correct=is_correct,
            question_difficulty_at_time=question.difficulty,
            player_level_at_time=quiz.current_level,
            time_taken_ms=max(0, int(elapsed.total_seconds() * 1000)),
        )
    )
    db.flush()  # so pick_question below sees this question as "already asked"

    # Apply the quiz rules (all in quiz_engine.py) and store the new state.
    outcome = apply_answer(state_of(quiz), is_correct, question.difficulty)
    save_state(quiz, outcome.state)

    next_question = None
    if outcome.finished:
        quiz.status = "finished"
        quiz.finished_at = datetime.now(UTC)
        quiz.current_question_id = None
        quiz.question_served_at = None
    else:
        next_question = pick_question(db, quiz)
        serve(quiz, next_question)

    db.commit()  # everything above is saved together, or not at all

    return AnswerResult(
        is_correct=is_correct,
        correct_option=question.correct_option,
        points_earned=outcome.points_earned,
        level_change=outcome.level_change,
        quiz=QuizOut.model_validate(quiz),
        next_question=question_out(next_question) if next_question else None,
    )


@router.get("/{quiz_id}", response_model=QuizSummary)
def quiz_summary(quiz_id: int, db: DbSession, user: CurrentUser) -> QuizSummary:
    """⑤ The quiz's state and results: score, levels, and how many were correct."""
    quiz = get_own_quiz(db, quiz_id, user)
    correct_answers = db.scalar(
        select(func.count())
        .select_from(Answer)
        .where(Answer.quiz_session_id == quiz.id, Answer.is_correct)
    )
    return QuizSummary(**QuizOut.model_validate(quiz).model_dump(), correct_answers=correct_answers)
