"""Quiz endpoints: start a quiz, see the current question, answer it, see the results.

Every quiz is timed: 90 seconds, +1 second for a right answer, -1 for a
wrong one (the rules are in app/quiz_engine.py).

The server keeps all quiz state in the quiz_sessions table and is the only
one who knows the answers, so the browser can't cheat. It also owns the
clock: it stores the deadline and refuses answers that arrive too late, so
pausing JavaScript in the browser doesn't stop the time.
"""

from datetime import datetime

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.sql.elements import ColumnElement

from app.deps import CurrentUser, DbSession, Now
from app.models import Answer, League, Question, QuizSession, Team, User
from app.quiz_engine import (
    MIN_QUESTIONS_TO_PLAY,
    QuizState,
    accepts_answers,
    apply_timed_answer,
    first_deadline,
    is_time_up,
    level_search_order,
    longest_streak,
    time_left_ms,
    option_order,
    shown_letter,
    stored_letter,
)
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
TIME_UP = HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Time is up")


# =============================================================================
# Helpers
# =============================================================================
def category_filter(league_id: int, team_id: int | None) -> ColumnElement[bool]:
    """The WHERE condition for "active questions in this category".

    A team quiz uses that team's questions. A league quiz uses only the
    league-wide questions (team_id is NULL), so it covers the whole league,
    not just the handful of clubs that have their own category.
    """
    condition = (Question.league_id == league_id) & Question.is_active
    if team_id is not None:
        condition &= Question.team_id == team_id
    else:
        condition &= Question.team_id.is_(None)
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


def serve(quiz: QuizSession, question: Question, now: datetime) -> None:
    """Makes `question` the one on screen, noting when it was sent."""
    quiz.current_question_id = question.id
    quiz.question_served_at = now


def finish(quiz: QuizSession, at: datetime) -> None:
    """Ends the quiz: nothing is on screen any more."""
    quiz.status = "finished"
    quiz.finished_at = at
    quiz.current_question_id = None
    quiz.question_served_at = None


def finish_if_time_up(db: DbSession, quiz: QuizSession, now: datetime) -> None:
    """Closes a quiz whose clock has run out, if nobody has yet.

    If the player simply closes the tab, no answer ever arrives to end the
    quiz. So whenever a quiz is looked at, we check its clock and finish it
    then. It finishes at its deadline, not at the moment someone looked.
    """
    if quiz.mode == "timed" and quiz.status == "in_progress" and is_time_up(quiz.deadline_at, now):
        finish(quiz, at=quiz.deadline_at)
        db.commit()


def quiz_out(quiz: QuizSession, now: datetime) -> QuizOut:
    """The quiz as the API shows it, with the time left right now."""
    out = QuizOut.model_validate(quiz)
    if quiz.status == "in_progress" and quiz.deadline_at is not None:
        out.time_left_ms = time_left_ms(quiz.deadline_at, now)
    return out


