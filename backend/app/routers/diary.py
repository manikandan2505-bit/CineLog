from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func

from app.database import get_db
from app.models import DiaryEntry, Movie, Episode, Season, TVShow, WatchlistItem, User
from app.schemas import (
    DiaryEntryCreate,
    DiaryEntryUpdate,
    DiaryEntryResponse,
    EpisodeDiaryEntryCreate,
    EpisodeDiaryEntryResponse
)
from app.security import get_current_user


router = APIRouter(prefix="/diary", tags=["Diary"])


def _validate_diary_rating(rating):
    if rating is not None:
        if rating < 0.5 or rating > 5.0:
            raise HTTPException(status_code=400, detail="Rating must be between 0.5 and 5.0")
        if (rating * 2) % 1 != 0:
            raise HTTPException(status_code=400, detail="Rating must use 0.5 star increments")


def _add_missing_episode_watch_rows(db, *, current_user, episodes, watched_at, rewatch):
    """Create episode diary rows without erasing or duplicating first-watch history.

    For a normal first-watch bulk log, episodes already present in this user's
    diary are left untouched. Explicit rewatches create a new history row for
    every episode, preserving all older episode entries.
    """
    added = 0
    for episode in episodes:
        if not rewatch:
            already_logged = db.query(DiaryEntry.id).filter(
                DiaryEntry.user_id == current_user.id,
                DiaryEntry.episode_id == episode.id,
            ).first()
            if already_logged:
                continue
        db.add(DiaryEntry(
            user_id=current_user.id,
            movie_id=None,
            episode_id=episode.id,
            season_id=None,
            tv_show_id=None,
            watched_at=watched_at,
            rating=None,
            review=None,
            notes=None,
            rewatch=bool(rewatch),
        ))
        added += 1
    db.flush()
    return added


def _remove_finished_show_from_watchlist_if_complete(db, *, current_user, tv_show):
    status = (tv_show.status or "").strip().lower()
    if status not in {"ended", "canceled", "cancelled"}:
        return
    expected = int(tv_show.number_of_episodes or 0)
    local_count = (
        db.query(func.count(Episode.id))
        .join(Season, Episode.season_id == Season.id)
        .filter(Season.tv_show_id == tv_show.id)
        .scalar() or 0
    )
    watched_count = (
        db.query(func.count(func.distinct(DiaryEntry.episode_id)))
        .join(Episode, DiaryEntry.episode_id == Episode.id)
        .join(Season, Episode.season_id == Season.id)
        .filter(
            DiaryEntry.user_id == current_user.id,
            Season.tv_show_id == tv_show.id,
            DiaryEntry.episode_id.isnot(None),
        )
        .scalar() or 0
    )
    # Do not infer completion from a partial local catalogue.
    if expected > 0 and local_count >= expected and watched_count >= expected:
        item = db.query(WatchlistItem).filter(
            WatchlistItem.user_id == current_user.id,
            WatchlistItem.tv_show_id == tv_show.id,
            WatchlistItem.movie_id.is_(None),
        ).first()
        if item:
            db.delete(item)


# =========================================================
# MOVIE DIARY
# =========================================================

