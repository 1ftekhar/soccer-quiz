"""Tests for the quiz endpoints: start, current question, answer, summary.

They use the seeded sample questions and a logged-in player (fixtures from
conftest.py). To answer "correctly" or "wrongly" on purpose, the tests look
up the real answer in the database, which only the server can see.

Tests about the 90-second clock use the `clock` fixture, which freezes time
and lets a test jump ahead instantly.
"""

from datetime import UTC, datetime

import pytest
from sqlalchemy import select

from app.models import Answer, League, Question, QuizSession, Team
from app.quiz_engine import shown_letter


# --- Helpers ------------------------------------------------------------------
def league_id(db):
    return db.scalar(select(League.id).where(League.name == "Premier League"))


def team_id(db, name):
    return db.scalar(select(Team.id).where(Team.name == name))


def small_liverpool_pool(db):
    """Retires all but 3 easy, 4 medium and 3 hard Liverpool questions.

    The real seed data grows over time, so tests that need a category to
    run out build their own small pool instead of relying on its size.
    """
    keep = {"easy": 3, "medium": 4, "hard": 3}
    questions = db.scalars(
        select(Question).where(Question.team_id == team_id(db, "Liverpool")).order_by(Question.id)
    ).all()
    for question in questions:
        if keep[question.difficulty] > 0:
            keep[question.difficulty] -= 1
        else:
            question.is_active = False
    db.commit()
    return team_id(db, "Liverpool")


def start(client, headers, league, team=None):
    return client.post("/quizzes", json={"league_id": league, "team_id": team}, headers=headers)


def answer(client, headers, db, quiz_id, question_id, correct=True):
    """Answers a question right or wrong, on purpose."""
    # Where the right answer is on screen in this quiz (the answers are shuffled).
    right = shown_letter(quiz_id, question_id, db.get(Question, question_id).correct_option)
    chosen = right if correct else next(letter for letter in "ABCD" if letter != right)
    return client.post(
        f"/quizzes/{quiz_id}/answer",
        json={"question_id": question_id, "chosen_option": chosen},
        headers=headers,
    )


def play(client, headers, db, results):
    """Starts a league quiz and answers following `results`, e.g. [True, False, ...].

    Returns (quiz_id, list of answer responses as JSON).
    """
    body = start(client, headers, league_id(db)).json()
    quiz_id, question = body["quiz"]["id"], body["question"]
    responses = []
    for correct in results:
        reply = answer(client, headers, db, quiz_id, question["id"], correct).json()
        responses.append(reply)
        question = reply["next_question"]
    return quiz_id, responses


# --- ① Start ------------------------------------------------------------------
def test_start_league_quiz(client, seeded, auth_headers, clock):
    response = start(client, auth_headers, league_id(seeded))

    assert response.status_code == 201
    quiz = response.json()["quiz"]
    assert quiz["mode"] == "timed"
    assert quiz["time_left_ms"] == 90_000
    assert quiz["status"] == "in_progress"
    assert quiz["current_level"] == "easy"
    assert quiz["score"] == 0
    assert quiz["questions_answered"] == 0
    assert quiz["team_id"] is None
    assert "total_questions" not in quiz  # there's no fixed number any more


def test_first_question_is_easy_and_hides_the_answer(client, seeded, auth_headers):
    question = start(client, auth_headers, league_id(seeded)).json()["question"]

    assert question["difficulty"] == "easy"
    assert set(question["options"]) == {"A", "B", "C", "D"}
    assert "correct_option" not in question
    assert "answer" not in question


def test_team_quiz_only_asks_about_that_team(client, seeded, auth_headers):
    arsenal = team_id(seeded, "Arsenal")
    body = start(client, auth_headers, league_id(seeded), arsenal).json()

    assert body["quiz"]["team_id"] == arsenal
    assert seeded.get(Question, body["question"]["id"]).team_id == arsenal


def test_league_quiz_only_asks_league_wide_questions(client, seeded, auth_headers, clock):
    """A league quiz covers the whole league, not just the clubs with their own category."""
    quiz = start(client, auth_headers, league_id(seeded)).json()
    question_id = quiz["question"]["id"]
    for _ in range(15):
        assert seeded.get(Question, question_id).team_id is None
        answer = client.post(
            f"/quizzes/{quiz['quiz']['id']}/answer",
            json={"question_id": question_id, "chosen_option": "A"},
            headers=auth_headers,
        ).json()
        if answer["next_question"] is None:
            break
        question_id = answer["next_question"]["id"]


def test_start_requires_login(client, seeded):
    response = client.post("/quizzes", json={"league_id": league_id(seeded)})

    assert response.status_code == 401


