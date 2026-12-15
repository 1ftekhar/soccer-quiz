# ⚽ Soccer Quiz

[![Tests](https://github.com/1ftekhar/soccer-quiz/actions/workflows/tests.yml/badge.svg)](https://github.com/1ftekhar/soccer-quiz/actions/workflows/tests.yml)

A full-stack web app for testing your Premier League knowledge. The questions adapt to how
well you're doing: get three right in a row and they get harder; get one wrong and they get
easier.

**Features**
- Sign up and log in (Argon2-hashed passwords, JWT tokens)
- Pick a category: the whole Premier League, or one club
- **Adaptive difficulty** across easy, medium and hard, with points to match
- 10-question quizzes with instant feedback, then a results screen
- A leaderboard of each player's best score, filterable by category
- Every answer is logged, so question difficulty can be recalibrated automatically later

## Tech stack

| Part      | Technology                                       |
|-----------|--------------------------------------------------|
| Frontend  | React 19 (Vite), React Router, Tailwind CSS      |
| Backend   | Python 3.15, FastAPI, SQLAlchemy 2.0, Alembic    |
| Database  | PostgreSQL 17 (in Docker)                        |
| Auth      | Argon2 (pwdlib), JWT (PyJWT)                     |
| Tests     | pytest: 167 tests against a real PostgreSQL test database |

## Architecture

```mermaid
flowchart LR
    Browser["React app<br/>(Vite dev server :5173)"] -- "/api/* (proxied)" --> API["FastAPI<br/>(uvicorn :8000)"]
    API -- "SQLAlchemy" --> DB[("PostgreSQL 17<br/>(Docker :5432)")]
    API -.-> Engine["quiz_engine.py<br/>pure rule functions"]
```

- **The React app** only displays things. It never decides whether an answer is right or
  what the score is.
- **The FastAPI backend** owns all the rules and all the state. The quiz rules sit in one
  file of pure functions ([`quiz_engine.py`](backend/app/quiz_engine.py)), separate from the
  web and database code.
- **PostgreSQL** runs in Docker. The schema is managed with Alembic migrations.

## Getting started

### Prerequisites
- [Python 3.15](https://www.python.org/downloads/)
- [Node.js LTS](https://nodejs.org/)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/)

### 1. Settings and database
From the project root:
```bash
cp .env.example .env
python3.15 -c "import secrets; print(secrets.token_hex(32))"   # paste this into JWT_SECRET_KEY in .env
docker compose up -d
docker compose ps    # wait until the database shows "healthy"
```

### 2. Backend
In a terminal:
```bash
cd backend
python3.15 -m venv .venv              # first time only
source .venv/bin/activate
pip install -r requirements-dev.txt   # first time only (the app's packages plus test tools)
alembic upgrade head                  # create or update the tables
python -m scripts.seed                # load the 50 sample questions (safe to re-run)
uvicorn app.main:app --reload
```
- Health check: http://localhost:8000/health
- Interactive API docs: http://localhost:8000/docs

### 3. Frontend
In a second terminal:
```bash
cd frontend
npm install        # first time only
npm run dev
```
Open **http://localhost:5173**, sign up, and play.

The frontend calls the API through Vite's **dev proxy**: a request to `/api/leaderboard` is
forwarded to `http://localhost:8000/leaderboard`. The browser talks to only one origin, so the
backend needs no CORS settings in development.

### 4. Tests
With the database running and the virtual environment active, from `backend/`:
```bash
pytest
```

## How it works

### Quiz rules
- Everyone starts on **easy**. A quiz is **10 questions**.
- **3 correct answers in a row** move you up a level: easy → medium → hard.
- A **wrong answer** moves you down a level (never below easy) and resets your streak.
- Points for a correct answer: **easy 1, medium 2, hard 3**. The maximum score is 21.
- If a category runs out of questions at your level, the next one comes from the nearest
  level (the easier one first, if two are equally near), and scores that question's points.
- At the end you see your score, the number correct, and the **highest level** you reached.

### The quiz flow
```mermaid
sequenceDiagram
    participant B as Browser
    participant A as API
    participant D as Database
    B->>A: POST /quizzes {league_id, team_id?}
    A->>D: create quiz_session (level easy), pick a question
    A-->>B: quiz + first question (no answer included)
    loop 10 questions
        B->>A: POST /quizzes/{id}/answer {question_id, chosen_option}
        A->>D: lock the quiz row, save the answer, apply the rules, pick the next question
        A-->>B: right/wrong, correct option, points, level change, next question
    end
    B->>A: GET /quizzes/{id}
    A-->>B: final score, correct answers, highest level
```

**The server is the referee.** The quiz state (level, streak, score, current question) lives
in the `quiz_sessions` table, not in the browser:
- questions are sent **without** the correct answer, which is revealed only after answering;
- the score is calculated only on the server;
- an answer must be for the **current** question (otherwise `409`), so a question can't be
  skipped or re-answered, and a double-click can't answer it twice (the quiz row is locked
  with `SELECT … FOR UPDATE` while an answer is processed);
- the time taken is measured by the server, from when the question was sent;
- someone else's quiz returns `404`, so its existence isn't revealed.

Each answer is processed in **one database transaction**: the saved answer, the new state
and the next question are stored together, or not at all. Because the server remembers
where you are, **refreshing the page mid-quiz carries on where you left off**
(`GET /quizzes/{id}/question`).

### Authentication
**Passwords** are hashed with **Argon2** before they're stored. Argon2 is deliberately slow
and salted, so a stolen database doesn't reveal passwords, and identical passwords get
different hashes. Logging in as an unknown user still runs a hash check, so response times
don't reveal which usernames exist.

**Tokens** are **JWTs** (JSON Web Tokens), in three parts: `header.payload.signature`.
- The payload says who the user is (`sub`) and when the token expires (`exp`, 60 minutes).
- The signature is made with a secret key that only the server knows (`JWT_SECRET_KEY`).

The payload is readable by anyone (it's base64-encoded, not encrypted), but it can't be
*changed* without breaking the signature. So the server can trust a token without a database
lookup: it checks the signature and the expiry. The client sends the token on every request
as `Authorization: Bearer <token>`.

In the frontend, [`AuthContext.jsx`](frontend/src/AuthContext.jsx) shares the logged-in user
with every page. Pages that need a login are wrapped in
[`ProtectedRoute`](frontend/src/components/ProtectedRoute.jsx), which sends logged-out
visitors to `/login` and brings them back afterwards. If the server ever rejects a token
(expired or tampered with), [`api.js`](frontend/src/api.js) clears it and logs the user out.

### Leaderboard
The leaderboard shows each player's **best** finished quiz, so one player can't fill the
board. This uses a SQL **window function**:

```sql
row_number() OVER (PARTITION BY user_id ORDER BY score DESC, finished_at ASC)
```

This numbers each player's quizzes from best to worst; only the rows numbered 1 are kept. On
a tie, whoever reached the score first ranks higher. In the frontend the category filter is
stored in the URL (`/leaderboard?team_id=2`), so filtered views can be shared, bookmarked and
reached with the Back button.

## API reference

🔒 = needs `Authorization: Bearer <token>`. The full interactive docs are at `/docs`.

| Method | Path | Description |
|---|---|---|
| GET | `/health` | The API and the database are up (`503` if the database is down) |
| POST | `/auth/register` | `{"username", "password"}` → create an account (`409` if the name is taken) |
| POST | `/auth/login` | form fields `username`, `password` → `{"access_token", "token_type"}` |
| GET | `/auth/me` 🔒 | The logged-in user |
| GET | `/categories` | Leagues with their teams, for the category picker |
| POST | `/quizzes` 🔒 | `{"league_id", "team_id"?}` → a new quiz plus its first question |
| GET | `/quizzes/{id}/question` 🔒 | The current question (for a page refresh) |
| POST | `/quizzes/{id}/answer` 🔒 | `{"question_id", "chosen_option": "A"–"D"}` → result, new state, next question |
| GET | `/quizzes/{id}` 🔒 | The quiz's state and results, including the number correct |
| GET | `/leaderboard` | `?limit=` (1–100, default 10), `?league_id=` (whole-league quizzes), `?team_id=` |

## Database schema

| Table           | What it stores |
|-----------------|----------------|
| `users`         | Accounts: username and password **hash** (never the password itself) |
| `leagues`       | Competitions (Premier League in v1) |
| `teams`         | Clubs, each belonging to a league |
| `questions`     | Question text, 4 options, the correct option, team (empty = league-wide), current `difficulty`, original `seed_difficulty`, `is_active` |
| `quiz_sessions` | One quiz attempt: category, current and highest level, streak, score, progress, current question, status |
| `answers`       | Every answer: chosen option, right or wrong, the question's difficulty and the player's level **at that moment**, and the time taken |

Rules are enforced by the database itself as well as by the code: CHECK constraints
(for example, difficulty must be easy, medium or hard, and the score can't be negative),
foreign keys, and a unique constraint so a quiz can't record the same question twice.

**Built for difficulty recalibration.** `answers` records the difficulty *at the time of
answering*, and `questions` keeps the original `seed_difficulty`. So a question's difficulty
can be changed later without making older answers misleading, and without losing where it
started. See [Future work](#future-work).

### Changing the schema
1. Edit [`backend/app/models.py`](backend/app/models.py).
2. Generate a migration: `alembic revision --autogenerate -m "describe the change"`
3. **Read the generated file** in `backend/alembic/versions/` and fix anything wrong.
4. Apply it: `alembic upgrade head`

A test (`test_migrations_match_the_models`) fails if the models and migrations ever disagree.

## Testing

167 tests, run against a real PostgreSQL database (`soccer_quiz_test`), not a mock or SQLite:
- **The test database is built with the real Alembic migrations,** so the migrations are
  tested too.
- **Each test runs inside a transaction that's rolled back afterwards,** so tests are fast
  and can't affect each other.
- **Coverage:**
  - the quiz rules as pure unit tests, including a scripted 10-question walkthrough and a
    perfect score;
  - every endpoint, including the error cases;
  - cheating attempts: answering the wrong question, answering after the quiz is finished,
    and reading another user's quiz;
  - a query-count test that catches N+1 queries;
  - every seed question's data.

**Continuous integration:** [`.github/workflows/tests.yml`](.github/workflows/tests.yml)
runs the whole suite on GitHub Actions for every push and pull request. Each run starts a
fresh PostgreSQL 17, installs Python 3.15 and the pinned requirements, creates the test
database with the same SQL file Docker uses locally, and runs `pytest`.

## Design decisions

| Decision | Why | Tradeoff |
|---|---|---|
| **Quiz state on the server** | The client can't fake a score, skip questions or see answers early | More API calls and more DB writes than a client-side quiz |
| **Quiz rules as pure functions** | Easy to read and unit-test without a database | The DB code must translate to and from `QuizState` |
| **JWT in `localStorage`** | Simple; works with a separate API and with Swagger's Authorize button | Any script on the page can read it, so an XSS bug could steal it. An **HttpOnly cookie** is safer from XSS but brings CSRF protection and cookie configuration. Mitigated here by React escaping rendered text, and by 60-minute tokens |
| **Strings plus CHECK constraints, not Postgres ENUMs** | Easy to change with Alembic later | Allowed values are listed in both the model and the database |
| **Row lock (`SELECT … FOR UPDATE`) when answering** | Two simultaneous requests can't both answer the same question | A tiny wait for the second request |
| **Real Postgres in tests** | Tests run the same SQL as production (window functions, locks) | Tests need Docker running |
| **Vite proxy instead of CORS** | One origin in development, so there are no CORS rules to get wrong | Production needs a reverse proxy or CORS settings |

## Future work

- **Automatic difficulty recalibration.** Once questions have enough answers, compare how
  often each one is answered correctly with its label:
  ```sql
  SELECT q.id, q.difficulty, count(*) AS answers,
         round(100 * avg(a.is_correct::int)) AS pct_correct
  FROM answers a JOIN questions q ON q.id = a.question_id
  GROUP BY q.id, q.difficulty
  HAVING count(*) >= 30
  ORDER BY pct_correct;
  ```
  For example, an "easy" question that fewer than half the players get right could move up
  to medium, and a "hard" one that almost everyone gets right could move down. Comparing
  answers by `player_level_at_time` would separate "the question is hard" from "only weak
  players saw it".
- **More leagues:** the schema and API already support them; only seed data is needed.
- **HttpOnly cookie auth,** with refresh tokens and CSRF protection.
- **Frontend tests** (Vitest and React Testing Library) and end-to-end tests (Playwright).
- **Deployment:** containerize the backend and serve the built frontend.
- **An admin page** to add, edit and retire questions (`is_active` is already in place).

## Project structure

```
.
├── .github/workflows/        # CI: runs the tests on every push
├── docker-compose.yml        # PostgreSQL for local development
├── db/init/                  # SQL run once when the database is first created (test database)
├── .env.example              # template for local settings (copy to .env)
├── backend/
│   ├── requirements.txt      # pinned packages the app needs to run (what Docker installs)
│   ├── requirements-dev.txt  # those plus the test tools (for development and CI)
│   ├── pytest.ini            # pytest settings
│   ├── alembic.ini           # Alembic (migrations) settings
│   ├── alembic/versions/     # migration files: each one is a versioned schema change
│   ├── app/
│   │   ├── main.py           # creates the FastAPI app and registers the routers
│   │   ├── config.py         # reads settings from .env / environment variables
│   │   ├── database.py       # database connection and per-request sessions
│   │   ├── models.py         # the database tables, as Python classes
│   │   ├── schemas.py        # shapes of the JSON the API accepts and returns
│   │   ├── security.py       # password hashing and JWT tokens
│   │   ├── deps.py           # shared dependencies (DB session, current user)
│   │   ├── quiz_engine.py    # the quiz rules: levels, streaks, points (pure functions)
│   │   └── routers/          # auth, categories, quizzes, leaderboard endpoints
│   ├── scripts/
│   │   ├── seed.py           # loads the sample questions (safe to re-run)
│   │   └── seed_data.py      # the 50 sample questions
│   └── tests/                # pytest suite (conftest.py holds the shared setup)
└── frontend/
    ├── vite.config.js        # Vite settings, including the /api proxy
    └── src/
        ├── main.jsx          # entry point: starts React and the router
        ├── App.jsx           # layout and routes (which URL shows which page)
        ├── api.js            # helper for every backend call (adds the token, handles errors)
        ├── AuthContext.jsx   # who is logged in, shared with every page
        ├── index.css         # Tailwind and the app's colours
        ├── components/       # NavBar, AuthForm, ProtectedRoute, QuizStatus,
        │                     #   QuestionCard, AnswerFeedback, LevelBadge
        └── pages/            # Home, Login, Register, Play, Quiz, Results,
                              #   Leaderboard, NotFound
```
