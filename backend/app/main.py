"""Entry point: creates the FastAPI app and connects the routers.

Run it (from the backend folder) with:
    uvicorn app.main:app --reload
"""

from fastapi import FastAPI, HTTPException
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.deps import DbSession
from app.routers import auth, categories, leaderboard, me, quizzes

app = FastAPI(title="Soccer Quiz API")

# Each router is a group of related endpoints, kept in its own file.
app.include_router(auth.router)
app.include_router(categories.router)
app.include_router(quizzes.router)
app.include_router(leaderboard.router)
app.include_router(me.router)


@app.get("/health", tags=["health"])
def health(db: DbSession) -> dict[str, str]:
    """Reports whether the API is running and can reach the database."""
    try:
        db.execute(text("SELECT 1"))  # the cheapest possible query
    except SQLAlchemyError:
        # 503 = "Service Unavailable": the app is up, but a dependency isn't.
        raise HTTPException(status_code=503, detail="Database unavailable")
    return {"status": "ok", "database": "ok"}