def test_start_with_unknown_league(client, seeded, auth_headers):
    response = start(client, auth_headers, league=999_999)

    assert response.status_code == 404
    assert response.json() == {"detail": "League not found"}


def test_start_with_team_from_another_league(client, seeded, auth_headers):
    other = League(name="Test Other League")
    seeded.add(other)
    seeded.flush()

    response = start(client, auth_headers, other.id, team_id(seeded, "Arsenal"))

    assert response.status_code == 404
    assert response.json() == {"detail": "Team not found in this league"}


def test_start_with_too_few_questions(client, db, auth_headers):
    tiny = League(name="Tiny League")
    db.add(tiny)
    db.flush()
    db.add(
        Question(
            text="Only question?", option_a="a", option_b="b", option_c="c", option_d="d",
            correct_option="A", league_id=tiny.id, difficulty="easy", seed_difficulty="easy",
        )
    )
    db.flush()

    response = start(client, auth_headers, tiny.id)

    assert response.status_code == 409
    assert "only 1 questions" in response.json()["detail"]


def test_a_player_can_have_several_quizzes_in_progress(client, seeded, auth_headers):
    first = start(client, auth_headers, league_id(seeded)).json()["quiz"]
    second = start(client, auth_headers, league_id(seeded)).json()["quiz"]

    assert first["id"] != second["id"]
    assert first["status"] == second["status"] == "in_progress"


# --- ② Current question -------------------------------------------------------
def test_current_question_returns_the_same_question(client, seeded, auth_headers):
    body = start(client, auth_headers, league_id(seeded)).json()

    response = client.get(f"/quizzes/{body['quiz']['id']}/question", headers=auth_headers)

    assert response.status_code == 200
    assert response.json() == body["question"]


# --- ③ Answer -----------------------------------------------------------------
def test_correct_answer(client, seeded, auth_headers):
    body = start(client, auth_headers, league_id(seeded)).json()
    quiz_id, question_id = body["quiz"]["id"], body["question"]["id"]

    response = answer(client, auth_headers, seeded, quiz_id, question_id, correct=True)

    assert response.status_code == 200
    result = response.json()
    assert result["is_correct"] is True
    assert result["points_earned"] == 1
    assert result["level_change"] is None
    assert result["quiz"]["score"] == 1
    assert result["quiz"]["streak"] == 1
    assert result["quiz"]["questions_answered"] == 1
    assert result["next_question"]["id"] != question_id
    assert "correct_option" not in result["next_question"]


def test_wrong_answer_reveals_the_correct_option(client, seeded, auth_headers):
    body = start(client, auth_headers, league_id(seeded)).json()
    question_id = body["question"]["id"]

    result = answer(client, auth_headers, seeded, body["quiz"]["id"], question_id, correct=False).json()

    assert result["is_correct"] is False
    assert result["points_earned"] == 0
    stored = seeded.get(Question, question_id).correct_option
    assert result["correct_option"] == shown_letter(body["quiz"]["id"], question_id, stored)
    assert result["quiz"]["score"] == 0


def test_answer_is_saved_with_snapshots(client, seeded, auth_headers):
    body = start(client, auth_headers, league_id(seeded)).json()
    quiz_id, question_id = body["quiz"]["id"], body["question"]["id"]

    answer(client, auth_headers, seeded, quiz_id, question_id, correct=True)

    saved = seeded.scalar(select(Answer).where(Answer.quiz_session_id == quiz_id))
    assert saved.question_id == question_id
    assert saved.is_correct is True
    assert saved.question_difficulty_at_time == "easy"
    assert saved.player_level_at_time == "easy"
    assert saved.time_taken_ms >= 0
    assert saved.user_id == seeded.get(QuizSession, quiz_id).user_id


def test_three_correct_answers_level_up_to_medium(client, seeded, auth_headers):
    _, responses = play(client, auth_headers, seeded, [True, True, True])

    last = responses[-1]
    assert last["level_change"] == "up"
    assert last["quiz"]["current_level"] == "medium"
    assert last["next_question"]["difficulty"] == "medium"


def test_wrong_answer_after_level_up_goes_back_down(client, seeded, auth_headers):
    _, responses = play(client, auth_headers, seeded, [True, True, True, False])

    last = responses[-1]
    assert last["level_change"] == "down"
    assert last["quiz"]["current_level"] == "easy"
    assert last["next_question"]["difficulty"] == "easy"


