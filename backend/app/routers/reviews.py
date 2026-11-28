from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import (
    TVShow,
    ShowReview,
    Movie,
    MovieReview,
    User,
    Season,
    Episode,
)
from app.schemas import (
    ShowReviewCreate,
    ShowReviewResponse,
    MovieReviewCreate,
    MovieReviewResponse,
)
from app.security import get_current_user


router = APIRouter(prefix="/reviews", tags=["Reviews"])


def _clean_review_text(review_text: str) -> str:
    """Trim review text and reject reviews that are empty after trimming."""
    cleaned_text = review_text.strip()
    if not cleaned_text:
        raise HTTPException(
            status_code=400,
            detail="Review cannot be empty",
        )
    return cleaned_text

# =========================================================
# TV SHOW REVIEWS
# =========================================================

@router.post(
    "/tv-shows/{tv_show_id}",
    response_model=ShowReviewResponse,
    status_code=201,
)
def create_tv_show_review(
    tv_show_id: int,
    review_data: ShowReviewCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    tv_show = db.query(TVShow).filter(TVShow.id == tv_show_id).first()
    if not tv_show:
        raise HTTPException(status_code=404, detail="TV show not found")

    new_review = ShowReview(
        user_id=current_user.id,
        tv_show_id=tv_show_id,
        review_text=_clean_review_text(review_data.review_text),
        contains_spoilers=review_data.contains_spoilers,
        review_scope="overall",
        season_id=None,
        episode_id=None,
    )

    db.add(new_review)
    db.commit()
    db.refresh(new_review)
    return new_review


@router.get(
    "/tv-shows/{tv_show_id}",
    response_model=list[ShowReviewResponse],
)
def get_tv_show_reviews(
    tv_show_id: int,
    db: Session = Depends(get_db),
):
    tv_show = db.query(TVShow).filter(TVShow.id == tv_show_id).first()
    if not tv_show:
        raise HTTPException(status_code=404, detail="TV show not found")

    return (
        db.query(ShowReview)
        .filter(
            ShowReview.tv_show_id == tv_show_id,
            ShowReview.review_scope == "overall",
        )
        .order_by(ShowReview.created_at.desc())
        .all()
    )


# ---------------------------------------------------------
# SEASON REVIEWS
# ---------------------------------------------------------

@router.post(
    "/tv-shows/{tv_show_id}/seasons/{season_id}",
    response_model=ShowReviewResponse,
    status_code=201,
)
def create_season_review(
    tv_show_id: int,
    season_id: int,
    review_data: ShowReviewCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    tv_show = db.query(TVShow).filter(TVShow.id == tv_show_id).first()
    if not tv_show:
        raise HTTPException(status_code=404, detail="TV show not found")

    season = (
        db.query(Season)
        .filter(
            Season.id == season_id,
            Season.tv_show_id == tv_show_id,
        )
        .first()
    )
    if not season:
        raise HTTPException(
            status_code=404,
            detail="Season not found for this TV show",
        )

    review = ShowReview(
        user_id=current_user.id,
        tv_show_id=tv_show_id,
        review_text=_clean_review_text(review_data.review_text),
        contains_spoilers=review_data.contains_spoilers,
        review_scope="season",
        season_id=season_id,
        episode_id=None,
    )

    db.add(review)
    db.commit()
    db.refresh(review)
    return review


@router.get(
    "/tv-shows/{tv_show_id}/seasons/{season_id}",
    response_model=list[ShowReviewResponse],
)
def get_season_reviews(
    tv_show_id: int,
    season_id: int,
    db: Session = Depends(get_db),
):
    tv_show = db.query(TVShow).filter(TVShow.id == tv_show_id).first()
    if not tv_show:
        raise HTTPException(status_code=404, detail="TV show not found")

    season = (
        db.query(Season)
        .filter(
            Season.id == season_id,
            Season.tv_show_id == tv_show_id,
        )
        .first()
    )
    if not season:
        raise HTTPException(
            status_code=404,
            detail="Season not found for this TV show",
        )

    return (
        db.query(ShowReview)
        .filter(
            ShowReview.tv_show_id == tv_show_id,
            ShowReview.review_scope == "season",
            ShowReview.season_id == season_id,
        )
        .order_by(ShowReview.created_at.desc())
        .all()
    )


# ---------------------------------------------------------
# EPISODE REVIEWS
# ---------------------------------------------------------

@router.post(
    "/tv-shows/{tv_show_id}/episodes/{episode_id}",
    response_model=ShowReviewResponse,
    status_code=201,
)
def create_episode_review(
    tv_show_id: int,
    episode_id: int,
    review_data: ShowReviewCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    tv_show = db.query(TVShow).filter(TVShow.id == tv_show_id).first()
    if not tv_show:
        raise HTTPException(status_code=404, detail="TV show not found")

    episode = (
        db.query(Episode)
        .join(Season, Episode.season_id == Season.id)
        .filter(
            Episode.id == episode_id,
            Season.tv_show_id == tv_show_id,
        )
        .first()
    )
    if not episode:
        raise HTTPException(
            status_code=404,
            detail="Episode not found for this TV show",
        )

    review = ShowReview(
        user_id=current_user.id,
        tv_show_id=tv_show_id,
        review_text=_clean_review_text(review_data.review_text),
        contains_spoilers=review_data.contains_spoilers,
        review_scope="episode",
        season_id=None,
        episode_id=episode_id,
    )

    db.add(review)
    db.commit()
    db.refresh(review)
    return review


@router.get(
    "/tv-shows/{tv_show_id}/episodes/{episode_id}",
    response_model=list[ShowReviewResponse],
)
def get_episode_reviews(
    tv_show_id: int,
    episode_id: int,
    db: Session = Depends(get_db),
):
    tv_show = db.query(TVShow).filter(TVShow.id == tv_show_id).first()
    if not tv_show:
        raise HTTPException(status_code=404, detail="TV show not found")

    episode = (
        db.query(Episode)
        .join(Season, Episode.season_id == Season.id)
        .filter(
            Episode.id == episode_id,
            Season.tv_show_id == tv_show_id,
        )
        .first()
    )
    if not episode:
        raise HTTPException(
            status_code=404,
            detail="Episode not found for this TV show",
        )

    return (
        db.query(ShowReview)
        .filter(
            ShowReview.tv_show_id == tv_show_id,
            ShowReview.review_scope == "episode",
            ShowReview.episode_id == episode_id,
        )
        .order_by(ShowReview.created_at.desc())
        .all()
    )


# ---------------------------------------------------------
# UPDATE / DELETE TV SHOW REVIEWS
# ---------------------------------------------------------

@router.put(
    "/{review_id}",
    response_model=ShowReviewResponse,
)
def update_tv_show_review(
    review_id: int,
    review_data: ShowReviewCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    review = (
        db.query(ShowReview)
        .filter(
            ShowReview.id == review_id,
            ShowReview.user_id == current_user.id,
        )
        .first()
    )
    if not review:
        raise HTTPException(
            status_code=404,
            detail="TV show review not found",
        )

    # Update only review content; preserve its scope and associations.
    review.review_text = _clean_review_text(review_data.review_text)
    review.contains_spoilers = review_data.contains_spoilers

    db.commit()
    db.refresh(review)
    return review


@router.delete("/{review_id}")
def delete_tv_show_review(
    review_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    review = (
        db.query(ShowReview)
        .filter(
            ShowReview.id == review_id,
            ShowReview.user_id == current_user.id,
        )
        .first()
    )
    if not review:
        raise HTTPException(
            status_code=404,
            detail="TV show review not found",
        )

    db.delete(review)
    db.commit()
    return {
        "message": "TV show review deleted",
        "review_id": review_id,
    }


# =========================================================
# MOVIE REVIEWS
# =========================================================

@router.post(
    "/movies/{movie_id}",
    response_model=MovieReviewResponse,
    status_code=201,
)
def create_movie_review(
    movie_id: int,
    review_data: MovieReviewCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    movie = db.query(Movie).filter(Movie.id == movie_id).first()
    if not movie:
        raise HTTPException(status_code=404, detail="Movie not found")

    review = MovieReview(
        user_id=current_user.id,
        movie_id=movie_id,
        review_text=_clean_review_text(review_data.review_text),
        contains_spoilers=review_data.contains_spoilers,
    )

    db.add(review)
    db.commit()
    db.refresh(review)
    return review


@router.get(
    "/movies/{movie_id}",
    response_model=list[MovieReviewResponse],
)
def get_movie_reviews(
    movie_id: int,
    db: Session = Depends(get_db),
):
    """Public endpoint: reading reviews does not require authentication."""
    movie = db.query(Movie).filter(Movie.id == movie_id).first()
    if not movie:
        raise HTTPException(status_code=404, detail="Movie not found")

    return (
        db.query(MovieReview)
        .filter(MovieReview.movie_id == movie_id)
        .order_by(MovieReview.created_at.desc())
        .all()
    )


@router.put(
    "/movies/{review_id}",
    response_model=MovieReviewResponse,
)
def update_movie_review(
    review_id: int,
    review_data: MovieReviewCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    review = (
        db.query(MovieReview)
        .filter(
            MovieReview.id == review_id,
            MovieReview.user_id == current_user.id,
        )
        .first()
    )
    if not review:
        raise HTTPException(status_code=404, detail="Movie review not found")

    review.review_text = _clean_review_text(review_data.review_text)
    review.contains_spoilers = review_data.contains_spoilers

    db.commit()
    db.refresh(review)
    return review


@router.delete("/movies/{review_id}")
def delete_movie_review(
    review_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    review = (
        db.query(MovieReview)
        .filter(
            MovieReview.id == review_id,
            MovieReview.user_id == current_user.id,
        )
        .first()
    )
    if not review:
        raise HTTPException(status_code=404, detail="Movie review not found")

    db.delete(review)
    db.commit()
    return {"message": "Movie review deleted", "review_id": review_id}
