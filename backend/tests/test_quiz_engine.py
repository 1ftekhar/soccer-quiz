"""Unit tests for the quiz rules. No database or HTTP: just inputs and outputs."""

import pytest

from app.quiz_engine import (
    QUESTIONS_PER_QUIZ,
    QuizState,
    apply_answer,
    level_above,
    level_below,
    level_search_order,
    points_for,
)


# --- Helpers ------------------------------------------------------------------
@pytest.mark.parametrize("difficulty, points", [("easy", 1), ("medium", 2), ("hard", 3)])
def test_points_for_each_difficulty(difficulty, points):
    assert points_for(difficulty) == points


def test_level_above_and_below_stay_within_bounds():
    assert level_above("easy") == "medium"
    assert level_above("medium") == "hard"
    assert level_above("hard") == "hard"  # can't go higher
    assert level_below("hard") == "medium"
    assert level_below("medium") == "easy"
    assert level_below("easy") == "easy"  # can't go lower


# --- Starting state -----------------------------------------------------------
def test_everyone_starts_on_easy_with_nothing():
    state = QuizState()

    assert state.level == "easy"
    assert state.highest_level == "easy"
    assert state.streak == 0
    assert state.score == 0
    assert state.questions_answered == 0


# --- Correct answers ----------------------------------------------------------
def test_correct_answer_earns_points_and_builds_streak():
    outcome = apply_answer(QuizState(), is_correct=True, question_difficulty="easy")

    assert outcome.points_earned == 1
    assert outcome.state.score == 1
    assert outcome.state.streak == 1
    assert outcome.state.questions_answered == 1
    assert outcome.level_change is None
    assert outcome.finished is False


def test_three_correct_in_a_row_levels_up_and_resets_streak():
    state = QuizState(streak=2)

    outcome = apply_answer(state, is_correct=True, question_difficulty="easy")

    assert outcome.state.level == "medium"
    assert outcome.state.highest_level == "medium"
    assert outcome.state.streak == 0
    assert outcome.level_change == "up"


def test_cannot_level_up_past_hard():
    state = QuizState(level="hard", highest_level="hard", streak=2)

    outcome = apply_answer(state, is_correct=True, question_difficulty="hard")

    assert outcome.state.level == "hard"
    assert outcome.level_change is None
    assert outcome.state.streak == 3  # keeps counting, it just has no effect
    assert outcome.points_earned == 3


def test_points_use_the_question_difficulty_not_the_player_level():
    # A medium player given an easy question (because medium ran out) gets 1 point.
    state = QuizState(level="medium", highest_level="medium")

    outcome = apply_answer(state, is_correct=True, question_difficulty="easy")

    assert outcome.points_earned == 1


# --- Wrong answers ------------------------------------------------------------
def test_wrong_answer_moves_down_a_level_and_resets_streak():
    state = QuizState(level="hard", highest_level="hard", streak=2, score=9)

    outcome = apply_answer(state, is_correct=False, question_difficulty="hard")

    assert outcome.state.level == "medium"
    assert outcome.state.streak == 0
    assert outcome.points_earned == 0
    assert outcome.state.score == 9  # no points lost, just none gained
    assert outcome.level_change == "down"


def test_wrong_answer_on_easy_stays_on_easy():
    outcome = apply_answer(QuizState(streak=2), is_correct=False, question_difficulty="easy")

    assert outcome.state.level == "easy"
    assert outcome.state.streak == 0
    assert outcome.level_change is None


def test_highest_level_is_kept_after_dropping_down():
    state = QuizState(level="hard", highest_level="hard")

    outcome = apply_answer(state, is_correct=False, question_difficulty="hard")

    assert outcome.state.level == "medium"
    assert outcome.state.highest_level == "hard"


# --- Finishing ----------------------------------------------------------------
def test_tenth_answer_finishes_the_quiz():
    state = QuizState(questions_answered=QUESTIONS_PER_QUIZ - 1)

    outcome = apply_answer(state, is_correct=False, question_difficulty="easy")

    assert outcome.finished is True
    assert outcome.state.questions_answered == 10


def test_cannot_answer_after_the_quiz_is_finished():
    state = QuizState(questions_answered=QUESTIONS_PER_QUIZ)

    with pytest.raises(ValueError, match="already finished"):
        apply_answer(state, is_correct=True, question_difficulty="easy")


def test_apply_answer_does_not_change_the_old_state():
    state = QuizState()

    apply_answer(state, is_correct=True, question_difficulty="easy")

    assert state == QuizState()  # frozen dataclass: the original is untouched


# --- A whole quiz -------------------------------------------------------------
def test_full_quiz_walkthrough():
    """The exact 10-answer example from the Step 7 walkthrough."""
    # (correct?, difficulty of the question asked, expected score, level, streak after)
    script = [
        (True, "easy", 1, "easy", 1),
        (True, "easy", 2, "easy", 2),
        (True, "easy", 3, "medium", 0),  # 3 in a row -> up
        (True, "medium", 5, "medium", 1),
        (True, "medium", 7, "medium", 2),
        (True, "medium", 9, "hard", 0),  # 3 in a row -> up
        (True, "hard", 12, "hard", 1),
        (False, "hard", 12, "medium", 0),  # wrong -> down
        (True, "medium", 14, "medium", 1),
        (False, "medium", 14, "easy", 0),  # wrong -> down
    ]

    state = QuizState()
    for number, (is_correct, difficulty, score, level, streak) in enumerate(script, start=1):
        outcome = apply_answer(state, is_correct, difficulty)
        state = outcome.state
        assert (state.score, state.level, state.streak) == (score, level, streak), f"after answer {number}"
        assert outcome.finished == (number == 10)

    assert state.score == 14
    assert state.level == "easy"  # where the player ended
    assert state.highest_level == "hard"  # the best they reached


def test_perfect_quiz_scores_21():
    # easy x3 (3) + medium x3 (6) + hard x4 (12) = 21, the maximum possible
    state = QuizState()
    for _ in range(QUESTIONS_PER_QUIZ):
        state = apply_answer(state, is_correct=True, question_difficulty=state.level).state

    assert state.score == 21
    assert state.level == "hard"


# --- Choosing the next question -----------------------------------------------
@pytest.mark.parametrize(
    "level, expected",
    [
        ("easy", ["easy", "medium", "hard"]),
        ("medium", ["medium", "easy", "hard"]),
        ("hard", ["hard", "medium", "easy"]),
    ],
)
def test_level_search_order_prefers_own_level_then_nearest(level, expected):
    assert level_search_order(level) == expected
