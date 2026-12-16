"""The rules of the quiz, as pure functions.

"Pure" means: no database, no web requests, no clock. Each function only
looks at its inputs and returns a result. That makes the rules easy to read
in one place and easy to test exhaustively, and the API code (Step 8) just
loads the state, calls these functions, and saves the result.

The rules:
- Everyone starts on easy.
- 3 correct answers in a row move the player up one level (easy -> medium -> hard).
- A wrong answer moves the player down one level (never below easy) and resets the streak.
- Points for a correct answer depend on the question's difficulty: easy 1, medium 2, hard 3.
- A 90-second clock. A right answer adds 1 second, a wrong one takes
  1 second away, and the quiz ends when the clock reaches zero.

(Version 1 had a "classic" mode of exactly 10 questions. Those quizzes are
still in the database as history, marked mode = 'classic'.)

The timed rules still need the current time, but they never read the clock
themselves: the caller passes `now` in. That keeps them pure, so a test can
say "pretend it's 12:00:30" instead of waiting 30 real seconds.
"""

import random
from dataclasses import dataclass, replace
from datetime import datetime, timedelta

from app.models import DIFFICULTIES

LEVELS = DIFFICULTIES  # ("easy", "medium", "hard"), lowest to highest
STARTING_LEVEL = "easy"
POINTS = {"easy": 1, "medium": 2, "hard": 3}
CORRECT_IN_A_ROW_TO_LEVEL_UP = 3

# A category needs at least this many questions to be playable. (A quiz
# ends early if a fast player answers every question in it.)
MIN_QUESTIONS_TO_PLAY = 10


@dataclass(frozen=True)  # frozen: can't be changed after creation, only replaced
class QuizState:
    """Everything the rules need to know about a quiz in progress."""

    level: str = STARTING_LEVEL
    highest_level: str = STARTING_LEVEL
    streak: int = 0  # correct answers in a row at the current level
    score: int = 0
    questions_answered: int = 0


# --- Small helpers ------------------------------------------------------------
def points_for(difficulty: str) -> int:
    return POINTS[difficulty]


def level_above(level: str) -> str:
    """The next level up, or the same level if already at the top."""
    index = LEVELS.index(level)
    return LEVELS[min(index + 1, len(LEVELS) - 1)]


def level_below(level: str) -> str:
    """The next level down, or the same level if already at the bottom."""
    index = LEVELS.index(level)
    return LEVELS[max(index - 1, 0)]


def higher_of(level_a: str, level_b: str) -> str:
    return max(level_a, level_b, key=LEVELS.index)


# --- Scoring one answer ---------------------------------------------------------
def score_answer(state: QuizState, is_correct: bool, question_difficulty: str) -> tuple[QuizState, int, str | None]:
    """Applies the level, streak and points rules to one answer.

    Returns (new state, points earned, level change: "up", "down" or None).
    It knows nothing about the clock; apply_timed_answer adds that.

    `question_difficulty` is the difficulty of the question that was answered.
    It's usually the player's level, but can differ if we ran out of questions
    at that level (see level_search_order).
    """
    level_change = None

    if is_correct:
        points_earned = points_for(question_difficulty)
        streak = state.streak + 1
        level = state.level
        # Level up after enough correct answers in a row (if not already at the top).
        if streak >= CORRECT_IN_A_ROW_TO_LEVEL_UP and level != LEVELS[-1]:
            level = level_above(level)
            streak = 0  # the streak starts again on the new level
            level_change = "up"
    else:
        points_earned = 0
        streak = 0
        level = level_below(state.level)
        if level != state.level:
            level_change = "down"

    new_state = replace(
        state,
        level=level,
        highest_level=higher_of(state.highest_level, level),
        streak=streak,
        score=state.score + points_earned,
        questions_answered=state.questions_answered + 1,
    )
    return new_state, points_earned, level_change


# --- The clock -------------------------------------------------------------------
START_SECONDS = 90
SECONDS_FOR_CORRECT = 1  # added to the clock
SECONDS_FOR_WRONG = -1  # taken off the clock

# Network delay: an answer sent at 0.2 seconds left may arrive just after the
# deadline. Answers arriving within this grace period still count, but they
# end the quiz ("the final whistle"), so the grace can't be used to play on.
GRACE = timedelta(seconds=1)