def test_answering_a_different_question_is_rejected(client, seeded, auth_headers):
    body = start(client, auth_headers, league_id(seeded)).json()
    quiz_id = body["quiz"]["id"]
    other_question = seeded.scalar(select(Question.id).where(Question.id != body["question"]["id"]))

    response = client.post(
        f"/quizzes/{quiz_id}/answer",
        json={"question_id": other_question, "chosen_option": "A"},
        headers=auth_headers,
    )

    assert response.status_code == 409
    assert response.json() == {"detail": "That is not the current question"}
    assert seeded.scalar(select(Answer).where(Answer.quiz_session_id == quiz_id)) is None


def test_answering_the_same_question_twice_is_rejected(client, seeded, auth_headers):
    body = start(client, auth_headers, league_id(seeded)).json()
    quiz_id, question_id = body["quiz"]["id"], body["question"]["id"]

    answer(client, auth_headers, seeded, quiz_id, question_id)
    second = answer(client, auth_headers, seeded, quiz_id, question_id)

    assert second.status_code == 409


def test_invalid_option_letter_is_rejected(client, seeded, auth_headers):
    body = start(client, auth_headers, league_id(seeded)).json()

    response = client.post(
        f"/quizzes/{body['quiz']['id']}/answer",
        json={"question_id": body["question"]["id"], "chosen_option": "E"},
        headers=auth_headers,
    )

    assert response.status_code == 422


# --- A whole quiz -------------------------------------------------------------
def test_quiz_goes_on_past_ten_questions(client, seeded, auth_headers):
    _, responses = play(client, auth_headers, seeded, [True] * 12)

    last = responses[-1]
    assert last["quiz"]["status"] == "in_progress"
    assert last["quiz"]["questions_answered"] == 12
    assert last["next_question"] is not None


def test_quiz_ends_early_when_a_category_runs_out_of_questions(client, seeded, auth_headers):
    # A 10-question pool: a fast player can answer them all in time.
    body = start(client, auth_headers, league_id(seeded), small_liverpool_pool(seeded)).json()
    quiz_id, question = body["quiz"]["id"], body["question"]

    for _ in range(10):
        reply = answer(client, auth_headers, seeded, quiz_id, question["id"], correct=True).json()
        question = reply["next_question"]

    assert reply["next_question"] is None
    assert reply["quiz"]["status"] == "finished"
    assert reply["quiz"]["questions_answered"] == 10
    assert reply["quiz"]["time_left_ms"] == 0  # a finished quiz has no clock


def test_no_question_is_repeated_within_a_quiz(client, seeded, auth_headers):
    quiz_id, _ = play(client, auth_headers, seeded, [True, False] * 5)

    asked = seeded.scalars(select(Answer.question_id).where(Answer.quiz_session_id == quiz_id)).all()
    assert len(asked) == 10
    assert len(set(asked)) == 10


def test_falls_back_to_nearest_level_when_a_level_runs_out(client, seeded, auth_headers):
    # A pool of 3 easy, 4 medium and 3 hard questions. A perfect run asks
    # 3 easy, 3 medium, 3 hard... and the 10th must be the last medium one.
    liverpool = small_liverpool_pool(seeded)
    body = start(client, auth_headers, league_id(seeded), liverpool).json()
    quiz_id, question = body["quiz"]["id"], body["question"]

    difficulties = []
    for _ in range(10):
        difficulties.append(question["difficulty"])
        reply = answer(client, auth_headers, seeded, quiz_id, question["id"], correct=True).json()
        question = reply["next_question"]

    assert difficulties == ["easy"] * 3 + ["medium"] * 3 + ["hard"] * 3 + ["medium"]
    assert reply["quiz"]["current_level"] == "hard"  # still a hard-level player...
    assert reply["quiz"]["score"] == 3 + 6 + 9 + 2  # ...but the last question was worth 2


# --- After the quiz is finished -----------------------------------------------
@pytest.fixture
def finished_quiz_id(client, seeded, auth_headers, clock):
    """A quiz with 8 right and 2 wrong answers, then the clock runs out."""
    quiz_id, _ = play(client, auth_headers, seeded, [True] * 8 + [False] * 2)
    clock.advance(100)  # 90 s + 8 - 2 = 96 s on the clock: well past it
    client.get(f"/quizzes/{quiz_id}", headers=auth_headers)  # the results page looks, and it finishes
    return quiz_id


def test_an_expired_quiz_refuses_answers_even_for_the_wrong_question(client, seeded, auth_headers, clock):
    quiz_id, _ = play(client, auth_headers, seeded, [True])
    clock.advance(100)

    response = client.post(
        f"/quizzes/{quiz_id}/answer",
        json={"question_id": seeded.scalar(select(Question.id)), "chosen_option": "A"},
        headers=auth_headers,
    )

    assert response.status_code == 409
    assert response.json() == {"detail": "Time is up"}


