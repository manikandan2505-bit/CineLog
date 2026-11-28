from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


def validate_half_star_rating(value: float | None) -> float | None:
    """Accept ratings from 0.5 to 5.0 in half-star increments."""
    if value is None:
        return None
    try:
        rating = Decimal(str(value))
    except (InvalidOperation, ValueError, TypeError) as exc:
        raise ValueError("Rating must be a number between 0.5 and 5.0") from exc
    if not rating.is_finite() or rating < Decimal("0.5") or rating > Decimal("5.0"):
        raise ValueError("Rating must be between 0.5 and 5.0")
    if rating * 2 != (rating * 2).to_integral_value():
        raise ValueError("Rating must use half-star increments (0.5, 1.0, 1.5, ..., 5.0)")
    return float(rating)


class GenreResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    tmdb_id: int
    name: str


class PersonResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    tmdb_id: int
    name: str
    profile_path: str | None = None
    known_for_department: str | None = None


class MovieCreditResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    credit_type: str
    character_name: str | None = None
    job: str | None = None
    department: str | None = None
    person: PersonResponse


class UserCreate(BaseModel):
    username: str = Field(min_length=3, max_length=50)
    email: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=8, max_length=128)
    display_name: str | None = Field(default=None, max_length=100)
    bio: str | None = Field(default=None, max_length=5000)
    avatar_url: str | None = Field(default=None, max_length=500)


class UserLogin(BaseModel):
    email: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=1, max_length=128)


class PasswordChange(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


class AccountDeleteRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)


class UserProfileUpdate(BaseModel):
    display_name: str | None = Field(default=None, max_length=100)
    bio: str | None = Field(default=None, max_length=5000)
    avatar_url: str | None = Field(default=None, max_length=500)


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    username: str
    email: str
    display_name: str | None = None
    bio: str | None = None
    avatar_url: str | None = None
    created_at: datetime
    updated_at: datetime


class PublicUserProfileResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    username: str
    display_name: str | None = None
    bio: str | None = None
    avatar_url: str | None = None
    created_at: datetime
    total_movies_watched: int = 0
    total_episodes_watched: int = 0
    total_movie_ratings: int = 0
    total_show_ratings: int = 0
    total_reviews: int = 0
    total_favorites: int = 0
    total_followers: int = 0
    total_following: int = 0
    is_following: bool | None = None


class MovieResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    tmdb_id: int
    title: str
    original_title: str | None = None
    overview: str | None = None
    release_date: date | None = None
    runtime: int | None = None
    original_language: str | None = None
    poster_path: str | None = None
    backdrop_path: str | None = None
    vote_average: float | None = None
    vote_count: int | None = None
    popularity: float | None = None
    status: str | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None
    genres: list[GenreResponse] = Field(default_factory=list)
    credits: list[MovieCreditResponse] = Field(default_factory=list)


class MovieRatingCreate(BaseModel):
    rating: float

    @field_validator("rating")
    @classmethod
    def validate_rating(cls, value: float) -> float:
        return validate_half_star_rating(value)  # type: ignore[return-value]


class MovieRatingResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    user_id: int
    movie_id: int
    rating: float
    created_at: datetime
    updated_at: datetime


class DiaryEntryCreate(BaseModel):
    watched_at: datetime
    rating: float | None = None
    review: str | None = Field(default=None, max_length=10000)
    notes: str | None = Field(default=None, max_length=10000)
    rewatch: bool = False

    @field_validator("rating")
    @classmethod
    def validate_rating(cls, value: float | None) -> float | None:
        return validate_half_star_rating(value)


class DiaryEntryUpdate(BaseModel):
    watched_at: datetime | None = None
    rating: float | None = None
    review: str | None = Field(default=None, max_length=10000)
    notes: str | None = Field(default=None, max_length=10000)
    rewatch: bool | None = None

    @field_validator("rating")
    @classmethod
    def validate_rating(cls, value: float | None) -> float | None:
        return validate_half_star_rating(value)


class DiaryEntryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    user_id: int
    movie_id: int | None = None
    episode_id: int | None = None
    season_id: int | None = None
    tv_show_id: int | None = None
    watched_at: datetime
    rating: float | None = None
    review: str | None = None
    notes: str | None = None
    rewatch: bool
    created_at: datetime
    updated_at: datetime