@router.post(
    "/movies/{movie_id}",
    response_model=DiaryEntryResponse,
    status_code=201
)
def create_movie_diary_entry(
    movie_id: int,
    diary_data: DiaryEntryCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    movie = db.query(Movie).filter(
        Movie.id == movie_id
    ).first()

    if not movie:
        raise HTTPException(
            status_code=404,
            detail="Movie not found"
        )

    if diary_data.rating is not None:

        if diary_data.rating < 0.5 or diary_data.rating > 5.0:
            raise HTTPException(
                status_code=400,
                detail="Rating must be between 0.5 and 5.0"
            )

        if (diary_data.rating * 2) % 1 != 0:
            raise HTTPException(
                status_code=400,
                detail="Rating must use 0.5 star increments"
            )

    diary_entry = DiaryEntry(
        user_id=current_user.id,
        movie_id=movie_id,
        episode_id=None,
        watched_at=diary_data.watched_at,
        rating=diary_data.rating,
        review=diary_data.review,
        notes=diary_data.notes,
        rewatch=diary_data.rewatch
    )

    db.add(diary_entry)

    # Once a movie is logged as watched, remove it from this user's
    # watchlist. Rewatches are logged normally and do not re-add it.
    watchlist_item = (
        db.query(WatchlistItem)
        .filter(
            WatchlistItem.user_id == current_user.id,
            WatchlistItem.movie_id == movie_id,
            WatchlistItem.tv_show_id.is_(None),
        )
        .first()
    )
    if watchlist_item:
        db.delete(watchlist_item)

    db.commit()
    db.refresh(diary_entry)

    return diary_entry


# =========================================================
# EPISODE DIARY
# =========================================================

@router.post(
    "/episodes/{episode_id}",
    response_model=EpisodeDiaryEntryResponse,
    status_code=201
)
def create_episode_diary_entry(
    episode_id: int,
    diary_data: EpisodeDiaryEntryCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    episode = db.query(Episode).filter(
        Episode.id == episode_id
    ).first()

    if not episode:
        raise HTTPException(
            status_code=404,
            detail="Episode not found"
        )

    if diary_data.rating is not None:

        if diary_data.rating < 0.5 or diary_data.rating > 5.0:
            raise HTTPException(
                status_code=400,
                detail="Rating must be between 0.5 and 5.0"
            )

        if (diary_data.rating * 2) % 1 != 0:
            raise HTTPException(
                status_code=400,
                detail="Rating must use 0.5 star increments"
            )

    diary_entry = DiaryEntry(
        user_id=current_user.id,
        movie_id=None,
        episode_id=episode_id,
        watched_at=diary_data.watched_at,
        rating=diary_data.rating,
        review=diary_data.review,
        notes=diary_data.notes,
        rewatch=diary_data.rewatch
    )

    db.add(diary_entry)
    # Flush so this episode's new diary entry is included in completion checks.
    db.flush()

    # A single watched episode must not remove the whole show. Auto-remove a
    # show only when every episode currently represented by the show's total
    # episode count is available locally, all are watched by this user, and
    # the show has ended/cancelled. Ongoing shows remain in the watchlist.
    season = db.query(Season).filter(Season.id == episode.season_id).first()
    tv_show = (
        db.query(TVShow).filter(TVShow.id == season.tv_show_id).first()
        if season else None
    )
    if tv_show:
        status = (tv_show.status or "").strip().lower()
        is_finished_status = status in {"ended", "canceled", "cancelled"}
        total_episode_count = int(tv_show.number_of_episodes or 0)
        local_episode_count = (
            db.query(func.count(Episode.id))
            .join(Season, Episode.season_id == Season.id)
            .filter(Season.tv_show_id == tv_show.id)
            .scalar()
            or 0
        )
        watched_episode_count = (
            db.query(func.count(func.distinct(DiaryEntry.episode_id)))
            .join(Episode, DiaryEntry.episode_id == Episode.id)
            .join(Season, Episode.season_id == Season.id)
            .filter(
                DiaryEntry.user_id == current_user.id,
                Season.tv_show_id == tv_show.id,
                DiaryEntry.episode_id.isnot(None),
            )
            .scalar()
            or 0
        )

        if (
            is_finished_status
            and total_episode_count > 0
            and local_episode_count >= total_episode_count
            and watched_episode_count >= total_episode_count
        ):
            watchlist_item = (
                db.query(WatchlistItem)
                .filter(
                    WatchlistItem.user_id == current_user.id,
                    WatchlistItem.tv_show_id == tv_show.id,
                    WatchlistItem.movie_id.is_(None),
                )
                .first()
            )
            if watchlist_item:
                db.delete(watchlist_item)

    db.commit()
    db.refresh(diary_entry)

    return diary_entry


# =========================================================
# SEASON DIARY
# =========================================================

@router.post("/seasons/{season_id}", status_code=201)
def create_season_diary_entry(
    season_id: int,
    diary_data: EpisodeDiaryEntryCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    season = (
        db.query(Season)
        .options(joinedload(Season.tv_show))
        .filter(Season.id == season_id)
        .first()
    )
    if not season:
        raise HTTPException(status_code=404, detail="Season not found")
    _validate_diary_rating(diary_data.rating)

    episodes = db.query(Episode).filter(Episode.season_id == season.id).order_by(Episode.episode_number).all()
    if not episodes:
        raise HTTPException(status_code=409, detail="No episodes are available locally for this season. Load the season episodes and try again.")

    # Keep a single aggregate season entry for the Diary, and create episode
    # history rows for all episodes not previously logged (or all episodes for
    # an explicit rewatch). Existing episode history is never overwritten.
    season_entry = DiaryEntry(
        user_id=current_user.id, movie_id=None, episode_id=None,
        season_id=season.id, tv_show_id=None, watched_at=diary_data.watched_at,
        rating=diary_data.rating, review=diary_data.review, notes=diary_data.notes,
        rewatch=diary_data.rewatch,
    )
    db.add(season_entry)
    added_episode_rows = _add_missing_episode_watch_rows(
        db, current_user=current_user, episodes=episodes,
        watched_at=diary_data.watched_at, rewatch=bool(diary_data.rewatch),
    )
    db.flush()
    if season.tv_show:
        _remove_finished_show_from_watchlist_if_complete(db, current_user=current_user, tv_show=season.tv_show)
    db.commit()
    db.refresh(season_entry)

    return {
        "id": season_entry.id, "season_id": season.id,
        "season_name": season.name or f"Season {season.season_number}",
        "season_number": season.season_number,
        "show_title": season.tv_show.name if season.tv_show else None,
        "watched_at": season_entry.watched_at,
        "rating": float(season_entry.rating) if season_entry.rating is not None else None,
        "review": season_entry.review, "notes": season_entry.notes,
        "rewatch": season_entry.rewatch, "episodes_marked_watched": added_episode_rows,
    }


@router.post("/tv-shows/{tv_show_id}", status_code=201)
def create_tv_show_diary_entry(
    tv_show_id: int,
    diary_data: EpisodeDiaryEntryCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    tv_show = db.query(TVShow).filter(TVShow.id == tv_show_id).first()
    if not tv_show:
        raise HTTPException(status_code=404, detail="TV show not found")
    _validate_diary_rating(diary_data.rating)

    episodes = (
        db.query(Episode)
        .join(Season, Episode.season_id == Season.id)
        .filter(Season.tv_show_id == tv_show.id)
        .order_by(Season.season_number, Episode.episode_number)
        .all()
    )
    if not episodes:
        raise HTTPException(status_code=409, detail="No episodes are available locally for this show. Load the show's seasons and episodes, then try again.")

    show_entry = DiaryEntry(
        user_id=current_user.id, movie_id=None, episode_id=None,
        season_id=None, tv_show_id=tv_show.id, watched_at=diary_data.watched_at,
        rating=diary_data.rating, review=diary_data.review, notes=diary_data.notes,
        rewatch=diary_data.rewatch,
    )
    db.add(show_entry)
    added_episode_rows = _add_missing_episode_watch_rows(
        db, current_user=current_user, episodes=episodes,
        watched_at=diary_data.watched_at, rewatch=bool(diary_data.rewatch),
    )
    db.flush()
    _remove_finished_show_from_watchlist_if_complete(db, current_user=current_user, tv_show=tv_show)
    db.commit()
    db.refresh(show_entry)

    return {
        "id": show_entry.id, "tv_show_id": tv_show.id,
        "show_title": tv_show.name, "watched_at": show_entry.watched_at,
        "rating": float(show_entry.rating) if show_entry.rating is not None else None,
        "review": show_entry.review, "notes": show_entry.notes,
        "rewatch": show_entry.rewatch, "episodes_marked_watched": added_episode_rows,
    }


# =========================================================
# GET MY MOVIE DIARY
# =========================================================

@router.get("/")
def get_my_diary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    diary_entries = (
        db.query(DiaryEntry)
        .options(
            joinedload(DiaryEntry.movie),
            joinedload(DiaryEntry.episode),
            joinedload(DiaryEntry.season).joinedload(Season.tv_show),
            joinedload(DiaryEntry.tv_show)
        )
        .filter(
            DiaryEntry.user_id == current_user.id
        )
        .order_by(
            DiaryEntry.watched_at.desc()
        )
        .all()
    )

    result = []

    for entry in diary_entries:

        movie = entry.movie
        episode = entry.episode
        season = entry.season
        tv_show = entry.tv_show

        result.append({
            "id": entry.id,

            "movie_id": entry.movie_id,
            "episode_id": entry.episode_id,
            "season_id": entry.season_id,
            "tv_show_id": entry.tv_show_id,
            "show_title": (season.tv_show.name if season and season.tv_show else (tv_show.name if tv_show else None)),
            "season_name": (season.name or f"Season {season.season_number}") if season else None,
            "season_number": season.season_number if season else None,

            "title": movie.title if movie else None,

            "episode_name": (
                episode.name
                if episode
                else None
            ),

            "episode_number": (
                episode.episode_number
                if episode
                else None
            ),

            "watched_at": entry.watched_at,

            "rating": (
                float(entry.rating)
                if entry.rating is not None
                else None
            ),

            "review": entry.review,
            "notes": entry.notes,
            "rewatch": entry.rewatch,

            "created_at": entry.created_at,
            "updated_at": entry.updated_at
        })

    return result


# =========================================================
# GET EPISODE DIARY
# =========================================================

@router.get("/episodes")
def get_my_episode_diary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    diary_entries = (
        db.query(DiaryEntry)
        .options(
            joinedload(DiaryEntry.episode)
        )
        .filter(
            DiaryEntry.user_id == current_user.id,
            DiaryEntry.episode_id.isnot(None)
        )
        .order_by(
            DiaryEntry.watched_at.desc()
        )
        .all()
    )

    result = []

    for entry in diary_entries:

        episode = entry.episode

        result.append({
            "id": entry.id,
            "episode_id": entry.episode_id,

            "episode_name": (
                episode.name
                if episode
                else None
            ),

            "episode_number": (
                episode.episode_number
                if episode
                else None
            ),

            "watched_at": entry.watched_at,

            "rating": (
                float(entry.rating)
                if entry.rating is not None
                else None
            ),

            "review": entry.review,
            "notes": entry.notes,
            "rewatch": entry.rewatch,

            "created_at": entry.created_at,
            "updated_at": entry.updated_at
        })

    return result

# =========================================================
# GET WATCH HISTORY FOR AN EPISODE
# =========================================================

@router.get("/episodes/{episode_id}/history")
def get_episode_watch_history(
    episode_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    episode = (
        db.query(Episode)
        .filter(Episode.id == episode_id)
        .first()
    )

    if not episode:
        raise HTTPException(
            status_code=404,
            detail="Episode not found"
        )

    diary_entries = (
        db.query(DiaryEntry)
        .filter(
            DiaryEntry.user_id == current_user.id,
            DiaryEntry.episode_id == episode_id
        )
        .order_by(
            DiaryEntry.watched_at.desc()
        )
        .all()
    )

    return {
        "episode_id": episode.id,
        "episode_number": episode.episode_number,
        "episode_name": episode.name,
        "watch_count": len(diary_entries),
        "history": [
            {
                "diary_id": entry.id,
                "watched_at": entry.watched_at,
                "rating": (
                    float(entry.rating)
                    if entry.rating is not None
                    else None
                ),
                "review": entry.review,
                "notes": entry.notes,
                "rewatch": entry.rewatch,
                "created_at": entry.created_at,
                "updated_at": entry.updated_at
            }
            for entry in diary_entries
        ]
    }

# =========================================================
# GET SINGLE DIARY ENTRY
# =========================================================

@router.get("/{diary_id}")
def get_diary_entry(
    diary_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    diary_entry = (
        db.query(DiaryEntry)
        .options(
            joinedload(DiaryEntry.movie),
            joinedload(DiaryEntry.episode),
            joinedload(DiaryEntry.tv_show),
            joinedload(DiaryEntry.season).joinedload(Season.tv_show)
        )
        .filter(
            DiaryEntry.id == diary_id,
            DiaryEntry.user_id == current_user.id
        )
        .first()
    )

    if not diary_entry:
        raise HTTPException(
            status_code=404,
            detail="Diary entry not found"
        )

    movie = diary_entry.movie
    episode = diary_entry.episode

    return {
        "id": diary_entry.id,

        "movie_id": diary_entry.movie_id,
        "episode_id": diary_entry.episode_id,
        "season_id": diary_entry.season_id,
        "tv_show_id": diary_entry.tv_show_id,
        "show_title": diary_entry.tv_show.name if diary_entry.tv_show else (diary_entry.season.tv_show.name if diary_entry.season and diary_entry.season.tv_show else None),

        "title": (
            movie.title
            if movie
            else None
        ),

        "poster_path": (
            movie.poster_path
            if movie
            else None
        ),

        "episode_name": (
            episode.name
            if episode
            else None
        ),

        "episode_number": (
            episode.episode_number
            if episode
            else None
        ),

        "watched_at": diary_entry.watched_at,

        "rating": (
            float(diary_entry.rating)
            if diary_entry.rating is not None
            else None
        ),

        "review": diary_entry.review,
        "notes": diary_entry.notes,
        "rewatch": diary_entry.rewatch,

        "created_at": diary_entry.created_at,
        "updated_at": diary_entry.updated_at
    }


# =========================================================
# UPDATE DIARY ENTRY
# =========================================================

@router.put(
    "/{diary_id}",
    response_model=DiaryEntryResponse
)
def update_diary_entry(
    diary_id: int,
    diary_data: DiaryEntryUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    diary_entry = db.query(DiaryEntry).filter(
        DiaryEntry.id == diary_id,
        DiaryEntry.user_id == current_user.id
    ).first()

    if not diary_entry:
        raise HTTPException(
            status_code=404,
            detail="Diary entry not found"
        )

    if diary_data.rating is not None:

        if diary_data.rating < 0.5 or diary_data.rating > 5.0:
            raise HTTPException(
                status_code=400,
                detail="Rating must be between 0.5 and 5.0"
            )

        if (diary_data.rating * 2) % 1 != 0:
            raise HTTPException(
                status_code=400,
                detail="Rating must use 0.5 star increments"
            )

    if diary_data.watched_at is not None:
        diary_entry.watched_at = diary_data.watched_at

    if diary_data.rating is not None:
        diary_entry.rating = diary_data.rating

    if diary_data.review is not None:
        diary_entry.review = diary_data.review

    if diary_data.notes is not None:
        diary_entry.notes = diary_data.notes

    if diary_data.rewatch is not None:
        diary_entry.rewatch = diary_data.rewatch

    db.commit()
    db.refresh(diary_entry)

    return diary_entry


# =========================================================
# DELETE DIARY ENTRY
# =========================================================

@router.delete("/{diary_id}")
def delete_diary_entry(
    diary_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    diary_entry = db.query(DiaryEntry).filter(
        DiaryEntry.id == diary_id,
        DiaryEntry.user_id == current_user.id
    ).first()

    if not diary_entry:
        raise HTTPException(
            status_code=404,
            detail="Diary entry not found"
        )

    db.delete(diary_entry)
    db.commit()

    return {
        "message": "Diary entry deleted successfully",
        "diary_id": diary_id
    }