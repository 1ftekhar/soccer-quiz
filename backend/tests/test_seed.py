"""Tests for the seed data and the seed script.

These run against the test database only; your development data isn't touched.
"""

import re
from collections import Counter
from types import SimpleNamespace

import pytest
from sqlalchemy import func, select

from app.models import League, Question, Team
from app.quiz_engine import MIN_QUESTIONS_TO_PLAY
from scripts.seed import check_question, seed
from scripts.seed_data import ALL_QUESTIONS, LEAGUES

ALL_TEAMS = [team for data in LEAGUES for team in data.TEAMS]


def league_id(data):
    return data.LEAGUE["name"]


# --- The data itself ----------------------------------------------------------
@pytest.mark.parametrize("data", LEAGUES, ids=league_id)
def test_every_question_is_well_formed(data):
    team_names = [team["name"] for team in data.TEAMS]
    for item in data.QUESTIONS:
        check_question(item, team_names)  # raises ValueError if anything is wrong


def test_question_texts_are_unique_across_every_league():
    texts = [item["text"] for item in ALL_QUESTIONS]
    assert len(texts) == len(set(texts))


def test_the_five_leagues_in_order():
    assert [data.LEAGUE["name"] for data in LEAGUES] == [
        "Premier League", "La Liga", "Bundesliga", "Serie A", "Ligue 1",
    ]
    assert [data.LEAGUE["position"] for data in LEAGUES] == [1, 2, 3, 4, 5]
    # Each league's on-screen tag: a unique 3-letter code and two different colours.
    codes = [data.LEAGUE["short_name"] for data in LEAGUES]
    assert codes == ["ENG", "ESP", "GER", "ITA", "FRA"]
    for data in LEAGUES:
        assert re.fullmatch(r"#[0-9A-F]{6}", data.LEAGUE["colour"])
        assert re.fullmatch(r"#[0-9A-F]{6}", data.LEAGUE["secondary_colour"])
        assert data.LEAGUE["colour"] != data.LEAGUE["secondary_colour"]


def test_the_eighteen_clubs():
    assert len(ALL_TEAMS) == 18
    names = [team["name"] for team in ALL_TEAMS]
    assert len(names) == len(set(names))


@pytest.mark.parametrize("team", ALL_TEAMS, ids=lambda team: team["name"])
def test_every_club_has_a_badge(team):
    assert re.fullmatch(r"[A-Z]{2,4}", team["short_name"])
    assert re.fullmatch(r"#[0-9A-F]{6}", team["colour"])
    assert re.fullmatch(r"#[0-9A-F]{6}", team["secondary_colour"])
    assert team["secondary_colour"] != team["colour"]


@pytest.mark.parametrize("data", LEAGUES, ids=league_id)
def test_each_club_has_no_questions_yet_or_a_full_set(data):
    # "Coming soon" (none yet) is fine. A club with some questions needs
    # enough to play, at all three levels: that catches a half-finished batch.
    for team in [None, *(team["name"] for team in data.TEAMS)]:
        items = [item for item in data.QUESTIONS if item["team"] == team]
        if not items:
            continue
        label = team or f"{data.LEAGUE['name']} (league-wide)"
        if team is not None:
            assert len(items) >= MIN_QUESTIONS_TO_PLAY, f"{label} has only {len(items)} questions"
        levels = {item["difficulty"] for item in items}
        assert levels == {"easy", "medium", "hard"}, f"{label} is missing a level"


def test_correct_answers_are_spread_across_positions():
    positions = Counter(item["options"].index(item["answer"]) for item in ALL_QUESTIONS)
    # Each of the 4 positions should be used for at least 15% of answers.
    assert all(positions[i] >= len(ALL_QUESTIONS) * 0.15 for i in range(4)), positions


def test_check_question_rejects_an_answer_that_is_not_an_option():
    bad = {
        "team": None,
        "difficulty": "easy",
        "text": "Broken?",
        "options": ["a", "b", "c", "d"],
        "answer": "e",
    }
    with pytest.raises(ValueError, match="not one of the options"):
        check_question(bad, team_names=[])


def test_check_question_rejects_a_club_from_another_league():
    item = {
        "team": "Real Madrid",
        "difficulty": "easy",
        "text": "Wrong file?",
        "options": ["a", "b", "c", "d"],
        "answer": "a",
    }
    with pytest.raises(ValueError, match="Unknown team"):
        check_question(item, team_names=["Arsenal", "Chelsea"])


