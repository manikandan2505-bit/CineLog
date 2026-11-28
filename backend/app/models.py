from sqlalchemy import (
    Column,
    BigInteger,
    Integer,
    String,
    Text,
    Date,
    DateTime,
    SmallInteger,
    Numeric,
    TIMESTAMP,
    ForeignKey,
    Boolean,
    Enum,
    UniqueConstraint,
    CheckConstraint,
    Index,
)

from sqlalchemy.dialects.mysql import BIGINT as MySQLBigInteger, INTEGER as MySQLInteger, SMALLINT as MySQLSmallInteger
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.database import Base

BIGINT_UNSIGNED = MySQLBigInteger(unsigned=True)
INT_UNSIGNED = MySQLInteger(unsigned=True)
SMALLINT_UNSIGNED = MySQLSmallInteger(unsigned=True)

class User(Base):
    __tablename__ = "users"

    id = Column(BIGINT_UNSIGNED, primary_key=True, index=True)

    username = Column(
        String(50),
        unique=True,
        nullable=False
    )

    email = Column(
        String(255),
        unique=True,
        nullable=False
    )

    password_hash = Column(
        String(255),
        nullable=False
    )

    display_name = Column(String(100))
    bio = Column(Text)
    avatar_url = Column(String(500))

    created_at = Column(
        TIMESTAMP,
        server_default=func.current_timestamp()
    )

    updated_at = Column(
        TIMESTAMP,
        server_default=func.current_timestamp(),
        onupdate=func.current_timestamp()
    )

class Movie(Base):
    __tablename__ = "movies"

    id = Column(BIGINT_UNSIGNED, primary_key=True, index=True)
    tmdb_id = Column(INT_UNSIGNED, unique=True, nullable=False)

    title = Column(String(255), nullable=False)
    original_title = Column(String(255))

    overview = Column(Text)

    release_date = Column(Date)
    runtime = Column(SMALLINT_UNSIGNED)

    original_language = Column(String(10))

    poster_path = Column(String(500))
    backdrop_path = Column(String(500))

    vote_average = Column(Numeric(4, 2))
    vote_count = Column(INT_UNSIGNED)
    popularity = Column(Numeric(12, 4))

    status = Column(String(50))

    created_at = Column(
        TIMESTAMP,
        server_default=func.current_timestamp()
    )

    updated_at = Column(
        TIMESTAMP,
        server_default=func.current_timestamp(),
        onupdate=func.current_timestamp()
    )

    genres = relationship(
        "Genre",
        secondary="movie_genres",
        back_populates="movies"
    )

    credits = relationship(
        "MovieCredit",
        back_populates="movie"
    )

    movie_reviews = relationship(
        "MovieReview",
        back_populates="movie",
        cascade="all, delete-orphan"
    )

    favorites = relationship(
        "Favorite",
        back_populates="movie",
        cascade="all, delete-orphan"
    )

class TVShow(Base):
    __tablename__ = "tv_shows"

    id = Column(BIGINT_UNSIGNED, primary_key=True, index=True)

    tmdb_id = Column(INT_UNSIGNED, unique=True, nullable=False)

    name = Column(String(255), nullable=False)
    original_name = Column(String(255))
    overview = Column(Text)

    first_air_date = Column(Date)
    last_air_date = Column(Date)

    original_language = Column(String(10))

    poster_path = Column(String(500))
    backdrop_path = Column(String(500))

    vote_average = Column(Numeric(4, 2))
    vote_count = Column(INT_UNSIGNED, default=0)
    popularity = Column(Numeric(12, 4))

    status = Column(String(50))

    number_of_seasons = Column(SMALLINT_UNSIGNED, default=0)
    number_of_episodes = Column(INT_UNSIGNED, default=0)

    created_at = Column(
        TIMESTAMP,
        server_default=func.current_timestamp()
    )

    updated_at = Column(
        TIMESTAMP,
        server_default=func.current_timestamp(),
        onupdate=func.current_timestamp()
    )

    seasons = relationship(
        "Season",
        back_populates="tv_show"
    )

    genres = relationship(
        "Genre", secondary="tv_show_genres", back_populates="tv_shows"
    )

    credits = relationship("TVShowCredit", back_populates="tv_show")

    show_ratings = relationship(
        "ShowRating",
        back_populates="tv_show",
        cascade="all, delete-orphan"
    )

    show_reviews = relationship(
        "ShowReview",
        back_populates="tv_show",
        cascade="all, delete-orphan"
    )

    favorites = relationship(
        "Favorite",
        back_populates="tv_show",
        cascade="all, delete-orphan"
    )