def test_cannot_answer_a_finished_quiz(client, seeded, auth_headers, finished_quiz_id):
    question_id = seeded.scalar(select(Question.id))
    response = client.post(
        f"/quizzes/{finished_quiz_id}/answer",
        json={"question_id": question_id, "chosen_option": "A"},
        headers=auth_headers,
    )

    assert response.status_code == 409
    assert response.json() == {"detail": "This quiz is already finished"}


def test_finished_quiz_has_no_current_question(client, auth_headers, finished_quiz_id):
    response = client.get(f"/quizzes/{finished_quiz_id}/question", headers=auth_headers)

    assert response.status_code == 409


# --- ⑤ Summary ----------------------------------------------------------------
def test_summary_of_a_finished_quiz(client, auth_headers, finished_quiz_id):
    response = client.get(f"/quizzes/{finished_quiz_id}", headers=auth_headers)

    assert response.status_code == 200
    summary = response.json()
    assert summary["status"] == "finished"
    assert summary["correct_answers"] == 8
    assert summary["best_streak"] == 8
    assert summary["questions_answered"] == 10
    # 8 right: easy x3 (3), medium x3 (6), hard x2 (6) = 15; then 2 wrong (hard -> medium -> easy)
    assert summary["score"] == 15
    assert summary["highest_level"] == "hard"
    assert summary["current_level"] == "easy"


def test_summary_best_streak_is_the_longest_run_of_right_answers(client, seeded, auth_headers):
    quiz_id, _ = play(client, auth_headers, seeded, [True, True, False, True, True, True, False, True])

    summary = client.get(f"/quizzes/{quiz_id}", headers=auth_headers).json()

    assert summary["best_streak"] == 3
    assert summary["correct_answers"] == 6


# --- The clock ----------------------------------------------------------------
START_TIME = datetime(2026, 12, 14, 12, 0, 0, tzinfo=UTC)  # when `clock` starts


@pytest.fixture
def timed(client, seeded, auth_headers, clock):
    """Starts a quiz at the clock's start time; returns (quiz_id, first question)."""
    body = start(client, auth_headers, league_id(seeded)).json()
    return body["quiz"]["id"], body["question"]


def test_the_clock_counts_down(client, auth_headers, clock, timed):
    quiz_id, _ = timed

    clock.advance(30)
    summary = client.get(f"/quizzes/{quiz_id}", headers=auth_headers).json()

    assert summary["status"] == "in_progress"
    assert summary["time_left_ms"] == 60_000


def test_a_right_answer_adds_a_second(client, seeded, auth_headers, clock, timed):
    quiz_id, question = timed

    clock.advance(10)
    result = answer(client, auth_headers, seeded, quiz_id, question["id"], correct=True).json()

    assert result["seconds_change"] == 1
    assert result["quiz"]["time_left_ms"] == 81_000  # 80 left, +1


def test_a_wrong_answer_takes_a_second_away(client, seeded, auth_headers, clock, timed):
    quiz_id, question = timed

    clock.advance(10)
    result = answer(client, auth_headers, seeded, quiz_id, question["id"], correct=False).json()

    assert result["seconds_change"] == -1
    assert result["quiz"]["time_left_ms"] == 79_000  # 80 left, -1


def test_the_deadline_is_stored_on_the_server(client, seeded, auth_headers, clock, timed):
    quiz_id, question = timed

    answer(client, auth_headers, seeded, quiz_id, question["id"], correct=True)

    deadline = seeded.get(QuizSession, quiz_id).deadline_at
    assert deadline == START_TIME.replace(minute=1, second=31)  # 12:01:30, +1 second


def test_a_wrong_answer_with_under_a_second_left_ends_the_quiz(client, seeded, auth_headers, clock, timed):
    quiz_id, question = timed

    clock.advance(89.5)
    result = answer(client, auth_headers, seeded, quiz_id, question["id"], correct=False).json()

    assert result["quiz"]["status"] == "finished"
    assert result["next_question"] is None
    assert result["quiz"]["finished_at"] == "2026-12-14T12:01:29.500000Z"  # the moment it ended


