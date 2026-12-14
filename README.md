# ⚽ Soccer Quiz

A web app for testing your Premier League knowledge. Questions adapt to how well you're doing:
get three right in a row and they get harder; get one wrong and they get easier.

> 🚧 Work in progress: Version 1 is being built step by step.

## Tech stack

| Part      | Technology                                  |
|-----------|---------------------------------------------|
| Frontend  | React (Vite) + Tailwind CSS                 |
| Backend   | Python 3.15, FastAPI, SQLAlchemy, Alembic   |
| Database  | PostgreSQL 17 (in Docker)                   |
| Tests     | pytest                                      |

## Prerequisites

- [Python 3.15](https://www.python.org/downloads/)
- [Node.js LTS](https://nodejs.org/)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/)

## Getting started

1. Create your local settings file:
   ```bash
   cp .env.example .env
   ```
2. Start the database:
   ```bash
   docker compose up -d
   ```
3. Check that it's running and healthy:
   ```bash
   docker compose ps
   ```

### Backend (FastAPI)

4. Create a virtual environment and install the Python packages (first time only):
   ```bash
   cd backend
   python3.15 -m venv .venv
   source .venv/bin/activate
   pip install -r requirements.txt
   ```
5. Create the database tables (run again whenever new migrations are added):
   ```bash
   alembic upgrade head
   ```
6. Load the sample questions (safe to run more than once):
   ```bash
   python -m scripts.seed
   ```
7. Start the API:
   ```bash
   uvicorn app.main:app --reload
   ```
   - Health check: http://localhost:8000/health
   - Interactive API docs: http://localhost:8000/docs

### Running the tests

With the database running and the virtual environment active, from `backend/`:
```bash
pytest -v
```
Tests use a separate `soccer_quiz_test` database, so they never touch your development data.
Before the tests run, the test database is rebuilt with the real Alembic migrations, and each
test runs inside a transaction that is rolled back afterwards, so tests can't affect each other.

## Database schema

| Table           | What it stores |
|-----------------|----------------|
| `users`         | Accounts: username and password **hash** (never the password itself) |
| `leagues`       | Competitions (Premier League in v1) |
| `teams`         | Clubs, each belonging to a league |
| `questions`     | Question text, 4 options, correct option, team (empty = league-wide), current `difficulty` and original `seed_difficulty` |
| `quiz_sessions` | One quiz attempt: category, current level, streak, score, progress, status |
| `answers`       | Every answer given, with the question's difficulty and player's level **at that moment** and the time taken |

`answers` is designed for future automatic difficulty tuning: because it records the
difficulty at the time of answering, a question's difficulty can be changed later without
making older answers misleading.

### Changing the schema

1. Edit `backend/app/models.py`.
2. Generate a migration: `alembic revision --autogenerate -m "describe the change"`
3. **Read the generated file** in `backend/alembic/versions/` and fix anything wrong.
4. Apply it: `alembic upgrade head`

A test (`test_migrations_match_the_models`) fails if the models and migrations ever disagree.

_Frontend steps will be added as the project grows._

## Project structure

```
.
├── docker-compose.yml   # PostgreSQL for local development
├── db/init/             # SQL run once when the database is first created
├── .env.example         # template for local settings (copy to .env)
├── backend/
│   ├── requirements.txt # pinned Python packages
│   ├── pytest.ini       # pytest settings
│   ├── alembic.ini      # Alembic (migrations) settings
│   ├── alembic/versions/ # migration files: each one is a versioned schema change
│   ├── app/
│   │   ├── main.py      # creates the FastAPI app and its endpoints
│   │   ├── config.py    # reads settings from .env / environment variables
│   │   ├── database.py  # database connection and per-request sessions
│   │   └── models.py    # the database tables, as Python classes
│   └── tests/
│       ├── conftest.py  # shared test setup (test database, test client)
│       ├── test_health.py
│       └── test_models.py
└── README.md
```