class EpisodeDiaryEntryCreate(BaseModel):
    watched_at: datetime
    rating: float | None = None
    review: str | None = Field(default=None, max_length=10000)
    notes: str | None = Field(default=None, max_length=10000)
    rewatch: bool = False

    @field_validator("rating")
    @classmethod
    def validate_rating(cls, value: float | None) -> float | None:
        return validate_half_star_rating(value)


class EpisodeDiaryEntryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    user_id: int
    episode_id: int
    watched_at: datetime
    rating: float | None = None
    review: str | None = None
    notes: str | None = None
    rewatch: bool
    created_at: datetime
    updated_at: datetime


class ShowRatingCreate(BaseModel):
    rating: float

    @field_validator("rating")
    @classmethod
    def validate_rating(cls, value: float) -> float:
        return validate_half_star_rating(value)  # type: ignore[return-value]


class ShowRatingResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    user_id: int
    tv_show_id: int
    rating: float
    created_at: datetime
    updated_at: datetime


class ShowReviewCreate(BaseModel):
    review_text: str = Field(min_length=1, max_length=10000)
    contains_spoilers: bool = False
    review_scope: Literal["overall", "season", "episode"] = "overall"
    season_id: int | None = None
    episode_id: int | None = None


class ShowReviewResponse(BaseModel):
    id: int
    user_id: int
    tv_show_id: int
    review_text: str
    contains_spoilers: bool
    review_scope: str = "overall"
    season_id: int | None = None
    episode_id: int | None = None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class TVShowDetailsResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    tmdb_id: int
    name: str
    original_name: str | None = None
    overview: str | None = None
    first_air_date: date | None = None
    last_air_date: date | None = None
    original_language: str | None = None
    poster_path: str | None = None
    backdrop_path: str | None = None
    vote_average: float | None = None
    vote_count: int | None = None
    popularity: float | None = None
    status: str | None = None
    number_of_seasons: int | None = None
    number_of_episodes: int | None = None
    average_rating: float | None = None
    rating_count: int = 0
    review_count: int = 0
    user_rating: float | None = None
    user_review: str | None = None
    user_contains_spoilers: bool = False
    watched_episodes: int = 0
    total_episodes: int = 0
    watch_progress: float = 0.0
    in_watchlist: bool = False
    in_favorites: bool = False


class EpisodeDetailsResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    tmdb_id: int
    season_id: int
    season_number: int
    episode_number: int
    name: str
    overview: str | None = None
    air_date: date | None = None
    still_path: str | None = None
    vote_average: float | None = None
    vote_count: int | None = None
    runtime: int | None = None
    watched: bool = False
    watch_count: int = 0
    latest_rating: float | None = None
    latest_review: str | None = None
    latest_watched_at: datetime | None = None
    user_rating: float | None = None
    user_review: str | None = None
    user_notes: str | None = None
    user_rewatch_count: int = 0


class MovieDetailsResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    tmdb_id: int
    title: str
    original_title: str | None = None
    overview: str | None = None
    release_date: date | None = None
    runtime: int | None = None
    original_language: str | None = None
    poster_path: str | None = None
    backdrop_path: str | None = None
    vote_average: float | None = None
    vote_count: int | None = None
    popularity: float | None = None
    status: str | None = None
    average_rating: float | None = None
    rating_count: int = 0
    review_count: int = 0
    user_rating: float | None = None
    user_review: str | None = None
    user_contains_spoilers: bool = False
    watched: bool = False
    watch_count: int = 0
    latest_rating: float | None = None
    latest_review: str | None = None
    latest_notes: str | None = None
    latest_watched_at: datetime | None = None
    in_watchlist: bool = False
    in_favorites: bool = False


class MovieReviewCreate(BaseModel):
    review_text: str = Field(min_length=1, max_length=10000)
    contains_spoilers: bool = False


class MovieReviewResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    user_id: int
    movie_id: int
    review_text: str
    contains_spoilers: bool
    created_at: datetime
    updated_at: datetime


class FavoriteResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    user_id: int
    movie_id: int | None = None
    tv_show_id: int | None = None
    created_at: datetime


class UserProfileStatsResponse(BaseModel):
    total_movies_watched: int = 0
    total_movie_rewatches: int = 0
    total_episodes_watched: int = 0
    total_shows_tracked: int = 0
    total_movie_ratings: int = 0
    total_show_ratings: int = 0
    average_movie_rating: float | None = None
    average_show_rating: float | None = None
    total_reviews: int = 0
    total_favorites: int = 0
    total_watchlist_items: int = 0
    total_diary_entries: int = 0