class TimeUpError(ValueError):
    """An answer arrived after the deadline and the grace period."""


@dataclass(frozen=True)
class TimedOutcome:
    """What happened after one answer in timed mode."""

    state: QuizState
    points_earned: int
    level_change: str | None
    deadline: datetime  # the new deadline, after the time bonus or penalty
    seconds_change: int  # +1, -1, or 0 for a late answer
    finished: bool


def first_deadline(started_at: datetime) -> datetime:
    """When a timed quiz that started at `started_at` runs out of time."""
    return started_at + timedelta(seconds=START_SECONDS)


def time_left_ms(deadline: datetime, now: datetime) -> int:
    """Milliseconds left on the clock; never negative."""
    return max(0, (deadline - now) // timedelta(milliseconds=1))


def is_time_up(deadline: datetime, now: datetime) -> bool:
    return now >= deadline


def accepts_answers(deadline: datetime, now: datetime) -> bool:
    """True until the deadline plus the grace period."""
    return now < deadline + GRACE


def apply_timed_answer(
    state: QuizState,
    is_correct: bool,
    question_difficulty: str,
    deadline: datetime,
    answered_at: datetime,
) -> TimedOutcome:
    """Applies one answer in timed mode.

    The answer is scored by score_answer. Then the clock changes:
    +1 second if correct, -1 second if wrong. The quiz finishes when that
    leaves no time, or when the answer arrived in the grace period.
    """
    if not accepts_answers(deadline, answered_at):
        raise TimeUpError("Time is up")

    new_state, points_earned, level_change = score_answer(state, is_correct, question_difficulty)

    if is_time_up(deadline, answered_at):
        # Arrived in the grace period: it counts, but the whistle has gone.
        return TimedOutcome(new_state, points_earned, level_change, deadline, 0, finished=True)

    seconds_change = SECONDS_FOR_CORRECT if is_correct else SECONDS_FOR_WRONG
    new_deadline = deadline + timedelta(seconds=seconds_change)
    return TimedOutcome(
        new_state,
        points_earned,
        level_change,
        new_deadline,
        seconds_change,
        finished=is_time_up(new_deadline, answered_at),
    )


# --- Choosing the next question -----------------------------------------------
def level_search_order(level: str) -> list[str]:
    """Which difficulties to try, in order, when picking the next question.

    Always the player's own level first. If a category runs out of questions
    at that level, fall back to the nearest level, preferring the easier one
    when two are equally near:
        easy   -> easy, medium, hard
        medium -> medium, easy, hard
        hard   -> hard, medium, easy
    """
    index = LEVELS.index(level)
    # Sort by distance from the player's level; ties go to the easier level.
    return sorted(LEVELS, key=lambda other: (abs(LEVELS.index(other) - index), LEVELS.index(other)))


def longest_streak(results: list[bool]) -> int:
    """The longest run of right answers in a row, for the results screen.

    results is each answer's is_correct, in the order they were given:
        [True, True, False, True, True, True] -> 3
    """
    best = current = 0
    for is_correct in results:
        current = current + 1 if is_correct else 0
        best = max(best, current)
    return best


# --- Shuffled answers ----------------------------------------------------------
# Each quiz shows a question's four answers in its own order, so players can't
# learn "it's always C". The order comes from the quiz and question ids, so
# it's the same every time that question is shown in that quiz (a page
# refresh doesn't reshuffle), but differs from one quiz to the next.
LETTERS = "ABCD"


def option_order(quiz_id: int, question_id: int) -> list[str]:
    """The stored letters in the order this quiz shows them.

    E.g. ["C", "A", "D", "B"]: the first answer on screen ("A") is the
    question's stored option C, and so on.
    """
    order = list(LETTERS)
    random.Random(f"{quiz_id}:{question_id}").shuffle(order)
    return order


def stored_letter(quiz_id: int, question_id: int, shown: str) -> str:
    """The stored letter for the answer a player tapped (shown on screen as `shown`)."""
    return option_order(quiz_id, question_id)[LETTERS.index(shown)]


def shown_letter(quiz_id: int, question_id: int, stored: str) -> str:
    """Where a stored letter appears on screen in this quiz."""
    return LETTERS[option_order(quiz_id, question_id).index(stored)]