# --- The seed script ----------------------------------------------------------
def test_seed_creates_leagues_teams_and_questions(db):
    result = seed(db)

    assert result.added == len(ALL_QUESTIONS)
    assert db.scalar(select(func.count()).select_from(League)) == 5
    assert sorted(db.scalars(select(Team.name))) == sorted(team["name"] for team in ALL_TEAMS)
    assert db.scalar(select(func.count()).select_from(Question)) == len(ALL_QUESTIONS)


def test_seed_stores_league_and_club_details(db):
    seed(db)

    la_liga = db.scalar(select(League).where(League.name == "La Liga"))
    assert (la_liga.country, la_liga.position) == ("Spain", 2)
    assert (la_liga.short_name, la_liga.colour, la_liga.secondary_colour) == ("ESP", "#AA151B", "#F1BF00")
    psg = db.scalar(select(Team).where(Team.name == "Paris Saint-Germain"))
    assert (psg.short_name, psg.colour, psg.league.name) == ("PSG", "#004170", "Ligue 1")
    assert psg.secondary_colour == "#DA291C"


def test_seed_updates_details_that_changed(db):
    seed(db)
    arsenal = db.scalar(select(Team).where(Team.name == "Arsenal"))
    arsenal.colour = "#123456"  # pretend an older seed stored a different colour
    db.flush()

    seed(db)

    assert arsenal.colour == "#EF0107"


def test_a_bad_question_stops_the_seed_before_anything_is_written(db):
    broken = SimpleNamespace(
        LEAGUE={"name": "Broken League", "country": "Nowhere", "position": 9, "short_name": "BRK", "colour": "#111111", "secondary_colour": "#222222"},
        TEAMS=[],
        QUESTIONS=[{"team": None, "difficulty": "impossible", "text": "?", "options": ["a", "b", "c", "d"], "answer": "a"}],
    )

    with pytest.raises(ValueError, match="Unknown difficulty"):
        seed(db, leagues=[*LEAGUES, broken])

    assert db.scalar(select(func.count()).select_from(League)) == 0


def test_seed_stores_the_right_answer_letter(db):
    seed(db)

    question = db.scalar(select(Question).where(Question.text.like("Which club are Arsenal's north London%")))
    # Options are Chelsea, Fulham, West Ham United, Tottenham Hotspur -> D
    assert question.correct_option == "D"
    assert question.option_d == "Tottenham Hotspur"
    assert question.seed_difficulty == question.difficulty == "easy"


def test_seed_is_safe_to_run_twice(db):
    seed(db)
    second = seed(db)

    assert (second.added, second.updated, second.retired) == (0, 0, 0)
    assert db.scalar(select(func.count()).select_from(Question)) == len(ALL_QUESTIONS)
    assert db.scalar(select(func.count()).select_from(Team)) == len(ALL_TEAMS)


def test_seed_updates_a_question_whose_file_changed(db):
    seed(db)
    question = db.scalar(select(Question).where(Question.text.like("Which club are Arsenal's north London%")))
    question.difficulty = question.seed_difficulty = "hard"  # pretend the file used to say hard
    question.option_a = "Leyton Orient"
    db.flush()

    result = seed(db)

    assert result.updated == 1
    assert (question.difficulty, question.seed_difficulty, question.option_a) == ("easy", "easy", "Chelsea")


def test_seed_retires_a_question_removed_from_its_file_but_keeps_it(db):
    seed(db)
    league = db.scalar(select(League).where(League.name == "Premier League"))
    old = Question(
        text="An old question that was taken out of the file?",
        option_a="a", option_b="b", option_c="c", option_d="d", correct_option="A",
        league_id=league.id, team_id=None, difficulty="hard", seed_difficulty="hard",
    )
    db.add(old)
    db.flush()

    result = seed(db)

    assert result.retired == 1
    assert old.is_active is False
    assert db.get(Question, old.id) is not None  # still there, for its answer history


def test_seed_brings_back_a_retired_question_that_is_in_a_file_again(db):
    seed(db)
    question = db.scalar(select(Question).where(Question.text.like("Which club are Arsenal's north London%")))
    question.is_active = False
    db.flush()

    result = seed(db)

    assert question.is_active is True
    assert result.updated == 1
