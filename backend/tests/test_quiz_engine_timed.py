"""Unit tests for the timed-mode rules.

No real clock: every test picks its own "now", so a 90-second game is
tested in microseconds and the results never depend on how fast the
computer is.
"""

from datetime import UTC, datetime, timedelta

import pytest

from app.quiz_engine import (
    GRACE,
    START_SECONDS,
    QuizState,
    TimeUpError,
    accepts_answers,
    apply_timed_answer,
    first_deadline,
    is_time_up,
    time_left_ms,
)

START = datetime(2026, 12, 14, 12, 0, 0, tzinfo=UTC)
DEADLINE = START + timedelta(seconds=START_SECONDS)  # 12:01:30


def at(seconds: float) -> datetime:
    """The moment `seconds` after the quiz started."""
    return START + timedelta(seconds=seconds)


# --- The clock ----------------------------------------------------------------
def test_a_timed_quiz_starts_with_90_seconds():
    assert START_SECONDS == 90
    assert first_deadline(START) == DEADLINE
    assert time_left_ms(DEADLINE, now=START) == 90_000


def test_time_left_counts_down_and_never_goes_negative():
    assert time_left_ms(DEADLINE, now=at(30)) == 60_000
    assert time_left_ms(DEADLINE, now=at(89.25)) == 750
    assert time_left_ms(DEADLINE, now=at(90)) == 0
    assert time_left_ms(DEADLINE, now=at(200)) == 0


def test_time_is_up_exactly_at_the_deadline():
    assert is_time_up(DEADLINE, now=at(89.999)) is False
    assert is_time_up(DEADLINE, now=at(90)) is True


def test_answers_are_accepted_until_the_grace_period_ends():
    assert GRACE == timedelta(seconds=1)
    assert accepts_answers(DEADLINE, now=at(90.5)) is True
    assert accepts_answers(DEADLINE, now=at(91)) is False


# --- Right and wrong answers move the clock -----------------------------------
def test_correct_answer_adds_a_second_and_scores_as_usual():
    outcome = apply_timed_answer(QuizState(), True, "easy", DEADLINE, answered_at=at(10))

    assert outcome.deadline == DEADLINE + timedelta(seconds=1)
    assert outcome.seconds_change == 1
    assert outcome.points_earned == 1
    assert outcome.state.score == 1
    assert outcome.state.streak == 1
    assert outcome.finished is False


def test_wrong_answer_takes_a_second_away_and_scores_as_usual():
    state = QuizState(level="medium", highest_level="medium", streak=2, score=5)

    outcome = apply_timed_answer(state, False, "medium", DEADLINE, answered_at=at(10))

    assert outcome.deadline == DEADLINE - timedelta(seconds=1)
    assert outcome.seconds_change == -1
    assert outcome.points_earned == 0
    assert outcome.state.score == 5
    assert outcome.state.level == "easy"  # same level-down rule as classic mode
    assert outcome.level_change == "down"
    assert outcome.finished is False


def test_three_right_in_a_row_still_levels_up():
    outcome = apply_timed_answer(QuizState(streak=2), True, "easy", DEADLINE, answered_at=at(10))

    assert outcome.state.level == "medium"
    assert outcome.level_change == "up"


def test_there_is_no_question_limit():
    # Classic mode stops at 10; timed mode keeps going while there's time.
    state = QuizState(questions_answered=10)

    outcome = apply_timed_answer(state, True, "easy", DEADLINE, answered_at=at(30))

    assert outcome.state.questions_answered == 11
    assert outcome.finished is False


# --- Running out of time ------------------------------------------------------
def test_a_wrong_answer_with_under_a_second_left_ends_the_quiz():
    # 0.5 s left, minus 1 s = no time left.
    outcome = apply_timed_answer(QuizState(), False, "easy", DEADLINE, answered_at=at(89.5))

    assert outcome.finished is True
    assert time_left_ms(outcome.deadline, now=at(89.5)) == 0


def test_a_right_answer_with_little_time_left_keeps_the_quiz_going():
    outcome = apply_timed_answer(QuizState(), True, "easy", DEADLINE, answered_at=at(89.5))

    assert outcome.finished is False
    assert time_left_ms(outcome.deadline, now=at(89.5)) == 1_500


def test_an_answer_in_the_grace_period_counts_but_ends_the_quiz():
    outcome = apply_timed_answer(QuizState(), True, "easy", DEADLINE, answered_at=at(90.4))

    assert outcome.points_earned == 1  # it counts...
    assert outcome.finished is True  # ...but the final whistle has gone
    assert outcome.deadline == DEADLINE  # and it earns no extra time
    assert outcome.seconds_change == 0


def test_an_answer_after_the_grace_period_is_rejected():
    with pytest.raises(TimeUpError, match="Time is up"):
        apply_timed_answer(QuizState(), True, "easy", DEADLINE, answered_at=at(91))


# --- A whole timed game -------------------------------------------------------
def test_timed_game_walkthrough():
    """Answers at chosen moments; the clock and score must match by hand."""
    # (seconds after start, correct?, difficulty, expected seconds left after, score)
    script = [
        (5, True, "easy", 86, 1),  # 85 left, +1
        (12, True, "easy", 80, 2),  # 79 left, +1
        (20, True, "easy", 73, 3),  # 72 left, +1 (and levels up to medium)
        (30, False, "medium", 62, 3),  # 63 left, -1 (and drops to easy)
        (40, True, "easy", 53, 4),  # 52 left, +1
    ]

    state, deadline = QuizState(), first_deadline(START)
    for seconds, is_correct, difficulty, left, score in script:
        outcome = apply_timed_answer(state, is_correct, difficulty, deadline, answered_at=at(seconds))
        state, deadline = outcome.state, outcome.deadline
        assert time_left_ms(deadline, now=at(seconds)) == left * 1000, f"at {seconds}s"
        assert state.score == score, f"at {seconds}s"

    assert deadline == DEADLINE + timedelta(seconds=3)  # 4 right (+4), 1 wrong (-1)
    assert state.highest_level == "medium"


def test_apply_timed_answer_does_not_change_the_old_state():
    state = QuizState()

    apply_timed_answer(state, True, "easy", DEADLINE, answered_at=at(1))

    assert state == QuizState()
