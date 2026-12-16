"""Unit tests for the quiz rules. No database or HTTP: just inputs and outputs."""

import pytest

from app.quiz_engine import (
    option_order,
    shown_letter,
    stored_letter,
    QuizState,
    level_above,
    level_below,
    level_search_order,
    longest_streak,
    points_for,
    score_answer,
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
    state, points, change = score_answer(QuizState(), is_correct=True, question_difficulty="easy")

    assert points == 1
    assert state.score == 1
    assert state.streak == 1
    assert state.questions_answered == 1
    assert change is None


def test_three_correct_in_a_row_levels_up_and_resets_streak():
    state = QuizState(streak=2)

    state, points, change = score_answer(state, is_correct=True, question_difficulty="easy")

    assert state.level == "medium"
    assert state.highest_level == "medium"
    assert state.streak == 0
    assert change == "up"


def test_cannot_level_up_past_hard():
    state = QuizState(level="hard", highest_level="hard", streak=2)

    state, points, change = score_answer(state, is_correct=True, question_difficulty="hard")

    assert state.level == "hard"
    assert change is None
    assert state.streak == 3  # keeps counting, it just has no effect
    assert points == 3


def test_points_use_the_question_difficulty_not_the_player_level():
    # A medium player given an easy question (because medium ran out) gets 1 point.
    state = QuizState(level="medium", highest_level="medium")

    state, points, change = score_answer(state, is_correct=True, question_difficulty="easy")

    assert points == 1


# --- Wrong answers ------------------------------------------------------------
def test_wrong_answer_moves_down_a_level_and_resets_streak():
    state = QuizState(level="hard", highest_level="hard", streak=2, score=9)

    state, points, change = score_answer(state, is_correct=False, question_difficulty="hard")

    assert state.level == "medium"
    assert state.streak == 0
    assert points == 0
    assert state.score == 9  # no points lost, just none gained
    assert change == "down"


def test_wrong_answer_on_easy_stays_on_easy():
    state, points, change = score_answer(QuizState(streak=2), is_correct=False, question_difficulty="easy")

    assert state.level == "easy"
    assert state.streak == 0
    assert change is None


def test_highest_level_is_kept_after_dropping_down():
    state = QuizState(level="hard", highest_level="hard")

    state, points, change = score_answer(state, is_correct=False, question_difficulty="hard")

    assert state.level == "medium"
    assert state.highest_level == "hard"


# --- Purity -------------------------------------------------------------------
def test_score_answer_does_not_change_the_old_state():
    state = QuizState()

    score_answer(state, is_correct=True, question_difficulty="easy")

    assert state == QuizState()  # frozen dataclass: the original is untouched


# --- A whole quiz -------------------------------------------------------------
def test_full_quiz_walkthrough():
    """The 10-answer example from the Step 7 walkthrough, scored answer by answer."""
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
        state, _, _ = score_answer(state, is_correct, difficulty)
        assert (state.score, state.level, state.streak) == (score, level, streak), f"after answer {number}"

    assert state.score == 14
    assert state.level == "easy"  # where the player ended
    assert state.highest_level == "hard"  # the best they reached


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


# --- Best streak --------------------------------------------------------------
@pytest.mark.parametrize(
    "results, expected",
    [
        ([], 0),
        ([False, False], 0),
        ([True], 1),
        ([True, True, False, True, True, True], 3),  # the longer, later run wins
        ([True, True, True, False, True], 3),  # the longer, earlier run wins
        ([True] * 12, 12),
    ],
)
def test_longest_streak(results, expected):
    assert longest_streak(results) == expected


# --- Shuffled answers ---------------------------------------------------------
def test_option_order_is_a_shuffle_of_the_four_letters():
    assert sorted(option_order(7, 42)) == ["A", "B", "C", "D"]


def test_option_order_is_the_same_every_time_for_one_quiz():
    # So refreshing the page mid-question doesn't move the answers around.
    assert option_order(7, 42) == option_order(7, 42)


def test_option_order_changes_from_quiz_to_quiz():
    orders = {tuple(option_order(quiz_id, 42)) for quiz_id in range(1, 101)}
    assert len(orders) >= 20  # 24 orders are possible; 100 quizzes see nearly all of them


def test_the_right_answer_moves_around_between_quizzes():
    positions = {shown_letter(quiz_id, 42, "B") for quiz_id in range(1, 101)}
    assert positions == {"A", "B", "C", "D"}


@pytest.mark.parametrize("stored", list("ABCD"))
def test_shown_and_stored_letters_undo_each_other(stored):
    shown = shown_letter(3, 9, stored)
    assert stored_letter(3, 9, shown) == stored