def question_out(question: Question, quiz_id: int) -> QuestionOut:
    """Converts a Question to what the player may see: no correct answer, and
    the four answers in this quiz's own shuffled order (see option_order)."""
    stored = {"A": question.option_a, "B": question.option_b, "C": question.option_c, "D": question.option_d}
    order = option_order(quiz_id, question.id)
    return QuestionOut(
        id=question.id,
        text=question.text,
        difficulty=question.difficulty,
        options={shown: stored[letter] for shown, letter in zip("ABCD", order, strict=True)},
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
def start_quiz(data: QuizStart, db: DbSession, user: CurrentUser, now: Now) -> QuizWithQuestion:
    """① Starts a new timed quiz in a category and returns its first question."""
    if db.get(League, data.league_id) is None:
        raise HTTPException(status_code=404, detail="League not found")
    if data.team_id is not None:
        team = db.get(Team, data.team_id)
        if team is None or team.league_id != data.league_id:
            raise HTTPException(status_code=404, detail="Team not found in this league")

    # Make sure the category has enough questions to be worth playing.
    available = db.scalar(
        select(func.count()).select_from(Question).where(category_filter(data.league_id, data.team_id))
    )
    if available < MIN_QUESTIONS_TO_PLAY:
        raise HTTPException(
            status_code=409,
            detail=f"This category has only {available} questions; a quiz needs {MIN_QUESTIONS_TO_PLAY}",
        )

    quiz = QuizSession(
        user_id=user.id,
        league_id=data.league_id,
        team_id=data.team_id,
        mode="timed",
        started_at=now,
        deadline_at=first_deadline(now),  # the clock starts now
    )
    db.add(quiz)
    db.flush()  # get the quiz's id and its database defaults (level "easy", etc.)
    db.refresh(quiz)

    question = pick_question(db, quiz)
    serve(quiz, question, now)
    db.commit()

    return QuizWithQuestion(quiz=quiz_out(quiz, now), question=question_out(question, quiz.id))


@router.get("/{quiz_id}/question", response_model=QuestionOut)
def current_question(quiz_id: int, db: DbSession, user: CurrentUser, now: Now) -> QuestionOut:
    """② Returns the question currently on screen (safe to call after a page refresh)."""
    quiz = get_own_quiz(db, quiz_id, user)
    finish_if_time_up(db, quiz, now)
    if quiz.status == "finished":
        raise QUIZ_FINISHED
    return question_out(db.get(Question, quiz.current_question_id), quiz.id)


@router.post("/{quiz_id}/answer", response_model=AnswerResult)
def answer_question(quiz_id: int, data: AnswerIn, db: DbSession, user: CurrentUser, now: Now) -> AnswerResult:
    """③ Answers the current question, applies the rules, and serves the next question."""
    quiz = get_own_quiz(db, quiz_id, user, lock=True)
    if quiz.status == "finished":
        raise QUIZ_FINISHED
    # Too late, even counting the grace period? Then the answer doesn't
    # count and the quiz is over. Checked first: once time is up, nothing
    # else about the answer matters.
    if not accepts_answers(quiz.deadline_at, now):
        finish(quiz, at=quiz.deadline_at)
        db.commit()
        raise TIME_UP
    if data.question_id != quiz.current_question_id:
        raise HTTPException(status_code=409, detail="That is not the current question")

    question = db.get(Question, quiz.current_question_id)
    # The player tapped a letter on screen; turn it back into the stored one.
    chosen = stored_letter(quiz.id, question.id, data.chosen_option)
    is_correct = chosen == question.correct_option

    # Apply the rules (all in quiz_engine.py).
    outcome = apply_timed_answer(state_of(quiz), is_correct, question.difficulty, quiz.deadline_at, now)

    elapsed = now - quiz.question_served_at

    # Save the raw answer, with a snapshot of the situation right now.
    db.add(
        Answer(
            user_id=user.id,
            question_id=question.id,
            quiz_session_id=quiz.id,
            chosen_option=chosen,  # the stored letter, so stats don't depend on the shuffle
            is_correct=is_correct,
            question_difficulty_at_time=question.difficulty,
            player_level_at_time=quiz.current_level,
            time_taken_ms=max(0, int(elapsed.total_seconds() * 1000)),
        )
    )
    db.flush()  # so pick_question below sees this question as "already asked"

    # Play stopped now, or at the deadline if this answer came in the grace period.
    stopped_at = min(now, quiz.deadline_at)
    save_state(quiz, outcome.state)
    quiz.deadline_at = outcome.deadline  # +1 or -1 second

    # The quiz ends when the clock runs out, or when a fast player has
    # answered every question in the category.
    next_question = None if outcome.finished else pick_question(db, quiz)
    if next_question is None:
        finish(quiz, at=stopped_at)
    else:
        serve(quiz, next_question, now)

    db.commit()  # everything above is saved together, or not at all

    return AnswerResult(
        is_correct=is_correct,
        correct_option=shown_letter(quiz.id, question.id, question.correct_option),  # as on screen
        points_earned=outcome.points_earned,
        level_change=outcome.level_change,
        seconds_change=outcome.seconds_change,
        quiz=quiz_out(quiz, now),
        next_question=question_out(next_question, quiz.id) if next_question else None,
    )


@router.get("/{quiz_id}", response_model=QuizSummary)
def quiz_summary(quiz_id: int, db: DbSession, user: CurrentUser, now: Now) -> QuizSummary:
    """⑤ The quiz's state and results: score, levels, and how many were correct."""
    quiz = get_own_quiz(db, quiz_id, user)
    finish_if_time_up(db, quiz, now)
    # Each answer's right/wrong, in the order given (a quiz has at most a few
    # dozen answers, so loading them all is cheap). Both numbers come from it.
    results = list(
        db.scalars(
            select(Answer.is_correct)
            .where(Answer.quiz_session_id == quiz.id)
            .order_by(Answer.answered_at, Answer.id)
        )
    )
    return QuizSummary(
        **quiz_out(quiz, now).model_dump(),
        correct_answers=sum(results),
        best_streak=longest_streak(results),
    )
