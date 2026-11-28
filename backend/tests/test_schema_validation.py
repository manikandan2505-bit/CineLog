import pytest
from pydantic import ValidationError

from app.schemas import (
    DiaryEntryCreate,
    MovieRatingCreate,
    ShowRatingCreate,
    ShowReviewCreate,
    UserCreate,
)


@pytest.mark.parametrize("rating", [0.5, 1.0, 2.5, 5.0])
def test_valid_half_star_ratings_are_accepted(rating):
    assert MovieRatingCreate(rating=rating).rating == rating
    assert ShowRatingCreate(rating=rating).rating == rating


@pytest.mark.parametrize("rating", [0, 0.25, 5.5, 3.2, -1])
def test_invalid_ratings_are_rejected(rating):
    with pytest.raises(ValidationError):
        MovieRatingCreate(rating=rating)


def test_invalid_diary_rating_is_rejected():
    with pytest.raises(ValidationError):
        DiaryEntryCreate(
            watched_at="2026-01-01T12:00:00",
            rating=4.2,
        )


@pytest.mark.parametrize("scope", ["overall", "season", "episode"])
def test_supported_show_review_scopes_are_accepted(scope):
    assert ShowReviewCreate(
        review_text="A test review",
        review_scope=scope,
    ).review_scope == scope


def test_unknown_show_review_scope_is_rejected():
    with pytest.raises(ValidationError):
        ShowReviewCreate(
            review_text="A test review",
            review_scope="series",
        )


def test_user_input_length_limits_are_enforced():
    with pytest.raises(ValidationError):
        UserCreate(
            username="ab",
            email="viewer@example.test",
            password="StrongPass123!",
        )