class Season(Base):
    __tablename__ = "seasons"

    __table_args__ = (UniqueConstraint("tv_show_id", "season_number", name="uq_season_number"),)

    id = Column(BIGINT_UNSIGNED, primary_key=True, index=True)

    tv_show_id = Column(
        BIGINT_UNSIGNED,
        ForeignKey("tv_shows.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=False
    )

    tmdb_id = Column(INT_UNSIGNED, unique=True, nullable=False)

    season_number = Column(SMALLINT_UNSIGNED, nullable=False)

    name = Column(String(255))
    overview = Column(Text)

    air_date = Column(Date)
    poster_path = Column(String(500))

    episode_count = Column(
        SMALLINT_UNSIGNED,
        default=0
    )

    created_at = Column(
        TIMESTAMP,
        server_default=func.current_timestamp()
    )

    updated_at = Column(
        TIMESTAMP,
        server_default=func.current_timestamp(),
        onupdate=func.current_timestamp()
    )

    tv_show = relationship(
        "TVShow",
        back_populates="seasons"
    )

    episodes = relationship(
        "Episode",
        back_populates="season"
    )

class Episode(Base):
    __tablename__ = "episodes"

    __table_args__ = (UniqueConstraint("season_id", "episode_number", name="uq_episode_number"),)

    id = Column(BIGINT_UNSIGNED, primary_key=True, index=True)

    season_id = Column(
        BIGINT_UNSIGNED,
        ForeignKey("seasons.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=False
    )

    tmdb_id = Column(INT_UNSIGNED, unique=True, nullable=False)

    episode_number = Column(
        SMALLINT_UNSIGNED,
        nullable=False
    )

    name = Column(String(255), nullable=False)
    overview = Column(Text)

    air_date = Column(Date)
    runtime = Column(SMALLINT_UNSIGNED)

    still_path = Column(String(500))

    vote_average = Column(Numeric(4, 2))
    vote_count = Column(INT_UNSIGNED, default=0)

    created_at = Column(
        TIMESTAMP,
        server_default=func.current_timestamp()
    )

    updated_at = Column(
        TIMESTAMP,
        server_default=func.current_timestamp(),
        onupdate=func.current_timestamp()
    )

    season = relationship(
        "Season",
        back_populates="episodes"
    )

class Genre(Base):
    __tablename__ = "genres"

    id = Column(INT_UNSIGNED, primary_key=True, index=True)
    tmdb_id = Column(Integer, unique=True, nullable=False)
    name = Column(String(100), nullable=False, unique=True)

    movies = relationship(
        "Movie",
        secondary="movie_genres",
        back_populates="genres"
    )

    tv_shows = relationship(
        "TVShow", secondary="tv_show_genres", back_populates="genres"
    )


class MovieGenre(Base):
    __tablename__ = "movie_genres"

    __table_args__ = (Index("fk_movie_genres_genre", "genre_id"),)

    movie_id = Column(
        BIGINT_UNSIGNED,
        ForeignKey("movies.id", ondelete="CASCADE", onupdate="CASCADE"),
        primary_key=True
    )

    genre_id = Column(
        INT_UNSIGNED,
        ForeignKey("genres.id", ondelete="CASCADE", onupdate="CASCADE"),
        primary_key=True
    )


class Person(Base):
    __tablename__ = "people"

    id = Column(BIGINT_UNSIGNED, primary_key=True, index=True)
    tmdb_id = Column(INT_UNSIGNED, unique=True, nullable=False)

    name = Column(String(255), nullable=False)

    profile_path = Column(String(500))
    known_for_department = Column(String(100))

    created_at = Column(
        TIMESTAMP,
        server_default=func.current_timestamp()
    )

    updated_at = Column(
        TIMESTAMP,
        server_default=func.current_timestamp(),
        onupdate=func.current_timestamp()
    )

    movie_credits = relationship(
        "MovieCredit",
        back_populates="person"
    )

    tv_show_credits = relationship("TVShowCredit", back_populates="person")


class MovieCredit(Base):
    __tablename__ = "movie_credits"

    id = Column(BIGINT_UNSIGNED, primary_key=True, index=True)

    movie_id = Column(
        BIGINT_UNSIGNED,
        ForeignKey("movies.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=False
    )

    person_id = Column(
        BIGINT_UNSIGNED,
        ForeignKey("people.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=False
    )

    credit_type = Column(
        Enum("cast", "crew", name="credit_type"),
        nullable=False
    )

    character_name = Column(String(255))
    job = Column(String(255))
    department = Column(String(100))

    movie = relationship(
        "Movie",
        back_populates="credits"
    )

    person = relationship(
        "Person",
        back_populates="movie_credits"
    )

class WatchlistItem(Base):
    __tablename__ = "watchlist_items"

    id = Column(
        BIGINT_UNSIGNED,
        primary_key=True,
        index=True
    )

    user_id = Column(
        BIGINT_UNSIGNED,
        ForeignKey("users.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=False
    )

    movie_id = Column(
        BIGINT_UNSIGNED,
        ForeignKey("movies.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=True
    )

    tv_show_id = Column(
        BIGINT_UNSIGNED,
        ForeignKey("tv_shows.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=True
    )

    added_at = Column(
        TIMESTAMP,
        server_default=func.current_timestamp()
    )

class MovieRating(Base):
    __tablename__ = "movie_ratings"

    __table_args__ = (
        UniqueConstraint("user_id", "movie_id", name="uq_user_movie_rating"),
        CheckConstraint("rating >= 0.5 AND rating <= 5.0", name="chk_movie_rating"),
    )

    id = Column(
        BIGINT_UNSIGNED,
        primary_key=True,
        index=True
    )

    user_id = Column(
        BIGINT_UNSIGNED,
        ForeignKey("users.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=False
    )

    movie_id = Column(
        BIGINT_UNSIGNED,
        ForeignKey("movies.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=False
    )

    rating = Column(
        Numeric(2, 1),
        nullable=False
    )

    created_at = Column(
        TIMESTAMP,
        server_default=func.current_timestamp()
    )

    updated_at = Column(
        TIMESTAMP,
        server_default=func.current_timestamp(),
        onupdate=func.current_timestamp()
    )

    movie = relationship("Movie")
    user = relationship("User")

class DiaryEntry(Base):
    __tablename__ = "diary_entries"

    id = Column(
        BIGINT_UNSIGNED,
        primary_key=True,
        index=True
    )

    user_id = Column(
        BIGINT_UNSIGNED,
        ForeignKey("users.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=False
    )

    movie_id = Column(
        BIGINT_UNSIGNED,
        ForeignKey("movies.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=True
    )

    episode_id = Column(
        BIGINT_UNSIGNED,
        ForeignKey("episodes.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=True
    )

    season_id = Column(
        BIGINT_UNSIGNED,
        ForeignKey("seasons.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=True
    )

    tv_show_id = Column(
        BIGINT_UNSIGNED,
        ForeignKey("tv_shows.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=True
    )

    watched_at = Column(
        DateTime,
        nullable=False
    )

    notes = Column(
        Text,
        nullable=True
    )

    rewatch = Column(
        Boolean,
        nullable=False,
        default=False
    )

    rating = Column(
        Numeric(2, 1),
        nullable=True
    )

    review = Column(
        Text,
        nullable=True
    )

    created_at = Column(
        TIMESTAMP,
        server_default=func.current_timestamp()
    )

    updated_at = Column(
        TIMESTAMP,
        server_default=func.current_timestamp(),
        onupdate=func.current_timestamp()
    )

    movie = relationship(
        "Movie",
        backref="diary_entries"
    )

    episode = relationship(
        "Episode",
        backref="diary_entries"
    )

    season = relationship(
        "Season",
        backref="diary_entries"
    )

    tv_show = relationship(
        "TVShow",
        backref="diary_entries"
    )

    user = relationship("User")

class ShowRating(Base):
    __tablename__ = "show_ratings"

    __table_args__ = (
        UniqueConstraint("user_id", "tv_show_id", name="uq_user_show_rating"),
        CheckConstraint("rating >= 0.5 AND rating <= 5.0", name="chk_show_rating"),
    )

    id = Column(
        BIGINT_UNSIGNED,
        primary_key=True,
        index=True
    )

    user_id = Column(
        BIGINT_UNSIGNED,
        ForeignKey("users.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=False
    )

    tv_show_id = Column(
        BIGINT_UNSIGNED,
        ForeignKey("tv_shows.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=False
    )

    rating = Column(
        Numeric(2, 1),
        nullable=False
    )

    created_at = Column(
        TIMESTAMP,
        server_default=func.current_timestamp()
    )

    updated_at = Column(
        TIMESTAMP,
        server_default=func.current_timestamp(),
        onupdate=func.current_timestamp()
    )

    tv_show = relationship(
        "TVShow",
        back_populates="show_ratings"
    )

    user = relationship("User")


class ShowReview(Base):
    __tablename__ = "show_reviews"

    __table_args__ = (
        Index("idx_show_reviews_scope", "tv_show_id", "review_scope"),
        Index("idx_show_reviews_season", "season_id"),
        Index("idx_show_reviews_episode", "episode_id"),
    )

    id = Column(
        BIGINT_UNSIGNED,
        primary_key=True,
        index=True
    )

    user_id = Column(
        BIGINT_UNSIGNED,
        ForeignKey("users.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=False
    )

    tv_show_id = Column(
        BIGINT_UNSIGNED,
        ForeignKey("tv_shows.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=False
    )

    review_text = Column(
        Text,
        nullable=False
    )

    contains_spoilers = Column(
        Boolean,
        nullable=False,
        default=False
    )

    created_at = Column(
        TIMESTAMP,
        server_default=func.current_timestamp()
    )

    updated_at = Column(
        TIMESTAMP,
        server_default=func.current_timestamp(),
        onupdate=func.current_timestamp()
    )

    review_scope = Column(
        Enum("overall", "season", "episode", name="show_review_scope"),
        nullable=False,
        default="overall",
        server_default="overall",
    )

    season_id = Column(
        BIGINT_UNSIGNED,
        ForeignKey("seasons.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=True,
    )

    episode_id = Column(
        BIGINT_UNSIGNED,
        ForeignKey("episodes.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=True,
    )

    tv_show = relationship(
        "TVShow",
        back_populates="show_reviews"
    )

    user = relationship("User")

class MovieReview(Base):
    __tablename__ = "movie_reviews"

    id = Column(BIGINT_UNSIGNED, primary_key=True, index=True)

    user_id = Column(
        BIGINT_UNSIGNED,
        ForeignKey("users.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=False
    )

    movie_id = Column(
        BIGINT_UNSIGNED,
        ForeignKey("movies.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=False
    )

    review_text = Column(
        Text,
        nullable=False
    )

    contains_spoilers = Column(
        Boolean,
        nullable=False,
        default=False
    )

    created_at = Column(
        TIMESTAMP,
        server_default=func.current_timestamp()
    )

    updated_at = Column(
        TIMESTAMP,
        server_default=func.current_timestamp(),
        onupdate=func.current_timestamp()
    )

    movie = relationship(
        "Movie",
        back_populates="movie_reviews"
    )

    user = relationship("User")

class Favorite(Base):
    __tablename__ = "favorites"

    id = Column(BIGINT_UNSIGNED, primary_key=True, index=True)

    user_id = Column(
        BIGINT_UNSIGNED,
        ForeignKey("users.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=False
    )

    movie_id = Column(
        BIGINT_UNSIGNED,
        ForeignKey("movies.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=True
    )

    tv_show_id = Column(
        BIGINT_UNSIGNED,
        ForeignKey("tv_shows.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=True
    )

    created_at = Column(
        TIMESTAMP,
        server_default=func.current_timestamp()
    )

    movie = relationship(
        "Movie",
        back_populates="favorites"
    )

    tv_show = relationship(
        "TVShow",
        back_populates="favorites"
    )

    user = relationship("User")


class UserFollow(Base):
    __tablename__ = "user_follows"

    __table_args__ = (
        UniqueConstraint("follower_id", "following_id", name="uq_user_follow"),
        Index("idx_user_follows_follower", "follower_id"),
        Index("idx_user_follows_following", "following_id"),
    )

    id = Column(BIGINT_UNSIGNED, primary_key=True, index=True, autoincrement=True)

    follower_id = Column(
        BIGINT_UNSIGNED,
        ForeignKey(
            "users.id",
            ondelete="CASCADE",
            onupdate="CASCADE"
        ),
        nullable=False
    )

    following_id = Column(
        BIGINT_UNSIGNED,
        ForeignKey(
            "users.id",
            ondelete="CASCADE",
            onupdate="CASCADE"
        ),
        nullable=False
    )

    created_at = Column(
        TIMESTAMP,
        server_default=func.current_timestamp(),
        nullable=False
    )

    follower = relationship(
        "User",
        foreign_keys=[follower_id]
    )

    following = relationship(
        "User",
        foreign_keys=[following_id]
    )


class List(Base):
    __tablename__ = "lists"

    id = Column(BIGINT_UNSIGNED, primary_key=True, index=True)
    user_id = Column(
        BIGINT_UNSIGNED,
        ForeignKey("users.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=False,
    )
    name = Column(String(150), nullable=False)
    description = Column(Text, nullable=True)
    is_public = Column(Boolean, nullable=False, default=True)
    created_at = Column(
        TIMESTAMP,
        server_default=func.current_timestamp(),
    )
    updated_at = Column(
        TIMESTAMP,
        server_default=func.current_timestamp(),
        onupdate=func.current_timestamp(),
    )

    user = relationship("User")
    items = relationship(
        "ListItem",
        back_populates="list",
        cascade="all, delete-orphan",
    )


class ListItem(Base):
    __tablename__ = "list_items"

    id = Column(BIGINT_UNSIGNED, primary_key=True, index=True)
    list_id = Column(
        BIGINT_UNSIGNED,
        ForeignKey("lists.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=False,
    )
    movie_id = Column(
        BIGINT_UNSIGNED,
        ForeignKey("movies.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=True,
    )
    tv_show_id = Column(
        BIGINT_UNSIGNED,
        ForeignKey("tv_shows.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=True,
    )
    position = Column(INT_UNSIGNED, nullable=True)
    added_at = Column(
        TIMESTAMP,
        server_default=func.current_timestamp(),
    )

    list = relationship("List", back_populates="items")
    movie = relationship("Movie")
    tv_show = relationship("TVShow")



class ReviewLike(Base):
    __tablename__ = "review_likes"

    __table_args__ = (
        UniqueConstraint("review_type", "review_id", "user_id", name="uq_review_like_user"),
        Index("ix_review_like_review", "review_type", "review_id"),
        Index("fk_review_likes_user", "user_id"),
    )

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    review_type = Column(String(10), nullable=False)
    review_id = Column(BigInteger, nullable=False)
    user_id = Column(MySQLBigInteger(unsigned=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    created_at = Column(TIMESTAMP, server_default=func.current_timestamp(), nullable=False)

    user = relationship("User")


class ReviewComment(Base):
    __tablename__ = "review_comments"

    __table_args__ = (
        Index("ix_review_comment_review", "review_type", "review_id"),
        Index("ix_review_comment_user", "user_id"),
    )

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    review_type = Column(String(10), nullable=False)
    review_id = Column(BigInteger, nullable=False)
    user_id = Column(MySQLBigInteger(unsigned=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    comment_text = Column(String(2000), nullable=False)
    created_at = Column(TIMESTAMP, server_default=func.current_timestamp(), nullable=False)
    updated_at = Column(TIMESTAMP, server_default=func.current_timestamp(), onupdate=func.current_timestamp())

    user = relationship("User")


class EpisodeRating(Base):
    __tablename__ = "episode_ratings"
    __table_args__ = (
        UniqueConstraint("user_id", "episode_id", name="uq_user_episode_rating"),
        CheckConstraint("rating >= 0.5 AND rating <= 5.0", name="chk_episode_rating"),
        Index("fk_episode_ratings_episode", "episode_id"),
    )

    id = Column(BIGINT_UNSIGNED, primary_key=True, autoincrement=True)
    user_id = Column(BIGINT_UNSIGNED, ForeignKey("users.id", ondelete="CASCADE", onupdate="CASCADE"), nullable=False)
    episode_id = Column(BIGINT_UNSIGNED, ForeignKey("episodes.id", ondelete="CASCADE", onupdate="CASCADE"), nullable=False)
    rating = Column(Numeric(2, 1), nullable=False)
    created_at = Column(TIMESTAMP, server_default=func.current_timestamp(), nullable=False)
    updated_at = Column(TIMESTAMP, server_default=func.current_timestamp(), onupdate=func.current_timestamp(), nullable=False)

    user = relationship("User")
    episode = relationship("Episode")


class EpisodeReview(Base):
    __tablename__ = "episode_reviews"

    __table_args__ = (
        Index("fk_episode_reviews_user", "user_id"),
        Index("fk_episode_reviews_episode", "episode_id"),
    )

    id = Column(BIGINT_UNSIGNED, primary_key=True, autoincrement=True)
    user_id = Column(BIGINT_UNSIGNED, ForeignKey("users.id", ondelete="CASCADE", onupdate="CASCADE"), nullable=False)
    episode_id = Column(BIGINT_UNSIGNED, ForeignKey("episodes.id", ondelete="CASCADE", onupdate="CASCADE"), nullable=False)
    review_text = Column(Text, nullable=False)
    contains_spoilers = Column(Boolean, nullable=False, default=False, server_default="0")
    created_at = Column(TIMESTAMP, server_default=func.current_timestamp(), nullable=False)
    updated_at = Column(TIMESTAMP, server_default=func.current_timestamp(), onupdate=func.current_timestamp(), nullable=False)

    user = relationship("User")
    episode = relationship("Episode")


class EpisodeWatch(Base):
    __tablename__ = "episode_watches"

    __table_args__ = (
        Index("fk_episode_watches_user", "user_id"),
        Index("fk_episode_watches_episode", "episode_id"),
    )

    id = Column(BIGINT_UNSIGNED, primary_key=True, autoincrement=True)
    user_id = Column(BIGINT_UNSIGNED, ForeignKey("users.id", ondelete="CASCADE", onupdate="CASCADE"), nullable=False)
    episode_id = Column(BIGINT_UNSIGNED, ForeignKey("episodes.id", ondelete="CASCADE", onupdate="CASCADE"), nullable=False)
    watched_at = Column(DateTime, nullable=False)
    rewatch = Column(Boolean, nullable=False, default=False, server_default="0")
    created_at = Column(TIMESTAMP, server_default=func.current_timestamp(), nullable=False)

    user = relationship("User")
    episode = relationship("Episode")


class MovieWatch(Base):
    __tablename__ = "movie_watches"

    __table_args__ = (
        Index("fk_movie_watches_user", "user_id"),
        Index("fk_movie_watches_movie", "movie_id"),
    )

    id = Column(BIGINT_UNSIGNED, primary_key=True, autoincrement=True)
    user_id = Column(BIGINT_UNSIGNED, ForeignKey("users.id", ondelete="CASCADE", onupdate="CASCADE"), nullable=False)
    movie_id = Column(BIGINT_UNSIGNED, ForeignKey("movies.id", ondelete="CASCADE", onupdate="CASCADE"), nullable=False)
    watched_at = Column(DateTime, nullable=False)
    rewatch = Column(Boolean, nullable=False, default=False, server_default="0")
    created_at = Column(TIMESTAMP, server_default=func.current_timestamp(), nullable=False)

    user = relationship("User")
    movie = relationship("Movie")


class TVShowCredit(Base):
    __tablename__ = "tv_show_credits"

    __table_args__ = (
        Index("fk_tv_show_credits_show", "tv_show_id"),
        Index("fk_tv_show_credits_person", "person_id"),
    )

    id = Column(BIGINT_UNSIGNED, primary_key=True, autoincrement=True)
    tv_show_id = Column(BIGINT_UNSIGNED, ForeignKey("tv_shows.id", ondelete="CASCADE", onupdate="CASCADE"), nullable=False)
    person_id = Column(BIGINT_UNSIGNED, ForeignKey("people.id", ondelete="CASCADE", onupdate="CASCADE"), nullable=False)
    credit_type = Column(Enum("cast", "crew", name="tv_show_credit_type"), nullable=False)
    character_name = Column(String(255))
    job = Column(String(255))
    department = Column(String(100))

    tv_show = relationship("TVShow", back_populates="credits")
    person = relationship("Person", back_populates="tv_show_credits")


class TVShowGenre(Base):
    __tablename__ = "tv_show_genres"

    __table_args__ = (Index("fk_tv_show_genres_genre", "genre_id"),)

    tv_show_id = Column(BIGINT_UNSIGNED, ForeignKey("tv_shows.id", ondelete="CASCADE", onupdate="CASCADE"), primary_key=True)
    genre_id = Column(INT_UNSIGNED, ForeignKey("genres.id", ondelete="CASCADE", onupdate="CASCADE"), primary_key=True)
