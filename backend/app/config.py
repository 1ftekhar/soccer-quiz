"""App settings, read from environment variables or the .env file.

Keeping settings out of the code means the same code can run on your laptop,
in CI and in production, each with its own database and secrets.
"""

from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

# The .env file sits in the project root, two folders above this file:
# soccer-quiz/backend/app/config.py  ->  soccer-quiz/.env
ROOT_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    # Each field is read from the environment variable of the same name
    # (case doesn't matter), e.g. database_url <- DATABASE_URL.
    database_url: str
    test_database_url: str

    # Secret used to sign login tokens. Anyone who knows it can create
    # valid tokens, so it must stay private (it lives in .env, not in git).
    jwt_secret_key: str
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60

    # Where the built React app is (only used by app/server.py, in production).
    frontend_dist_dir: Path = ROOT_DIR / "frontend" / "dist"

    model_config = SettingsConfigDict(
        env_file=ROOT_DIR / ".env",
        # .env also holds POSTGRES_* values meant for Docker, so ignore extras.
        extra="ignore",
    )


# One shared settings object for the whole app.
settings = Settings()
