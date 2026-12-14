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
- A quiz is 10 questions.
"""

from dataclasses import dataclass, replace

from app.models import DIFFICULTIES

LEVELS = DIFFICULTIES  # ("easy", "medium", "hard"), lowest to highest
STARTING_LEVEL = "easy"
POINTS = {"easy": 1, "medium": 2, "hard": 3}
CORRECT_IN_A_ROW_TO_LEVEL_UP = 3
QUESTIONS_PER_QUIZ = 10


@dataclass(frozen=True)  # frozen: can't be changed after creation, only replaced
class QuizState:
    """Everything the rules need to know about a quiz in progress."""

    level: str = STARTING_LEVEL
    highest_level: str = STARTING_LEVEL
    streak: int = 0  # correct answers in a row at the current level
    score: int = 0
    questions_answered: int = 0


@dataclass(frozen=True)
class AnswerOutcome:
    """What happened after one answer."""

    state: QuizState  # the new state
    points_earned: int
    level_change: str | None  # "up", "down", or None
    finished: bool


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


# --- The main rule ------------------------------------------------------------
def apply_answer(state: QuizState, is_correct: bool, question_difficulty: str) -> AnswerOutcome:
    """Applies one answer to the quiz state and returns the outcome.

    `question_difficulty` is the difficulty of the question that was answered.
    It's usually the player's level, but can differ if we ran out of questions
    at that level (see level_search_order).
    """
    if state.questions_answered >= QUESTIONS_PER_QUIZ:
        raise ValueError("This quiz is already finished")

    questions_answered = state.questions_answered + 1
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
        questions_answered=questions_answered,
    )
    return AnswerOutcome(
        state=new_state,
        points_earned=points_earned,
        level_change=level_change,
        finished=questions_answered >= QUESTIONS_PER_QUIZ,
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
