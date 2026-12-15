"""Database tables, written as Python classes (SQLAlchemy 2.0 style).

Each class is one table and each `Mapped[...]` attribute is one column.
`Mapped[int]` means NOT NULL; `Mapped[int | None]` means the column may be NULL.

Alembic reads these classes to generate migrations (the SQL that creates or
changes the tables), so this file is the single source of truth for the schema.
"""

from datetime import datetime

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    MetaData,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship

# --- Allowed values -----------------------------------------------------------
# Stored as short strings, with CHECK constraints so the database itself
# rejects anything else. (Postgres ENUM types are awkward to change later.)
DIFFICULTIES = ("easy", "medium", "hard")
OPTIONS = ("A", "B", "C", "D")
QUIZ_STATUSES = ("in_progress", "finished")
QUIZ_MODES = ("classic", "timed")  # classic: the old 10-question quizzes, kept as history


def one_of(column: str, allowed: tuple[str, ...]) -> str:
    """Builds the SQL for a CHECK constraint, e.g. "difficulty IN ('easy', 'medium', 'hard')"."""
    values = ", ".join(f"'{value}'" for value in allowed)
    return f"{column} IN ({values})"


# --- Base class ---------------------------------------------------------------
class Base(DeclarativeBase):
    # Gives every constraint a predictable name (e.g. "uq_users_username").
    # Without this, Postgres invents names, and later migrations can't reliably
    # find a constraint to change or drop it.
    metadata = MetaData(
        naming_convention={
            "ix": "ix_%(column_0_label)s",
            "uq": "uq_%(table_name)s_%(column_0_name)s",
            "ck": "ck_%(table_name)s_%(constraint_name)s",
            "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
            "pk": "pk_%(table_name)s",
        }
    )


# A timestamp column that the database fills in with the current time.
def created_at_column() -> Mapped[datetime]:
    return mapped_column(DateTime(timezone=True), server_default=func.now())


# --- Tables -------------------------------------------------------------------
class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(30), unique=True)
    # Only the hash is stored, never the password itself (see Step 5).
    password_hash: Mapped[str] = mapped_column(String(255))
    created_at: Mapped[datetime] = created_at_column()


class League(Base):
    __tablename__ = "leagues"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100), unique=True)
    country: Mapped[str | None] = mapped_column(String(50))
    # Where the league appears in lists (1 = first), so the order is chosen,
    # not alphabetical. Filled in by the seed script.
    position: Mapped[int] = mapped_column(server_default="0")
    # Its tag on screen: a code like "ENG" and two colours (we use flag colours).
    short_name: Mapped[str | None] = mapped_column(String(4))
    colour: Mapped[str | None] = mapped_column(String(7))
    secondary_colour: Mapped[str | None] = mapped_column(String(7))

    # Python-only shortcut: league.teams gives a list of Team objects,
    # sorted by name. (Relationships don't change the database, so they
    # need no migration.)
    teams: Mapped[list["Team"]] = relationship(back_populates="league", order_by="Team.name")


class Team(Base):
    __tablename__ = "teams"
    # The same team name can't appear twice in one league.
    __table_args__ = (UniqueConstraint("league_id", "name", name="uq_teams_league_id_name"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100))
    league_id: Mapped[int] = mapped_column(ForeignKey("leagues.id"))
    # For the club's badge on screen: a short code like "ARS" and its main
    # colour. Stored here, so a new club needs no frontend change.
    short_name: Mapped[str | None] = mapped_column(String(4))
    colour: Mapped[str | None] = mapped_column(String(7))  # "#EF0107"
    secondary_colour: Mapped[str | None] = mapped_column(String(7))  # the trim, e.g. "#FFFFFF"

    league: Mapped[League] = relationship(back_populates="teams")


