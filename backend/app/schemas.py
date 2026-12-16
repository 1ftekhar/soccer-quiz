"""Shapes of the JSON going in and out of the API (Pydantic models).

These are separate from the database models on purpose: the API decides
exactly what it accepts and what it reveals. For example, UserOut has no
password_hash field, so the hash can never leak into a response by accident.

FastAPI uses these to validate requests (bad input gets a 422 response
automatically) and to build the /docs page.
"""

from datetime import datetime
from typing import Literal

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
    id: int
    name: str
    short_name: str | None  # for the badge, e.g. "ARS"
    colour: str | None  # the badge colour, e.g. "#EF0107"
    secondary_colour: str | None  # its trim colour
    question_count: int
    playable: bool  # enough questions for a quiz? If not, show it as "coming soon"


class LeagueOut(BaseModel):
    id: int
    name: str
    country: str | None
    short_name: str | None  # its tag on screen, e.g. "ENG"
    colour: str | None
    secondary_colour: str | None
    question_count: int  # league-wide questions only: a league quiz doesn't use its clubs'
    playable: bool
    teams: list[TeamOut]


# --- Quizzes ------------------------------------------------------------------
class QuizStart(BaseModel):
    league_id: int
    team_id: int | None = None  # leave out for a whole-league quiz


class QuestionOut(BaseModel):
    """A question as the player sees it. There is deliberately no correct answer here."""

    id: int
    text: str
    difficulty: str
    options: dict[str, str]  # {"A": "...", "B": "...", "C": "...", "D": "..."}


class QuizOut(BaseModel):
    """The state of one quiz."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    league_id: int
    team_id: int | None
    mode: str
    status: str
    current_level: str
    highest_level: str
    streak: int
    score: int
    questions_answered: int
    # Milliseconds left on the clock when this reply was made. The browser
    # counts down from here using its own clock; it never sees the deadline
    # itself, so a phone with the wrong time still shows the right countdown.
    time_left_ms: int = 0
    started_at: datetime
    finished_at: datetime | None


class QuizWithQuestion(BaseModel):
    """Returned when a quiz starts: the new quiz and its first question."""

    quiz: QuizOut
    question: QuestionOut


class AnswerIn(BaseModel):
    question_id: int
    # Literal: only these exact values are accepted; anything else gets a 422.
    chosen_option: Literal["A", "B", "C", "D"]


class AnswerResult(BaseModel):
    is_correct: bool
    correct_option: str  # safe to reveal now that the player has answered
    points_earned: int
    level_change: Literal["up", "down"] | None
    seconds_change: int  # +1 for a right answer, -1 for a wrong one, 0 if it came in late
    quiz: QuizOut
    next_question: QuestionOut | None  # None when the quiz has just finished


class QuizSummary(QuizOut):
    """A quiz plus how many answers were correct, for the results screen."""

    correct_answers: int
    best_streak: int  # the most right answers in a row


# --- Leaderboard --------------------------------------------------------------
class LeaderboardEntry(BaseModel):
    rank: int
    username: str
    score: int
    highest_level: str
    finished_at: datetime
    # Where the best score was won, for its tag on the Table's "All" view:
    # the club for a team quiz, otherwise the league.
    code: str | None
    category: str
    colour: str | None
    secondary_colour: str | None


# --- Your own summary (the Play home page) --------------------------------------
class RecentGame(BaseModel):
    """One finished game, shown as a small score bug on the Play home page."""

    quiz_id: int
    # The category's tag: a club (if the game was about one team) or a league.
    code: str | None
    name: str
    colour: str | None
    secondary_colour: str | None
    score: int
    correct: int
    wrong: int
    # A quiz has no opponent, so the result compares right answers with wrong
    # ones: W = more right, L = more wrong, D = level.
    result: Literal["W", "D", "L"]
    finished_at: datetime


class MySummary(BaseModel):
    """The numbers on the Play home page. Only finished timed games count."""

    games: int
    best_score: int | None  # None until you've finished a game
    accuracy: int | None  # % of answers right, rounded; None with no answers
    best_streak: int  # most right answers in a row, in any one game
    overall_rank: int | None  # your place on the all-categories leaderboard
    recent: list[RecentGame]  # newest first, at most RECENT_GAMES

