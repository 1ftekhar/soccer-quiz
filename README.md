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
5. Start the API:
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
│   ├── app/
│   │   ├── main.py      # creates the FastAPI app and its endpoints
│   │   ├── config.py    # reads settings from .env / environment variables
│   │   └── database.py  # database connection and per-request sessions
│   └── tests/
│       ├── conftest.py  # shared test setup (test database, test client)
│       └── test_health.py
└── README.md
```
