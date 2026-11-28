from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload
from sqlalchemy.exc import IntegrityError

from app.database import get_db
from app.models import MovieReview, ShowReview, ReviewLike, ReviewComment, User
from app.security import get_current_user

router = APIRouter(prefix="/interactions", tags=["Review interactions"])


def _review(db: Session, review_type: str, review_id: int):
    if review_type == "movie":
        model = MovieReview
    elif review_type == "show":
        model = ShowReview
    else:
        raise HTTPException(status_code=422, detail="review_type must be 'movie' or 'show'")
    item = db.query(model).filter(model.id == review_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Review not found")
    return item


def _comment_payload(item):
    user = item.user
    return {
        "id": item.id,
        "review_type": item.review_type,
        "review_id": item.review_id,
        "comment_text": item.comment_text,
        "created_at": item.created_at,
        "updated_at": item.updated_at,
        "user": {
            "id": user.id,
            "username": user.username,
            "display_name": user.display_name,
            "avatar_url": user.avatar_url,
        } if user else None,
    }


@router.get("/{review_type}/{review_id}")
def get_review_interactions(
    review_type: str,
    review_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _review(db, review_type, review_id)
    likes = db.query(ReviewLike).filter_by(review_type=review_type, review_id=review_id)
    comments = db.query(ReviewComment).options(joinedload(ReviewComment.user)).filter_by(
        review_type=review_type, review_id=review_id
    ).order_by(ReviewComment.created_at.asc(), ReviewComment.id.asc()).all()
    return {
        "like_count": likes.count(),
        "liked_by_me": likes.filter(ReviewLike.user_id == current_user.id).first() is not None,
        "comments": [_comment_payload(item) for item in comments],
    }


@router.post("/{review_type}/{review_id}/like")
def like_review(
    review_type: str,
    review_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _review(db, review_type, review_id)
    existing = db.query(ReviewLike).filter_by(
        review_type=review_type, review_id=review_id, user_id=current_user.id
    ).first()
    if not existing:
        db.add(ReviewLike(review_type=review_type, review_id=review_id, user_id=current_user.id))
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
            # A concurrent request may have created the same like first.
            # Treat it as success only if the user's like now exists.
            existing = db.query(ReviewLike).filter_by(
                review_type=review_type,
                review_id=review_id,
                user_id=current_user.id,
            ).first()
            if existing is None:
                raise HTTPException(
                    status_code=500,
                    detail="Could not save the like",
                ) from None
    count = db.query(ReviewLike).filter_by(review_type=review_type, review_id=review_id).count()
    return {"liked": True, "like_count": count}


@router.delete("/{review_type}/{review_id}/like")
def unlike_review(
    review_type: str,
    review_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _review(db, review_type, review_id)
    db.query(ReviewLike).filter_by(
        review_type=review_type, review_id=review_id, user_id=current_user.id
    ).delete(synchronize_session=False)
    db.commit()
    count = db.query(ReviewLike).filter_by(review_type=review_type, review_id=review_id).count()
    return {"liked": False, "like_count": count}


@router.get("/{review_type}/{review_id}/comments")
def get_review_comments(review_type: str, review_id: int, db: Session = Depends(get_db)):
    _review(db, review_type, review_id)
    comments = db.query(ReviewComment).options(joinedload(ReviewComment.user)).filter_by(
        review_type=review_type, review_id=review_id
    ).order_by(ReviewComment.created_at.asc(), ReviewComment.id.asc()).all()
    return {"comments": [_comment_payload(item) for item in comments]}


@router.post("/{review_type}/{review_id}/comments", status_code=201)
def add_review_comment(
    review_type: str,
    review_id: int,
    payload: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _review(db, review_type, review_id)
    text = str(payload.get("comment_text", "")).strip()
    if not text:
        raise HTTPException(status_code=400, detail="Comment cannot be empty")
    if len(text) > 2000:
        raise HTTPException(status_code=400, detail="Comment must be 2,000 characters or fewer")
    item = ReviewComment(
        review_type=review_type,
        review_id=review_id,
        user_id=current_user.id,
        comment_text=text,
    )
    db.add(item)
    db.commit()
    item = db.query(ReviewComment).options(joinedload(ReviewComment.user)).filter(
        ReviewComment.id == item.id
    ).first()
    return _comment_payload(item)


@router.delete("/comments/{comment_id}")
def delete_review_comment(
    comment_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    item = db.query(ReviewComment).filter(
        ReviewComment.id == comment_id,
        ReviewComment.user_id == current_user.id,
    ).first()
    if not item:
        raise HTTPException(status_code=404, detail="Comment not found or you do not own it")
    db.delete(item)
    db.commit()
    return {"message": "Comment deleted", "comment_id": comment_id}