class Question(Base):
    __tablename__ = "questions"
    __table_args__ = (
        CheckConstraint(one_of("difficulty", DIFFICULTIES), name="difficulty"),
        CheckConstraint(one_of("seed_difficulty", DIFFICULTIES), name="seed_difficulty"),
        CheckConstraint(one_of("correct_option", OPTIONS), name="correct_option"),
        # Speeds up the query we run most: "questions in this category at this level".
        Index("ix_questions_category_difficulty", "league_id", "team_id", "difficulty"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    # unique: stops the same question being added twice (the seed script relies on it).
    text: Mapped[str] = mapped_column(Text, unique=True)
    option_a: Mapped[str] = mapped_column(String(200))
    option_b: Mapped[str] = mapped_column(String(200))
    option_c: Mapped[str] = mapped_column(String(200))
    option_d: Mapped[str] = mapped_column(String(200))
    correct_option: Mapped[str] = mapped_column(String(1))  # "A", "B", "C" or "D"

    league_id: Mapped[int] = mapped_column(ForeignKey("leagues.id"))
    # NULL team = a league-wide question (not about one specific team).
    team_id: Mapped[int | None] = mapped_column(ForeignKey("teams.id"))

    # The current difficulty. Later, this may be adjusted automatically
    # from players' answers...
    difficulty: Mapped[str] = mapped_column(String(10))
    # ...so we also keep the original label, to see how a question has moved.
    seed_difficulty: Mapped[str] = mapped_column(String(10))

    # Retire a bad question without deleting its answer history.
    is_active: Mapped[bool] = mapped_column(server_default="true")
    created_at: Mapped[datetime] = created_at_column()
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class QuizSession(Base):
    """One attempt at a quiz. The server stores the state, so players can't cheat."""

    __tablename__ = "quiz_sessions"
    __table_args__ = (
        CheckConstraint(one_of("current_level", DIFFICULTIES), name="current_level"),
        CheckConstraint(one_of("highest_level", DIFFICULTIES), name="highest_level"),
        CheckConstraint(one_of("status", QUIZ_STATUSES), name="status"),
        CheckConstraint("streak >= 0", name="streak_not_negative"),
        CheckConstraint("score >= 0", name="score_not_negative"),
        CheckConstraint("questions_answered >= 0", name="questions_answered_not_negative"),
        CheckConstraint(one_of("mode", QUIZ_MODES), name="mode"),
        # A timed quiz can't exist without its deadline.
        CheckConstraint("mode = 'classic' OR deadline_at IS NOT NULL", name="timed_has_deadline"),
        # Used by the leaderboard: "finished quizzes, highest score first".
        Index("ix_quiz_sessions_status_score", "status", "score"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)

    # The category the player picked: a whole league, or one team in it.
    league_id: Mapped[int] = mapped_column(ForeignKey("leagues.id"))
    team_id: Mapped[int | None] = mapped_column(ForeignKey("teams.id"))

    # Adaptive difficulty state. Everyone starts on easy.
    current_level: Mapped[str] = mapped_column(String(10), server_default="easy")
    highest_level: Mapped[str] = mapped_column(String(10), server_default="easy")
    streak: Mapped[int] = mapped_column(server_default="0")  # correct answers in a row
    score: Mapped[int] = mapped_column(server_default="0")
    questions_answered: Mapped[int] = mapped_column(server_default="0")

    # The question currently on screen, and when the server sent it
    # (used to measure how long the player took to answer).
    current_question_id: Mapped[int | None] = mapped_column(ForeignKey("questions.id"))
    question_served_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    # Timed mode: when the clock runs out. Each answer moves it 1 second
    # later (right) or earlier (wrong). Empty for old classic quizzes.
    mode: Mapped[str] = mapped_column(String(10), server_default="timed")
    deadline_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    status: Mapped[str] = mapped_column(String(20), server_default="in_progress")
    started_at: Mapped[datetime] = created_at_column()
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Answer(Base):
    """Every answer ever given. This is the raw data for tuning difficulty later."""

    __tablename__ = "answers"
    __table_args__ = (
        # A question can only be answered once per quiz.
        UniqueConstraint(
            "quiz_session_id", "question_id", name="uq_answers_quiz_session_id_question_id"
        ),
        CheckConstraint(one_of("chosen_option", OPTIONS), name="chosen_option"),
        CheckConstraint(
            one_of("question_difficulty_at_time", DIFFICULTIES), name="question_difficulty_at_time"
        ),
        CheckConstraint(one_of("player_level_at_time", DIFFICULTIES), name="player_level_at_time"),
        CheckConstraint("time_taken_ms >= 0", name="time_taken_not_negative"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    # user_id could be looked up through the quiz session, but storing it here
    # too makes analysis queries ("how does this user do?") simple and fast.
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    question_id: Mapped[int] = mapped_column(ForeignKey("questions.id"), index=True)
    quiz_session_id: Mapped[int] = mapped_column(ForeignKey("quiz_sessions.id"))

    chosen_option: Mapped[str] = mapped_column(String(1))
    is_correct: Mapped[bool]

    # Snapshots of the situation when the answer was given. A question's
    # difficulty may change later; these keep old answers meaningful.
    question_difficulty_at_time: Mapped[str] = mapped_column(String(10))
    player_level_at_time: Mapped[str] = mapped_column(String(10))
    # Measured by the server, not the browser, so players can't fake it.
    time_taken_ms: Mapped[int]
    answered_at: Mapped[datetime] = created_at_column()
