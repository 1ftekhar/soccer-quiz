"""Tests for the seed data and the seed script.

These run against the test database only; your development data isn't touched.
"""

from collections import Counter

import pytest
from sqlalchemy import func, select

from app.models import League, Question, Team
from scripts.seed import check_question, seed
from scripts.seed_data import QUESTIONS, TEAMS


# --- The data itself ----------------------------------------------------------
@pytest.mark.parametrize("item", QUESTIONS, ids=lambda item: item["text"][:50])
def test_every_question_is_well_formed(item):
    check_question(item)  # raises ValueError if anything is wrong


def test_question_texts_are_unique():
    texts = [item["text"] for item in QUESTIONS]
    assert len(texts) == len(set(texts))


def test_every_category_has_enough_questions_for_a_full_quiz():
    per_team = Counter(item["team"] for item in QUESTIONS)
    for team in TEAMS:
        assert per_team[team] >= 10, f"{team} has only {per_team[team]} questions"
    # League-wide quizzes can use every question, so they always have enough.


def test_every_category_has_all_three_difficulties():
    for team in [None, *TEAMS]:
        levels = {item["difficulty"] for item in QUESTIONS if item["team"] == team}
        assert levels == {"easy", "medium", "hard"}, f"{team or 'League-wide'} is missing a level"


def test_correct_answers_are_spread_across_positions():
    positions = Counter(item["options"].index(item["answer"]) for item in QUESTIONS)
    # Each of the 4 positions should be used for at least 15% of answers.
    assert all(positions[i] >= len(QUESTIONS) * 0.15 for i in range(4)), positions


def test_check_question_rejects_an_answer_that_is_not_an_option():
    bad = {
        "team": None,
        "difficulty": "easy",
        "text": "Broken?",
        "options": ["a", "b", "c", "d"],
        "answer": "e",
    }
    with pytest.raises(ValueError, match="not one of the options"):
        check_question(bad)


# --- The seed script ----------------------------------------------------------
def test_seed_creates_league_teams_and_questions(db):
    added = seed(db)

    assert added == len(QUESTIONS)
    assert db.scalar(select(func.count()).select_from(League)) == 1
    assert sorted(db.scalars(select(Team.name))) == sorted(TEAMS)
    assert db.scalar(select(func.count()).select_from(Question)) == len(QUESTIONS)


def test_seed_stores_the_right_answer_letter(db):
    seed(db)

    question = db.scalar(select(Question).where(Question.text.like("Which club are Arsenal's north London%")))
    # Options are Chelsea, Fulham, West Ham United, Tottenham Hotspur -> D
    assert question.correct_option == "D"
    assert question.option_d == "Tottenham Hotspur"
    assert question.seed_difficulty == question.difficulty == "easy"


def test_seed_is_safe_to_run_twice(db):
    seed(db)
    added_second_time = seed(db)

    assert added_second_time == 0
    assert db.scalar(select(func.count()).select_from(Question)) == len(QUESTIONS)
    assert db.scalar(select(func.count()).select_from(Team)) == len(TEAMS)
