import logging
import os
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text

from app.database import engine
from app.routers import (
    activity,
    diary,
    favorites,
    follows,
    interactions,
    lists,
    movies,
    ratings,
    reviews,
    tv_shows,
    users,
    watchlist,
)

logger = logging.getLogger(__name__)

app = FastAPI(
    title="CineLog API",
    description="Backend API for the CineLog movie and TV tracking platform",
    version="1.0.0",
)

UPLOADS_DIR = Path(__file__).resolve().parent / "uploads"
UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(UPLOADS_DIR)), name="uploads")

# CORS configuration
allowed_origins = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173",
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(movies.router)
app.include_router(users.router)
app.include_router(watchlist.router)
app.include_router(diary.router)
app.include_router(tv_shows.router)
app.include_router(ratings.router)
app.include_router(reviews.router)
app.include_router(interactions.router)
app.include_router(favorites.router)
app.include_router(follows.router)
app.include_router(activity.router)
app.include_router(lists.router)


@app.get("/")
def root():
    return {
        "message": "Welcome to CineLog API",
        "status": "running",
    }


@app.get("/health")
def health_check():
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))

        return {
            "status": "healthy",
            "database": "connected",
        }

    except Exception:
        # Keep technical exception details in server logs, not public responses.
        logger.exception("Health check failed: database connection is unavailable")
        return JSONResponse(
            status_code=503,
            content={
                "status": "unhealthy",
                "database": "disconnected",
            },
        )