def test_an_answer_just_after_the_deadline_counts_but_ends_the_quiz(client, seeded, auth_headers, clock, timed):
    # Sent in time, but delayed by the network: within the 1-second grace period.
    quiz_id, question = timed

    clock.advance(90.4)
    response = answer(client, auth_headers, seeded, quiz_id, question["id"], correct=True)

    assert response.status_code == 200
    result = response.json()
    assert result["points_earned"] == 1  # it counts...
    assert result["seconds_change"] == 0  # ...earns no extra time...
    assert result["quiz"]["status"] == "finished"  # ...and the whistle has gone
    assert result["quiz"]["finished_at"] == "2026-12-14T12:01:30Z"


def test_an_answer_after_the_grace_period_is_refused(client, seeded, auth_headers, clock, timed):
    quiz_id, question = timed

    clock.advance(91)
    response = answer(client, auth_headers, seeded, quiz_id, question["id"], correct=True)

    assert response.status_code == 409
    assert response.json() == {"detail": "Time is up"}
    quiz = seeded.get(QuizSession, quiz_id)
    assert quiz.status == "finished"
    assert quiz.score == 0  # the late answer earned nothing...
    assert seeded.scalar(select(Answer).where(Answer.quiz_session_id == quiz_id)) is None  # ...and wasn't saved


def test_an_abandoned_quiz_is_finished_when_next_looked_at(client, auth_headers, clock, timed):
    # The player closed the tab: no answer ever arrives to end the quiz.
    quiz_id, _ = timed

    clock.advance(600)
    summary = client.get(f"/quizzes/{quiz_id}", headers=auth_headers).json()

    assert summary["status"] == "finished"
    assert summary["time_left_ms"] == 0
    assert summary["finished_at"] == "2026-12-14T12:01:30Z"  # at the deadline, not when we looked


def test_no_current_question_once_time_is_up(client, auth_headers, clock, timed):
    quiz_id, _ = timed

    clock.advance(90)
    response = client.get(f"/quizzes/{quiz_id}/question", headers=auth_headers)

    assert response.status_code == 409
    assert response.json() == {"detail": "This quiz is already finished"}


# --- Privacy: other players' quizzes ------------------------------------------
@pytest.mark.parametrize(
    "method, path",
    [
        ("get", "/quizzes/{id}"),
        ("get", "/quizzes/{id}/question"),
        ("post", "/quizzes/{id}/answer"),
    ],
)
def test_cannot_see_or_play_someone_elses_quiz(client, seeded, login_as, method, path):
    owner = login_as("owner")
    body = start(client, owner, league_id(seeded)).json()
    quiz_id, question_id = body["quiz"]["id"], body["question"]["id"]

    intruder = login_as("intruder")
    response = client.request(
        method,
        path.format(id=quiz_id),
        headers=intruder,
        json={"question_id": question_id, "chosen_option": "A"} if method == "post" else None,
    )

    # 404, not 403: the intruder can't even tell that this quiz exists.
    assert response.status_code == 404
    assert response.json() == {"detail": "Quiz not found"}


def test_unknown_quiz_is_not_found(client, auth_headers):
    assert client.get("/quizzes/999999", headers=auth_headers).status_code == 404


# --- Shuffled answers ---------------------------------------------------------
def test_the_shown_answers_are_the_questions_own_answers_reordered(client, seeded, auth_headers):
    body = start(client, auth_headers, league_id(seeded)).json()
    shown = body["question"]["options"]
    question = seeded.get(Question, body["question"]["id"])

    assert sorted(shown.values()) == sorted([question.option_a, question.option_b, question.option_c, question.option_d])
    assert list(shown) == ["A", "B", "C", "D"]


def test_a_refresh_shows_the_answers_in_the_same_order(client, seeded, auth_headers):
    body = start(client, auth_headers, league_id(seeded)).json()

    again = client.get(f"/quizzes/{body['quiz']['id']}/question", headers=auth_headers).json()

    assert again["options"] == body["question"]["options"]


def test_tapping_the_right_answer_where_it_is_shown_counts_and_saves_the_stored_letter(client, seeded, auth_headers):
    body = start(client, auth_headers, league_id(seeded)).json()
    quiz_id, question_id = body["quiz"]["id"], body["question"]["id"]
    question = seeded.get(Question, question_id)
    right_text = getattr(question, f"option_{question.correct_option.lower()}")
    tapped = next(letter for letter, text in body["question"]["options"].items() if text == right_text)

    result = client.post(
        f"/quizzes/{quiz_id}/answer", json={"question_id": question_id, "chosen_option": tapped}, headers=auth_headers
    ).json()

    assert result["is_correct"] is True
    assert result["correct_option"] == tapped  # revealed as it's shown on screen
    saved = seeded.scalar(select(Answer).where(Answer.quiz_session_id == quiz_id))
    assert saved.chosen_option == question.correct_option  # stored letter, for stats
