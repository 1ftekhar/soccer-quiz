"""Tests for the database schema: the rules the database itself enforces.

These check our constraints really work, so bad data is rejected even if
there's a bug in the Python code.
"""

from datetime import UTC, datetime

import pytest
from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from sqlalchemy.exc import IntegrityError

from app.models import Answer, Base, League, Question, QuizSession, Team, User

DEADLINE = datetime(2026, 12, 14, 12, 1, 30, tzinfo=UTC)


# --- Small helpers that create valid rows -------------------------------------
def make_league(db, name="Premier League"):
    league = League(name=name)
    db.add(league)
    db.flush()  # sends the INSERT now, so the row gets an id
    return league


def make_question(db, league, **overrides):
    fields = dict(
        text="Which club plays at Anfield?",
        option_a="Everton",
        option_b="Liverpool",
        option_c="Arsenal",
        option_d="Chelsea",
        correct_option="B",
        league_id=league.id,
        difficulty="easy",
        seed_difficulty="easy",
    )
    fields.update(overrides)
    question = Question(**fields)
    db.add(question)
    db.flush()
    return question


# --- Migrations ---------------------------------------------------------------
def test_migrations_match_the_models(db):
    """Fails if someone changes models.py but forgets to write a migration."""
    context = MigrationContext.configure(db.connection())
    differences = compare_metadata(context, Base.metadata)
    assert differences == []


# --- Defaults -----------------------------------------------------------------
def test_new_quiz_session_gets_starting_defaults(db):
    league = make_league(db)
    user = User(username="alex", password_hash="not-a-real-hash")
    db.add(user)
    db.flush()

    quiz = QuizSession(user_id=user.id, league_id=league.id, deadline_at=DEADLINE)
    db.add(quiz)
    db.flush()
    db.refresh(quiz)  # reload, to see the values the database filled in

    assert quiz.current_level == "easy"
    assert quiz.highest_level == "easy"
    assert quiz.streak == 0
    assert quiz.score == 0
    assert quiz.questions_answered == 0
    assert quiz.status == "in_progress"
    assert quiz.mode == "timed"
    assert quiz.started_at is not None


def test_league_wide_question_needs_no_team(db):
    league = make_league(db)
    question = make_question(db, league, team_id=None)
    db.refresh(question)

    assert question.team_id is None
    assert question.is_active is True


def test_league_teams_relationship(db):
    league = make_league(db)
    db.add_all([Team(name="Arsenal", league_id=league.id), Team(name="Chelsea", league_id=league.id)])
    db.flush()
    db.refresh(league)

    assert sorted(team.name for team in league.teams) == ["Arsenal", "Chelsea"]


# --- Constraints reject bad data ----------------------------------------------
def test_username_must_be_unique(db):
    db.add(User(username="alex", password_hash="x"))
    db.flush()

    db.add(User(username="alex", password_hash="y"))
    with pytest.raises(IntegrityError):
        db.flush()


def test_question_rejects_unknown_difficulty(db):
    league = make_league(db)
    with pytest.raises(IntegrityError):
        make_question(db, league, difficulty="impossible")


def test_question_rejects_invalid_correct_option(db):
    league = make_league(db)
    with pytest.raises(IntegrityError):
        make_question(db, league, correct_option="E")


def test_question_must_belong_to_an_existing_league(db):
    with pytest.raises(IntegrityError):
        make_question(db, League(id=999_999))


def test_same_question_cannot_be_answered_twice_in_one_quiz(db):
    league = make_league(db)
    question = make_question(db, league)
    user = User(username="alex", password_hash="x")
    db.add(user)
    db.flush()
    quiz = QuizSession(user_id=user.id, league_id=league.id, deadline_at=DEADLINE)
    db.add(quiz)
    db.flush()

    def answer():
        return Answer(
            user_id=user.id,
            question_id=question.id,
            quiz_session_id=quiz.id,
            chosen_option="B",
            is_correct=True,
            question_difficulty_at_time="easy",
            player_level_at_time="easy",
            time_taken_ms=4200,
        )

    db.add(answer())
    db.flush()

    db.add(answer())
    with pytest.raises(IntegrityError):
        db.flush()


@pytest.fixture
def user_and_league(db):
    league = make_league(db)
    user = User(username="alex", password_hash="x")
    db.add(user)
    db.flush()
    return user, league


def test_timed_quiz_needs_a_deadline(db, user_and_league):
    user, league = user_and_league

    db.add(QuizSession(user_id=user.id, league_id=league.id, mode="timed", deadline_at=None))
    with pytest.raises(IntegrityError, match="ck_quiz_sessions_timed_has_deadline"):
        db.flush()


def test_old_classic_quiz_needs_no_deadline(db, user_and_league):
    user, league = user_and_league

    db.add(QuizSession(user_id=user.id, league_id=league.id, mode="classic", deadline_at=None))
    db.flush()  # no error


def test_quiz_rejects_unknown_mode(db, user_and_league):
    user, league = user_and_league

    db.add(QuizSession(user_id=user.id, league_id=league.id, mode="blitz", deadline_at=DEADLINE))
    with pytest.raises(IntegrityError, match="ck_quiz_sessions_mode"):
        db.flush()


def test_timed_quiz_can_have_more_than_ten_answers(db, user_and_league):
    user, league = user_and_league

    db.add(QuizSession(user_id=user.id, league_id=league.id, deadline_at=DEADLINE, questions_answered=25))
    db.flush()  # no error: the old "at most 10" rule is gone


def test_questions_answered_cannot_be_negative(db, user_and_league):
    user, league = user_and_league

    db.add(QuizSession(user_id=user.id, league_id=league.id, deadline_at=DEADLINE, questions_answered=-1))
    with pytest.raises(IntegrityError, match="ck_quiz_sessions_questions_answered_not_negative"):
        db.flush()
