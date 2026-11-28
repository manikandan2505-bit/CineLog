import { useCallback, useEffect, useState } from "react";

import {
  searchMovies,
  getReviewInteractions,
  likeReview,
  unlikeReview,
  addReviewComment,
  deleteReviewComment,
} from "./services/api";


const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";
import "./App.css";

const sampleMovies = [
  {
    id: 1,
    tmdbId: 157336,
    title: "Interstellar",
    year: 2014,
    genre: "Sci-Fi",
    rating: 8.7,
    posterPath: "/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg",
  },
  {
    id: 2,
    tmdbId: 155,
    title: "The Dark Knight",
    year: 2008,
    genre: "Crime",
    rating: 9.0,
    posterPath: "/qJ2tW6WMUDux911r6m7haRef0WH.jpg",
  },
  {
    id: 3,
    tmdbId: 27205,
    title: "Inception",
    year: 2010,
    genre: "Thriller",
    rating: 8.8,
    posterPath: "/oYuLEt3zVCKq57qu2F8dT7NIa6f.jpg",
  },
  {
    id: 4,
    tmdbId: 693134,
    title: "Dune: Part Two",
    year: 2024,
    genre: "Sci-Fi",
    rating: 8.5,
    posterPath: "/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg",
  },
  {
    id: 5,
    tmdbId: 550,
    title: "Fight Club",
    year: 1999,
    genre: "Drama",
    rating: 8.8,
    posterPath: "/bptfVGEQuv6vDTIMVCHjJ9Dz8PX.jpg",
  },
  {
    id: 6,
    tmdbId: 569094,
    title: "Spider-Man: Across the Spider-Verse",
    year: 2023,
    genre: "Animation",
    rating: 8.6,
    posterPath: "/8Vt6mWEReuy4Of61Lnj5Xj704m8.jpg",
  },
];

const TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p/w500";

// Prevent a stalled backend request from leaving the details modal spinning forever.
async function fetchWithTimeout(url, options = {}, timeoutMs = 15000) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (error) {
    if (error?.name === "AbortError") {
      throw new Error("The server took too long to respond. Check that the CineLog backend is running, then try again.", { cause: error });
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

function mapMovie(movie, index) {
  const releaseDate = movie.release_date ?? movie.releaseDate ?? "";

  const genres = Array.isArray(movie.genres)
    ? movie.genres
        .map((genre) =>
          typeof genre === "string" ? genre : genre?.name
        )
        .filter(Boolean)
        .join(", ")
    : movie.genre ?? "";

  return {
    id: movie.id ?? movie.tmdb_id ?? movie.movie_id ?? index,
    tmdbId: movie.tmdb_id ?? movie.id ?? null,
    title: movie.title ?? movie.name ?? "Untitled",
    year: releaseDate.slice(0, 4),
    genre: genres || "Movie",
    rating: movie.vote_average ?? movie.rating ?? null,
    posterPath: movie.poster_path ?? movie.posterPath ?? null,
    emoji: "🎬",
    mediaType: "movie",
  };
}

function mapTVShow(show, index) {
  const firstAirDate = show.first_air_date ?? show.firstAirDate ?? "";
  const genres = Array.isArray(show.genres)
    ? show.genres.map((genre) => typeof genre === "string" ? genre : genre?.name).filter(Boolean).join(", ")
    : show.genre ?? "";

  return {
    id: show.id ?? show.tmdb_id ?? show.tv_show_id ?? index,
    tmdbId: show.tmdb_id ?? show.id ?? null,
    title: show.name ?? show.title ?? "Untitled",
    year: firstAirDate.slice(0, 4),
    genre: genres || "TV Series",
    rating: show.vote_average ?? show.rating ?? null,
    posterPath: show.poster_path ?? show.posterPath ?? null,
    emoji: "📺",
    mediaType: "tv",
  };
}


function ReviewInteractions({ reviewType, reviewId, token, currentUser, openAuth }) {
  const [interaction, setInteraction] = useState({ like_count: 0, liked_by_me: false, comments: [] });
  const [commentText, setCommentText] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [commentsOpen, setCommentsOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function loadInteractions() {
      setLoading(true);
      setError("");
      try {
        const data = await getReviewInteractions(reviewType, reviewId, token);
        if (!cancelled) setInteraction({
          like_count: data.like_count || 0,
          liked_by_me: Boolean(data.liked_by_me),
          comments: Array.isArray(data.comments) ? data.comments : [],
        });
      } catch (err) {
        if (!cancelled) setError(err.message || "Could not load review interactions.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    if (reviewId && token) loadInteractions();
    else {
      // Clear authenticated interaction state when no signed-in user is available.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setInteraction({ like_count: 0, liked_by_me: false, comments: [] });
      setLoading(false);
    }
    return () => { cancelled = true; };
  }, [reviewType, reviewId, token]);

  async function handleLike() {
    if (!currentUser || !token) {
      openAuth("login");
      return;
    }
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      const result = interaction.liked_by_me
        ? await unlikeReview(reviewType, reviewId, token)
        : await likeReview(reviewType, reviewId, token);
      setInteraction((current) => ({
        ...current,
        liked_by_me: Boolean(result.liked),
        like_count: Number(result.like_count ?? current.like_count),
      }));
    } catch (err) {
      setError(err.message || "Could not update your like.");
    } finally {
      setSaving(false);
    }
  }

  async function handleAddComment(event) {
    event.preventDefault();
    if (!currentUser || !token) {
      openAuth("login");
      return;
    }
    const text = commentText.trim();
    if (!text || saving) return;
    setSaving(true);
    setError("");
    try {
      const created = await addReviewComment(reviewType, reviewId, text, token);
      setInteraction((current) => ({ ...current, comments: [...current.comments, created] }));
      setCommentText("");
      setCommentsOpen(true);
    } catch (err) {
      setError(err.message || "Could not post your comment.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteComment(commentId) {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      await deleteReviewComment(commentId, token);
      setInteraction((current) => ({
        ...current,
        comments: current.comments.filter((comment) => comment.id !== commentId),
      }));
    } catch (err) {
      setError(err.message || "Could not delete this comment.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="review-interactions">
      <div className="review-interaction-actions">
        <button type="button" className={`review-like-button${interaction.liked_by_me ? " is-liked" : ""}`}
          onClick={handleLike} disabled={loading || saving} aria-pressed={interaction.liked_by_me}>
          {interaction.liked_by_me ? "♥ Liked" : "♡ Like"} <span>{interaction.like_count}</span>
        </button>
        <button type="button" className="review-comments-toggle"
          onClick={() => setCommentsOpen((open) => !open)} aria-expanded={commentsOpen}>
          {commentsOpen ? "Hide comments" : "Comments"} <span>{interaction.comments.length}</span>
        </button>
      </div>
      {error && <p className="error-message review-interaction-error" role="alert">{error}</p>}
      {commentsOpen && (
        <div className="review-comments">
          {interaction.comments.length === 0 ? (
            <p className="community-empty">No comments yet. Start the conversation.</p>
          ) : interaction.comments.map((comment) => (
            <article className="review-comment" key={comment.id}>
              <div className="review-comment-content">
                <strong>{comment.user?.display_name || comment.user?.username || "CineLog member"}</strong>
                <p>{comment.comment_text}</p>
                {comment.created_at && <small>{new Date(comment.created_at).toLocaleString()}</small>}
              </div>
              {currentUser && Number(comment.user?.id) === Number(currentUser.id) && (
                <button type="button" className="review-comment-delete" onClick={() => handleDeleteComment(comment.id)}
                  disabled={saving} aria-label="Delete your comment">Delete</button>
              )}
            </article>
          ))}
          {currentUser ? (
            <form className="review-comment-form" onSubmit={handleAddComment}>
              <textarea value={commentText} onChange={(event) => setCommentText(event.target.value)}
                maxLength={2000} rows={2} placeholder="Write a comment…" aria-label="Write a comment" />
              <div className="review-comment-form-footer">
                <small>{commentText.length}/2000</small>
                <button type="submit" className="primary-button" disabled={saving || !commentText.trim()}>
                  {saving ? "Posting…" : "Post comment"}
                </button>
              </div>
            </form>
          ) : (
            <div className="signin-prompt review-comment-signin">
              <p>Sign in to like or comment on this review.</p>
              <button type="button" className="primary-button" onClick={() => openAuth("login")}>Sign in</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}


function App() {
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState("Discover");
  const [movies, setMovies] = useState(sampleMovies);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [selectedMovie, setSelectedMovie] = useState(null);
  const [movieDetails, setMovieDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState("");
  const [localMovieId, setLocalMovieId] = useState(null);
  const [localTVShowId, setLocalTVShowId] = useState(null);

  const [tvSeasons, setTvSeasons] = useState([]);
  const [tvEpisodes, setTvEpisodes] = useState([]);
  const [episodesLoading, setEpisodesLoading] = useState(false);
  const [seasonsLoading, setSeasonsLoading] = useState(false);
  const [seasonsError, setSeasonsError] = useState("");

  const [reviewScope, setReviewScope] = useState("overall");
  const [tvReviewLoading, setTvReviewLoading] = useState(false);
  const [tvReviewError, setTvReviewError] = useState("");
  const [tvReviewMessage, setTvReviewMessage] = useState("");
  const [tvUserRating, setTvUserRating] = useState("");
  const [tvRatingLoading, setTvRatingLoading] = useState(false);
  const [tvRatingError, setTvRatingError] = useState("");
  const [tvRatingMessage, setTvRatingMessage] = useState("");

  const [userRating, setUserRating] = useState("");
  const [reviewText, setReviewText] = useState("");
  const [containsSpoilers, setContainsSpoilers] = useState(false);
  const [movieReviews, setMovieReviews] = useState([]);
  const [ratingReviewLoading, setRatingReviewLoading] = useState(false);
  const [ratingReviewError, setRatingReviewError] = useState("");
  const [ratingReviewMessage, setRatingReviewMessage] = useState("");
  // TV-show review state
  const [tvShowReviews, setTVShowReviews] = useState([]);
  const [seasonReviews, setSeasonReviews] = useState([]);
  const [episodeReviews, setEpisodeReviews] = useState([]);

  const [selectedSeasonId, setSelectedSeasonId] = useState("");
  const [selectedEpisodeId, setSelectedEpisodeId] = useState("");

  const [tvReviewText, setTVReviewText] = useState("");
  const [tvContainsSpoilers, setTVContainsSpoilers] = useState(false);

  // Authentication state. The discovery page remains public.
  const [authMode, setAuthMode] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");
  const [authMessage, setAuthMessage] = useState("");
  const [authForm, setAuthForm] = useState({
    username: "",
    email: "",
    password: "",
    display_name: "",
  });
  const [accessToken, setAccessToken] = useState(() => localStorage.getItem("cinelog_access_token") || "");
  const [currentUser, setCurrentUser] = useState(null);
  const [diaryEntries, setDiaryEntries] = useState([]);
  const [diaryLoading, setDiaryLoading] = useState(false);
  const [diaryError, setDiaryError] = useState("");
  const [diaryMessage, setDiaryMessage] = useState("");
  const [editingDiaryId, setEditingDiaryId] = useState(null);
  const [diaryEditForm, setDiaryEditForm] = useState({ watched_at: "", rating: "", review: "", notes: "", rewatch: false });
  const [watchLogForm, setWatchLogForm] = useState({ watched_at: new Date().toISOString().slice(0, 10), rating: "", review: "", notes: "", rewatch: false });
  const [watchLogTarget, setWatchLogTarget] = useState("episode");
  const [watchLogLoading, setWatchLogLoading] = useState(false);
  const [watchLogError, setWatchLogError] = useState("");
  const [watchLogMessage, setWatchLogMessage] = useState("");
  const [watchlistEntries, setWatchlistEntries] = useState([]);
  const [watchlistLoading, setWatchlistLoading] = useState(false);
  const [watchlistError, setWatchlistError] = useState("");
  const [watchlistMessage, setWatchlistMessage] = useState("");
  const [watchlistActionLoading, setWatchlistActionLoading] = useState(false);
  const [userLists, setUserLists] = useState([]);
  const [listsLoading, setListsLoading] = useState(false);
  const [listsError, setListsError] = useState("");
  const [listsMessage, setListsMessage] = useState("");
  const [newListForm, setNewListForm] = useState({ name: "", description: "", is_public: true });
  const [selectedListId, setSelectedListId] = useState("");
  const [activeListDetails, setActiveListDetails] = useState(null);
  const [listActionLoading, setListActionLoading] = useState(false);
  const [communityFeed, setCommunityFeed] = useState([]);
  const [communityLoading, setCommunityLoading] = useState(false);
  const [communityError, setCommunityError] = useState("");
  const [communitySearch, setCommunitySearch] = useState("");
  const [communityUsers, setCommunityUsers] = useState([]);
  const [communitySearchLoading, setCommunitySearchLoading] = useState(false);
  const [communityActionUser, setCommunityActionUser] = useState("");
  const [communityOffset, setCommunityOffset] = useState(0);
  const [communityHasMore, setCommunityHasMore] = useState(false);
  const [profileStats, setProfileStats] = useState(null);
  const [profileMonthly, setProfileMonthly] = useState([]);
  const [profileGenres, setProfileGenres] = useState([]);
  const [profileWatchTime, setProfileWatchTime] = useState(null);
  const [profileStreaks, setProfileStreaks] = useState(null);
  const [profileTopMovies, setProfileTopMovies] = useState([]);
  const [profileTopShows, setProfileTopShows] = useState([]);
  const [profileRecent, setProfileRecent] = useState([]);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileMessage, setProfileMessage] = useState("");
  const [profileSaving, setProfileSaving] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [profileForm, setProfileForm] = useState({ display_name: "", bio: "", avatar_url: "" });

  useEffect(() => {
    let cancelled = false;

    async function loadCurrentUser() {
      if (!accessToken) {
        setCurrentUser(null);
        return;
      }

      try {
        const response = await fetch(`${API_BASE_URL}/users/me`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (!response.ok) {
          localStorage.removeItem("cinelog_access_token");
          if (!cancelled) {
            setAccessToken("");
            setCurrentUser(null);
          }
          return;
        }
        const user = await response.json();
        if (!cancelled) setCurrentUser(user);
      } catch (error) {
        console.error("Could not restore CineLog session:", error);
      }
    }

    loadCurrentUser();
    return () => { cancelled = true; };
  }, [accessToken]);

  function openAuth(mode) {
    setAuthMode(mode);
    setAuthError("");
    setAuthMessage("");
    setAuthForm({ username: "", email: "", password: "", display_name: "" });
  }

  function closeAuth() {
    setAuthMode("");
    setAuthError("");
    setAuthMessage("");
  }

  async function handleAuthSubmit(event) {
    event.preventDefault();
    setAuthLoading(true);
    setAuthError("");
    setAuthMessage("");

    try {
      if (authMode === "register") {
        const response = await fetch(`${API_BASE_URL}/users/register`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username: authForm.username.trim(),
            email: authForm.email.trim(),
            password: authForm.password,
            display_name: authForm.display_name.trim() || authForm.username.trim(),
          }),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(data.detail || "Registration failed. Please check your details.");
        }

        setAuthMessage("Account created! You can now sign in with your email and password.");
        setAuthMode("login");
        setAuthForm((previous) => ({ ...previous, username: "", password: "" }));
      } else {
        // FastAPI OAuth2PasswordRequestForm expects form-urlencoded data.
        const body = new URLSearchParams();
        body.set("username", authForm.email.trim());
        body.set("password", authForm.password);

        const response = await fetch(`${API_BASE_URL}/users/login`, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body,
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(data.detail || "Sign in failed. Check your email and password.");
        }
        if (!data.access_token) {
          throw new Error("The server did not return an access token.");
        }

        localStorage.setItem("cinelog_access_token", data.access_token);
        setAccessToken(data.access_token);
        setAuthMode("");
        setAuthForm({ username: "", email: "", password: "", display_name: "" });
      }
    } catch (error) {
      setAuthError(error.message || "Something went wrong. Please try again.");
    } finally {
      setAuthLoading(false);
    }
  }

  function handleLogout() {
    localStorage.removeItem("cinelog_access_token");
    setAccessToken("");
    setCurrentUser(null);
    setAuthMessage("");
  }

  useEffect(() => {
    const query = search.trim();
    let cancelled = false;

    if (!query) {
      // Reset to the local sample list when search is cleared or the tab changes.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMovies(activeTab === "TV Shows" ? [] : sampleMovies);
      setError("");
      setLoading(false);
      return () => { cancelled = true; };
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        let data;
        if (activeTab === "TV Shows") {
          const response = await fetch(
            `${API_BASE_URL}/tv-shows/search?query=${encodeURIComponent(query)}`
          );
          data = await response.json().catch(() => ({}));
          if (!response.ok) throw new Error(data.detail || "TV show search failed.");
        } else {
          data = await searchMovies(query);
        }

        if (cancelled) return;
        const results = Array.isArray(data)
          ? data
          : Array.isArray(data?.results)
            ? data.results
            : Array.isArray(data?.tv_shows)
              ? data.tv_shows
              : Array.isArray(data?.shows)
                ? data.shows
                : Array.isArray(data?.movies)
                  ? data.movies
                  : [];

        setMovies(results.map(activeTab === "TV Shows" ? mapTVShow : mapMovie));
      } catch (err) {
        if (cancelled) return;
        setMovies([]);
        setError(activeTab === "TV Shows"
          ? "Couldn't load TV shows. Check the backend and try again."
          : "Couldn't load movies. Please check your connection and try again.");
        console.error("CineLog search error:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 500);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [search, activeTab]);

  async function handleMovieClick(movie) {
    const tmdbId = movie.tmdbId ?? movie.tmdb_id ?? null;
    const isTVShow = movie.mediaType === "tv" || activeTab === "TV Shows";
    setSelectedMovie({ ...movie, mediaType: isTVShow ? "tv" : "movie" });
    setMovieDetails(null);
    setDetailsError("");
    setDetailsLoading(true);
    setLocalMovieId(null);
    setLocalTVShowId(null);
    setUserRating("");
    setReviewText("");
    setContainsSpoilers(false);
    setMovieReviews([]);
    setRatingReviewError("");
    setRatingReviewMessage("");
    setTVShowReviews([]);
    setSeasonReviews([]);
    setEpisodeReviews([]);
    setSelectedSeasonId("");
    setSelectedEpisodeId("");
    setTVReviewText("");
    setTVContainsSpoilers(false);
    setTvSeasons([]);
    setTvEpisodes([]);
    setTvReviewError("");
    setTvReviewMessage("");
    setReviewScope("overall");
    setTvUserRating("");
    setTvRatingError("");
    setTvRatingMessage("");

    if (!tmdbId) {
      setDetailsError(`A TMDB ID is missing for this ${isTVShow ? "TV show" : "movie"}. Try searching again.`);
      setDetailsLoading(false);
      return;
    }

    // First load and render the actual title details. Optional local-library,
    // review, import, and season requests must never hold the details modal hostage.
    let mergedDetails;
    try {
      if (isTVShow) {
        const response = await fetchWithTimeout(`${API_BASE_URL}/tv-shows/tmdb/${encodeURIComponent(tmdbId)}`);
        const responseData = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(responseData.detail || `Could not load TV show details (HTTP ${response.status}).`);
        mergedDetails = { ...responseData, tmdb_id: tmdbId, media_type: "tv" };
      } else {
        const response = await fetchWithTimeout(`${API_BASE_URL}/movies/tmdb/${encodeURIComponent(tmdbId)}`);
        const responseData = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(responseData.detail || `Could not load movie details (HTTP ${response.status}).`);
        mergedDetails = { ...responseData, tmdb_id: tmdbId, media_type: "movie" };
      }
      setMovieDetails(mergedDetails);
      setDetailsError("");
    } catch (err) {
      console.error("Title details request failed:", err);
      setDetailsError(err.message || `Couldn't load ${isTVShow ? "TV show" : "movie"} details. Please try again.`);
      setDetailsLoading(false);
      return;
    } finally {
      setDetailsLoading(false);
    }

    // Enrichment runs separately after the details are already visible.
    // If an optional endpoint fails, keep the title details on screen.
    try {
      if (!isTVShow) {
        // Automatically register the movie as soon as its detail page is opened.
        // This keeps the local catalogue in sync without requiring a Watchlist action.
        const importResponse = await fetch(
          `${API_BASE_URL}/movies/import/${encodeURIComponent(tmdbId)}`,
          { method: "POST" }
        );
        const importData = await importResponse.json().catch(() => ({}));
        if (!importResponse.ok) {
          throw new Error(importData.detail || `Movie registration failed (HTTP ${importResponse.status}).`);
        }
        const internalId = importData.movie_id ?? importData.id;
        if (internalId == null) {
          throw new Error("The movie was registered, but the server did not return its local CineLog ID.");
        }
        setLocalMovieId(internalId);

        // Load the current user's saved rating/review and community reviews.
        if (accessToken) {
          const localDetailsResponse = await fetch(`${API_BASE_URL}/movies/${internalId}/details`, {
            headers: { Authorization: `Bearer ${accessToken}` },
          });
          const localDetails = await localDetailsResponse.json().catch(() => ({}));
          if (localDetailsResponse.ok) {
            mergedDetails = { ...mergedDetails, ...localDetails, tmdb_id: tmdbId, media_type: "movie" };
            setMovieDetails(mergedDetails);
            setUserRating(localDetails.user_rating == null ? "" : String(localDetails.user_rating));
            setReviewText(localDetails.user_review || "");
            setContainsSpoilers(Boolean(localDetails.user_contains_spoilers));
          }
        }

        const reviewsResponse = await fetch(`${API_BASE_URL}/reviews/movies/${internalId}`);
        const reviewsData = await reviewsResponse.json().catch(() => []);
        const reviews = reviewsResponse.ok
          ? (Array.isArray(reviewsData) ? reviewsData : (reviewsData.reviews || []))
          : [];
        setMovieReviews(reviews);
        if (currentUser) {
          const mine = reviews
            .filter((review) => String(review.user_id ?? review.user?.id ?? "") === String(currentUser.id))
            .sort((a, b) => new Date(b.updated_at || b.created_at || 0) - new Date(a.updated_at || a.created_at || 0));
          if (mine.length) {
            setReviewText(mine[0].review_text || mine[0].review || "");
            setContainsSpoilers(Boolean(mine[0].contains_spoilers));
          }
        }
      } else {
        const importResponse = await fetch(
          `${API_BASE_URL}/tv-shows/import/${encodeURIComponent(tmdbId)}`,
          { method: "POST" }
        );
        const importData = await importResponse.json().catch(() => ({}));
        if (!importResponse.ok) {
          throw new Error(importData.detail || `TV review setup failed (HTTP ${importResponse.status}).`);
        }
        const internalId = importData.tv_show_id ?? importData.show_id ?? importData.id;
        if (internalId == null) {
          throw new Error("The server did not return the local CineLog ID for this TV show.");
        }
        setLocalTVShowId(internalId);
        await loadTVSeasons(internalId);
        if (accessToken) {
          const myRatingResponse = await fetch(`${API_BASE_URL}/ratings/tv-shows/${internalId}`, {
            headers: { Authorization: `Bearer ${accessToken}` },
          });
          const myRatingData = await myRatingResponse.json().catch(() => ({}));
          if (myRatingResponse.ok) setTvUserRating(myRatingData.rating == null ? "" : String(myRatingData.rating));
          else if (myRatingResponse.status !== 404) console.warn("Could not load TV rating:", myRatingData.detail || myRatingResponse.status);
        }

        const reviewsResponse = await fetch(`${API_BASE_URL}/reviews/tv-shows/${internalId}`);
        const reviewsData = await reviewsResponse.json().catch(() => []);
        if (reviewsResponse.ok) {
          setTVShowReviews(Array.isArray(reviewsData) ? reviewsData : (reviewsData.reviews || []));
        }
      }
    } catch (err) {
      console.error("Automatic title registration/enrichment failed; details remain available:", err);
      if (isTVShow) {
        setTvReviewError(`Title details loaded, but review/season data could not be loaded: ${err.message || "request failed"}`);
      } else {
        setRatingReviewError(`Title details loaded, but automatic movie registration or saved reviews could not be loaded: ${err.message || "request failed"}`);
      }
    }
  }

  async function loadTVSeasons(tvShowId) {
    if (!tvShowId) {
      setTvSeasons([]);
      return;
    }

    setSeasonsLoading(true);
    setSeasonsError("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/tv-shows/${tvShowId}/seasons`
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.detail || "Could not load TV show seasons."
        );
      }

      setTvSeasons(
        Array.isArray(data.seasons) ? data.seasons : []
      );
    } catch (error) {
      console.error("TV seasons loading error:", error);
      setTvSeasons([]);
      setSeasonsError(error.message || "Could not load seasons.");
    } finally {
      setSeasonsLoading(false);
    }
  }

  async function loadTVEpisodes(tvShowId, seasonNumber) {
    if (!tvShowId || seasonNumber === "") {
      setTvEpisodes([]);
      return;
    }
    setEpisodesLoading(true);
    setSeasonsError("");
    try {
      const response = await fetch(`${API_BASE_URL}/tv-shows/${tvShowId}/seasons/${seasonNumber}`, {
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.detail || "Could not load episodes.");
      setTvEpisodes(Array.isArray(data.episodes) ? data.episodes : []);
    } catch (error) {
      setTvEpisodes([]);
      setSeasonsError(error.message || "Could not load episodes.");
    } finally {
      setEpisodesLoading(false);
    }
  }

  function getCurrentTVReview() {
    if (!currentUser) return undefined;
    const list = reviewScope === "overall" ? tvShowReviews : reviewScope === "season" ? seasonReviews : episodeReviews;
    return list.find((review) =>
      String(review.user_id ?? review.user?.id ?? "") === String(currentUser.id) &&
      (review.review_scope || review.scope || "overall") === reviewScope &&
      (reviewScope !== "season" || String(review.season_id ?? "") === String(selectedSeasonId)) &&
      (reviewScope !== "episode" || String(review.episode_id ?? "") === String(selectedEpisodeId))
    );
  }

  async function loadScopedTVReviews(scope = reviewScope, seasonId = selectedSeasonId, episodeId = selectedEpisodeId) {
    if (!localTVShowId) return;
    let url = `${API_BASE_URL}/reviews/tv-shows/${localTVShowId}`;
    if (scope === "season" && seasonId) url += `/seasons/${seasonId}`;
    if (scope === "episode" && episodeId) url += `/episodes/${episodeId}`;
    if ((scope === "season" && !seasonId) || (scope === "episode" && !episodeId)) return;
    const response = await fetch(url);
    const data = await response.json().catch(() => []);
    if (!response.ok) throw new Error(data.detail || "Could not load TV reviews.");
    const reviews = Array.isArray(data) ? data : (data.reviews || []);
    if (scope === "overall") setTVShowReviews(reviews);
    else if (scope === "season") setSeasonReviews(reviews);
    else setEpisodeReviews(reviews);

    const mine = currentUser && reviews.find((review) =>
      String(review.user_id ?? review.user?.id ?? "") === String(currentUser.id)
    );
    setTVReviewText(mine ? (mine.review_text || mine.review || "") : "");
    setTVContainsSpoilers(Boolean(mine?.contains_spoilers));
  }

  async function handleSaveTVReview() {
    if (!currentUser || !accessToken) { openAuth("login"); return; }
    if (!tvReviewText.trim()) { setTvReviewError("Write a review before saving."); return; }
    if (!localTVShowId) { setTvReviewError("Could not identify this TV show in CineLog. Close and reopen it, then try again."); return; }
    if (reviewScope === "season" && !selectedSeasonId) { setTvReviewError("Choose a season first."); return; }
    if (reviewScope === "episode" && !selectedEpisodeId) { setTvReviewError("Choose an episode first."); return; }
    setTvReviewLoading(true); setTvReviewError(""); setTvReviewMessage("");
    try {
      let url = `${API_BASE_URL}/reviews/tv-shows/${localTVShowId}`;
      if (reviewScope === "season") url += `/seasons/${selectedSeasonId}`;
      if (reviewScope === "episode") url += `/episodes/${selectedEpisodeId}`;
      const existing = getCurrentTVReview();
      const response = await fetch(existing ? `${API_BASE_URL}/reviews/${existing.id}` : url, {
        method: existing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({
          review_text: tvReviewText.trim(),
          contains_spoilers: tvContainsSpoilers,
          review_scope: reviewScope,
          season_id: reviewScope === "season" ? Number(selectedSeasonId) : null,
          episode_id: reviewScope === "episode" ? Number(selectedEpisodeId) : null,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.detail || "Could not save your TV review.");
      setTvReviewMessage(existing ? "Your review has been updated." : "Your review has been published.");
      await loadScopedTVReviews();
      setTVReviewText("");
      setTVContainsSpoilers(false);
    } catch (error) {
      setTvReviewError(error.message || "Could not save your TV review.");
    } finally {
      setTvReviewLoading(false);
    }
  }

  async function handleSaveTVRating() {
    if (!currentUser || !accessToken) { openAuth("login"); return; }
    if (!tvUserRating) { setTvRatingError("Choose a rating first."); return; }
    if (!localTVShowId) { setTvRatingError("Could not identify this TV show in CineLog. Close and reopen it, then try again."); return; }
    setTvRatingLoading(true); setTvRatingError(""); setTvRatingMessage("");
    try {
      const request = (method) => fetch(`${API_BASE_URL}/ratings/tv-shows/${localTVShowId}`, {
        method,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ rating: Number(tvUserRating) }),
      });
      let response = await request("POST");
      let data = await response.json().catch(() => ({}));
      if (response.status === 409) {
        response = await request("PUT");
        data = await response.json().catch(() => ({}));
      }
      if (!response.ok) throw new Error(data.detail || "Could not save your TV-show rating.");
      setTvRatingMessage("Your TV-show rating has been saved.");
      if (data.rating != null) setTvUserRating(String(data.rating));
    } catch (error) {
      setTvRatingError(error.message || "Could not save your TV-show rating.");
    } finally { setTvRatingLoading(false); }
  }

  async function handleDeleteTVRating() {
    if (!localTVShowId || !accessToken) return;
    setTvRatingLoading(true); setTvRatingError(""); setTvRatingMessage("");
    try {
      const response = await fetch(`${API_BASE_URL}/ratings/tv-shows/${localTVShowId}`, {
        method: "DELETE", headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.detail || "Could not delete your TV-show rating.");
      setTvUserRating("");
      setTvRatingMessage("Your TV-show rating has been removed.");
    } catch (error) {
      setTvRatingError(error.message || "Could not delete your TV-show rating.");
    } finally { setTvRatingLoading(false); }
  }

  async function refreshLocalMovieDetails() {
    if (!localMovieId || !accessToken) return;
    try {
      const response = await fetch(`${API_BASE_URL}/movies/${localMovieId}/details`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok) {
        setMovieDetails((previous) => ({ ...(previous || {}), ...data }));
        setUserRating(data.user_rating == null ? "" : String(data.user_rating));
        setReviewText(data.user_review || "");
        setContainsSpoilers(Boolean(data.user_contains_spoilers));
      }
    } catch (err) {
      console.error("Could not refresh movie details:", err);
    }
  }

  async function ensureLocalMovieForFeedback() {
    if (localMovieId) return localMovieId;
    const tmdbId = selectedMovie?.tmdbId ?? selectedMovie?.tmdb_id ?? movieDetails?.tmdb_id ?? movieDetails?.id;
    if (!tmdbId) throw new Error("The movie's TMDB ID is missing. Please close the details and search again.");

    const response = await fetch(`${API_BASE_URL}/movies/import/${encodeURIComponent(tmdbId)}`, { method: "POST" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.detail || "Could not prepare this movie for your rating or review.");
    const id = data.movie_id ?? data.id;
    if (id == null) throw new Error("The movie was prepared, but the server did not return its CineLog ID.");
    setLocalMovieId(id);
    return id;
  }

  async function handleSaveRating() {
    if (!currentUser || !accessToken) { openAuth("login"); return; }
    if (userRating === "") {
      setRatingReviewError("Choose a rating first.");
      return;
    }
    setRatingReviewLoading(true);
    setRatingReviewError("");
    setRatingReviewMessage("");
    try {
      const targetMovieId = await ensureLocalMovieForFeedback();
      const request = (method) => fetch(`${API_BASE_URL}/ratings/movies/${targetMovieId}`, {
        method,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ rating: Number(userRating) }),
      });
      let response = await request("POST");
      let data = await response.json().catch(() => ({}));
      if (response.status === 409) {
        response = await request("PUT");
        data = await response.json().catch(() => ({}));
      }
      if (!response.ok) throw new Error(data.detail || "Could not save your rating.");
      setRatingReviewMessage("Your rating has been saved.");
      const detailsResponse = await fetch(`${API_BASE_URL}/movies/${targetMovieId}/details`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const detailsData = await detailsResponse.json().catch(() => ({}));
      if (detailsResponse.ok) {
        setMovieDetails((previous) => ({ ...(previous || {}), ...detailsData }));
        setUserRating(detailsData.user_rating == null ? String(userRating) : String(detailsData.user_rating));
      }
    } catch (err) {
      setRatingReviewError(err.message || "Could not save your rating.");
    } finally {
      setRatingReviewLoading(false);
    }
  }

  async function reloadMovieReviews(movieId = localMovieId) {
    if (!movieId) return;
    const response = await fetch(`${API_BASE_URL}/reviews/movies/${movieId}`);
    const data = await response.json().catch(() => []);
    if (response.ok) setMovieReviews(Array.isArray(data) ? data : (data.reviews || []));
  }

  function ownReview() {
    if (!currentUser) return undefined;
    return movieReviews
      .filter((review) =>
        String(review.user_id ?? review.user?.id ?? "") === String(currentUser.id) ||
        (currentUser.username && review.username === currentUser.username)
      )
      .sort((a, b) => new Date(b.updated_at || b.created_at || 0) - new Date(a.updated_at || a.created_at || 0))[0];
  }

  async function handleSaveReview() {
    if (!currentUser || !accessToken) { openAuth("login"); return; }
    if (!reviewText.trim()) {
      setRatingReviewError("Write a review before saving.");
      return;
    }
    setRatingReviewLoading(true);
    setRatingReviewError("");
    setRatingReviewMessage("");
    try {
      const targetMovieId = await ensureLocalMovieForFeedback();
      const existing = ownReview();
      const response = await fetch(
        existing ? `${API_BASE_URL}/reviews/movies/${existing.id}` : `${API_BASE_URL}/reviews/movies/${targetMovieId}`,
        {
          method: existing ? "PUT" : "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
          body: JSON.stringify({ review_text: reviewText.trim(), contains_spoilers: containsSpoilers }),
        }
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.detail || "Could not save your review.");
      setRatingReviewMessage("Your review has been saved.");
      await reloadMovieReviews(targetMovieId);
      const detailsResponse = await fetch(`${API_BASE_URL}/movies/${targetMovieId}/details`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const detailsData = await detailsResponse.json().catch(() => ({}));
      if (detailsResponse.ok) setMovieDetails((previous) => ({ ...(previous || {}), ...detailsData }));
    } catch (err) {
      setRatingReviewError(err.message || "Could not save your review.");
    } finally {
      setRatingReviewLoading(false);
    }
  }

  async function handleDeleteRating() {
    if (!localMovieId || !accessToken) return;
    setRatingReviewLoading(true);
    setRatingReviewError("");
    setRatingReviewMessage("");
    try {
      const response = await fetch(`${API_BASE_URL}/ratings/movies/${localMovieId}`, {
        method: "DELETE", headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.detail || "Could not delete your rating.");
      setUserRating("");
      setRatingReviewMessage("Your rating has been deleted.");
      await refreshLocalMovieDetails();
    } catch (err) {
      setRatingReviewError(err.message || "Could not delete your rating.");
    } finally {
      setRatingReviewLoading(false);
    }
  }

  async function handleDeleteReview() {
    const existing = ownReview();
    if (!existing || !accessToken) return;
    setRatingReviewLoading(true);
    setRatingReviewError("");
    setRatingReviewMessage("");
    try {
      const response = await fetch(`${API_BASE_URL}/reviews/movies/${existing.id}`, {
        method: "DELETE", headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.detail || "Could not delete your review.");
      setReviewText("");
      setContainsSpoilers(false);
      setRatingReviewMessage("Your review has been deleted.");
      await reloadMovieReviews();
      await refreshLocalMovieDetails();
    } catch (err) {
      setRatingReviewError(err.message || "Could not delete your review.");
    } finally {
      setRatingReviewLoading(false);
    }
  }

  function closeMovieDetails() {
    setSelectedMovie(null);
    setMovieDetails(null);
    setDetailsError("");
    setDetailsLoading(false);
    setLocalMovieId(null);
    setLocalTVShowId(null);
    setRatingReviewError("");
    setRatingReviewMessage("");
  }

  async function createWatchLog() {
    if (!accessToken) {
      setWatchLogError("Sign in to add a diary entry.");
      return;
    }
    const isTV = selectedMovie?.mediaType === "tv";
    const isSeries = isTV && watchLogTarget === "series";
    const isSeason = isTV && watchLogTarget === "season";
    const targetId = !isTV ? localMovieId : isSeries ? localTVShowId : isSeason ? selectedSeasonId : selectedEpisodeId;
    if (!targetId) {
      setWatchLogError(!isTV
        ? "This movie could not be identified. Close and reopen it, then try again."
        : isSeries
          ? "This TV show could not be identified. Close and reopen it, then try again."
          : isSeason ? "Choose a season first." : "Choose a season and episode first.");
      return;
    }
    if (!watchLogForm.watched_at) {
      setWatchLogError("Choose the date you watched it.");
      return;
    }
    setWatchLogLoading(true);
    setWatchLogError("");
    setWatchLogMessage("");
    try {
      const payload = {
        watched_at: `${watchLogForm.watched_at}T12:00:00`,
        rating: watchLogForm.rating === "" ? null : Number(watchLogForm.rating),
        review: watchLogForm.review.trim() || null,
        notes: watchLogForm.notes.trim() || null,
        rewatch: Boolean(watchLogForm.rewatch),
      };
      const endpoint = !isTV ? `/diary/movies/${targetId}` : isSeries ? `/diary/tv-shows/${targetId}` : isSeason ? `/diary/seasons/${targetId}` : `/diary/episodes/${targetId}`;
      const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify(payload),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.detail || `Could not log this watch (HTTP ${response.status}).`);
      setWatchLogMessage(isSeries ? `Series logged. ${data.episodes_marked_watched ?? 0} episode(s) added to your watch history.` : isSeason ? `Season logged. ${data.episodes_marked_watched ?? 0} episode(s) added to your watch history.` : "Watch added to your diary.");
      setWatchLogForm({ watched_at: new Date().toISOString().slice(0, 10), rating: "", review: "", notes: "", rewatch: false });
      await loadDiary();
    } catch (error) {
      setWatchLogError(error.message || "Could not add this diary entry.");
    } finally {
      setWatchLogLoading(false);
    }
  }

  const loadDiary = useCallback(async () => {
    if (!accessToken) {
      setDiaryEntries([]);
      setDiaryError("Sign in to view your personal diary.");
      return;
    }
    setDiaryLoading(true);
    setDiaryError("");
    try {
      const response = await fetch(`${API_BASE_URL}/diary/`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = await response.json().catch(() => []);
      if (!response.ok) throw new Error(data.detail || `Could not load diary (${response.status})`);
      setDiaryEntries(Array.isArray(data) ? data : []);
    } catch (err) {
      setDiaryError(err.message || "Could not load your diary.");
    } finally {
      setDiaryLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    // This effect intentionally starts the diary request when its tab is opened.
    if (activeTab === "Diary") loadDiary();
  }, [activeTab, loadDiary]);

  function beginDiaryEdit(entry) {
    setEditingDiaryId(entry.id);
    setDiaryEditForm({
      watched_at: entry.watched_at ? String(entry.watched_at).slice(0, 10) : "",
      rating: entry.rating == null ? "" : String(entry.rating),
      review: entry.review || "",
      notes: entry.notes || "",
      rewatch: Boolean(entry.rewatch),
    });
    setDiaryError("");
    setDiaryMessage("");
  }

  async function saveDiaryEdit(entryId) {
    if (!accessToken) return setDiaryError("Sign in to edit diary entries.");
    setDiaryError("");
    setDiaryMessage("");
    const payload = {
      watched_at: diaryEditForm.watched_at || undefined,
      rating: diaryEditForm.rating === "" ? undefined : Number(diaryEditForm.rating),
      review: diaryEditForm.review,
      notes: diaryEditForm.notes,
      rewatch: diaryEditForm.rewatch,
    };
    try {
      const response = await fetch(`${API_BASE_URL}/diary/${entryId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify(payload),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.detail || `Could not update entry (${response.status})`);
      setDiaryMessage("Diary entry updated.");
      setEditingDiaryId(null);
      await loadDiary();
    } catch (err) {
      setDiaryError(err.message || "Could not update diary entry.");
    }
  }

  async function deleteDiaryEntry(entryId) {
    if (!accessToken) return setDiaryError("Sign in to delete diary entries.");
    if (!window.confirm("Delete this diary entry? This cannot be undone.")) return;
    setDiaryError("");
    setDiaryMessage("");
    try {
      const response = await fetch(`${API_BASE_URL}/diary/${entryId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.detail || `Could not delete entry (${response.status})`);
      setDiaryEntries((entries) => entries.filter((entry) => entry.id !== entryId));
      setDiaryMessage("Diary entry deleted.");
    } catch (err) {
      setDiaryError(err.message || "Could not delete diary entry.");
    }
  }

  const loadProfileDashboard = useCallback(async () => {
    if (!accessToken) {
      setProfileError("Sign in to view your profile and statistics.");
      return;
    }
    setProfileLoading(true);
    setProfileError("");
    setProfileMessage("");
    const headers = { Authorization: `Bearer ${accessToken}` };
    const endpoints = [
      "/users/me/stats",
      "/users/me/stats/monthly",
      "/users/me/stats/genres",
      "/users/me/stats/watch-time",
      "/users/me/stats/streaks",
      "/users/me/stats/most-watched-movies",
      "/users/me/stats/most-watched-shows",
      "/users/me/stats/recently-watched?limit=8",
    ];
    try {
      const results = await Promise.all(endpoints.map(async (path) => {
        const response = await fetch(`${API_BASE_URL}${path}`, { headers });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.detail || `Could not load ${path} (${response.status}).`);
        return data;
      }));
      setProfileStats(results[0]);
      setProfileMonthly(results[1].monthly_stats || []);
      setProfileGenres(results[2].genre_stats || []);
      setProfileWatchTime(results[3]);
      setProfileStreaks(results[4]);
      setProfileTopMovies(results[5].most_watched_movies || []);
      setProfileTopShows(results[6].most_watched_shows || []);
      setProfileRecent(results[7].recently_watched || []);
      setProfileForm({
        display_name: currentUser?.display_name || "",
        bio: currentUser?.bio || "",
        avatar_url: currentUser?.avatar_url || "",
      });
    } catch (err) {
      setProfileError(err.message || "Could not load your profile statistics.");
    } finally {
      setProfileLoading(false);
    }
  }, [accessToken, currentUser]);

  useEffect(() => {
    // This effect intentionally starts the profile request when its tab is opened.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (activeTab === "Profile" && accessToken && currentUser) loadProfileDashboard();
  }, [activeTab, accessToken, currentUser, loadProfileDashboard]);

  async function saveProfile(event) {
    event?.preventDefault?.();
    if (!accessToken) { openAuth("login"); return; }
    setProfileSaving(true);
    setProfileError("");
    setProfileMessage("");
    try {
      const response = await fetch(`${API_BASE_URL}/users/me`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({
          display_name: profileForm.display_name.trim() || null,
          bio: profileForm.bio.trim() || null,
          avatar_url: profileForm.avatar_url.trim() || null,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.detail || `Could not update profile (${response.status}).`);
      setCurrentUser(data);
      setProfileMessage("Your profile has been updated.");
    } catch (err) {
      setProfileError(err.message || "Could not save your profile.");
    } finally {
      setProfileSaving(false);
    }
  }

  function getAvatarSrc(value) {
    if (!value) return "";
    if (/^https?:\/\//i.test(value) || value.startsWith("data:")) return value;
    const apiOrigin = API_BASE_URL.replace(/\/api\/?$/, "");
    return `${apiOrigin}${value.startsWith("/") ? "" : "/"}${value}`;
  }

  async function uploadAvatar(file) {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) {
      setProfileError("Choose a JPG, PNG, WEBP or GIF image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setProfileError("Profile pictures must be 5 MB or smaller.");
      return;
    }
    setAvatarUploading(true);
    setProfileError("");
    setProfileMessage("");
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch(`${API_BASE_URL}/users/me/avatar`, {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}` },
        body,
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.detail || "Could not upload profile picture.");
      setCurrentUser(data);
      setProfileForm((form) => ({ ...form, avatar_url: data.avatar_url || "" }));
      setProfileMessage("Profile picture uploaded.");
    } catch (err) {
      setProfileError(err.message || "Could not upload profile picture.");
    } finally {
      setAvatarUploading(false);
    }
  }

  async function removeAvatar() {
    setAvatarUploading(true);
    setProfileError("");
    setProfileMessage("");
    try {
      const response = await fetch(`${API_BASE_URL}/users/me/avatar`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.detail || "Could not remove profile picture.");
      setCurrentUser(data);
      setProfileForm((form) => ({ ...form, avatar_url: "" }));
      setProfileMessage("Profile picture removed.");
    } catch (err) {
      setProfileError(err.message || "Could not remove profile picture.");
    } finally {
      setAvatarUploading(false);
    }
  }

  const loadWatchlist = useCallback(async () => {
    if (!accessToken) {
      setWatchlistEntries([]);
      setWatchlistError("Sign in to view your watchlist.");
      setWatchlistLoading(false);
      return;
    }
    setWatchlistLoading(true);
    setWatchlistError("");
    setWatchlistMessage("");
    try {
      const headers = { Authorization: `Bearer ${accessToken}` };
      const [moviesResponse, showsResponse] = await Promise.all([
        fetch(`${API_BASE_URL}/watchlist/`, { headers }),
        fetch(`${API_BASE_URL}/watchlist/tv-shows`, { headers }),
      ]);
      const movieData = await moviesResponse.json().catch(() => ({}));
      const showData = await showsResponse.json().catch(() => ({}));
      if (!moviesResponse.ok) throw new Error(movieData.detail || `Could not load movie watchlist (HTTP ${moviesResponse.status}).`);
      if (!showsResponse.ok) throw new Error(showData.detail || `Could not load TV watchlist (HTTP ${showsResponse.status}).`);
      const movieEntries = (Array.isArray(movieData) ? movieData : []).filter((item) => item.movie_id != null).map((item) => ({
        ...item, kind: "movie", local_id: item.movie_id, display_title: item.title || "Untitled movie",
      }));
      const showEntries = (Array.isArray(showData) ? showData : []).filter((item) => item.tv_show_id != null).map((item) => ({
        ...item, kind: "tv", local_id: item.tv_show_id, display_title: item.name || "Untitled TV show",
      }));
      setWatchlistEntries([...movieEntries, ...showEntries].sort((a, b) => new Date(b.added_at || 0) - new Date(a.added_at || 0)));
    } catch (err) {
      setWatchlistError(err.message || "Could not load your watchlist.");
    } finally {
      setWatchlistLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    // This effect intentionally starts the watchlist request when its tab is opened.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (activeTab === "Watchlist") loadWatchlist();
  }, [activeTab, loadWatchlist]);


  const loadUserLists = useCallback(async () => {
    if (!accessToken) { setUserLists([]); setActiveListDetails(null); return; }
    setListsLoading(true); setListsError("");
    try {
      const response = await fetch(`${API_BASE_URL}/lists/mine`, { headers: { Authorization: `Bearer ${accessToken}` } });
      const data = await response.json().catch(() => []);
      if (!response.ok) throw new Error(data.detail || "Could not load your lists.");
      setUserLists(Array.isArray(data) ? data : []);
    } catch (error) { setListsError(error.message || "Could not load your lists."); }
    finally { setListsLoading(false); }
  }, [accessToken]);

  useEffect(() => {
    // This effect intentionally starts the lists request when its tab is opened.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (activeTab === "Lists") loadUserLists();
  }, [activeTab, loadUserLists]);

  async function createUserList(event) {
    event?.preventDefault?.();
    if (!accessToken) { openAuth("login"); return; }
    if (!newListForm.name.trim()) { setListsError("Enter a name for your list."); return; }
    setListActionLoading(true); setListsError(""); setListsMessage("");
    try {
      const response = await fetch(`${API_BASE_URL}/lists/`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ ...newListForm, name: newListForm.name.trim() }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.detail || "Could not create the list.");
      setNewListForm({ name: "", description: "", is_public: true });
      setListsMessage("List created successfully.");
      await loadUserLists();
      setSelectedListId(String(data.id));
      await openUserList(data.id);
    } catch (error) { setListsError(error.message || "Could not create the list."); }
    finally { setListActionLoading(false); }
  }

  async function openUserList(listId) {
    if (!accessToken) { openAuth("login"); return; }
    setListActionLoading(true); setListsError("");
    try {
      const response = await fetch(`${API_BASE_URL}/lists/${listId}`, { headers: { Authorization: `Bearer ${accessToken}` } });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.detail || "Could not open this list.");
      setActiveListDetails(data); setSelectedListId(String(listId));
    } catch (error) { setListsError(error.message || "Could not open this list."); }
    finally { setListActionLoading(false); }
  }

  async function addSelectedTitleToList() {
    if (!accessToken) { openAuth("login"); return; }
    if (!selectedListId) { setListsError("Choose a list first."); return; }
    const tmdbId = getSelectedTMDBId();
    if (!tmdbId) { setListsError("This title is missing its TMDB ID."); return; }
    const mediaType = selectedMovie?.mediaType === "tv" ? "tv" : "movie";
    setListActionLoading(true); setListsError(""); setListsMessage("");
    try {
      const response = await fetch(`${API_BASE_URL}/lists/${selectedListId}/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ tmdb_id: tmdbId, media_type: mediaType }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.status === 409) throw new Error("This title is already in that list.");
      if (!response.ok) throw new Error(data.detail || "Could not add this title to the list.");
      setListsMessage("Title added to your list.");
      await openUserList(selectedListId);
    } catch (error) { setListsError(error.message || "Could not add this title."); }
    finally { setListActionLoading(false); }
  }

  async function removeListItem(itemId) {
    if (!activeListDetails) return;
    setListActionLoading(true); setListsError("");
    try {
      const response = await fetch(`${API_BASE_URL}/lists/${activeListDetails.id}/items/${itemId}`, {
        method: "DELETE", headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.detail || "Could not remove this title.");
      await openUserList(activeListDetails.id);
    } catch (error) { setListsError(error.message || "Could not remove this title."); }
    finally { setListActionLoading(false); }
  }

  async function deleteUserList(listId) {
    if (!window.confirm("Delete this list and its items?")) return;
    setListActionLoading(true); setListsError("");
    try {
      const response = await fetch(`${API_BASE_URL}/lists/${listId}`, { method: "DELETE", headers: { Authorization: `Bearer ${accessToken}` } });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.detail || "Could not delete this list.");
      setActiveListDetails(null); setSelectedListId(""); setListsMessage("List deleted.");
      await loadUserLists();
    } catch (error) { setListsError(error.message || "Could not delete this list."); }
    finally { setListActionLoading(false); }
  }

  async function loadCommunityFeed(nextPage = false) {
    if (!accessToken) { setCommunityFeed([]); setCommunityError("Sign in to see activity from people you follow."); return; }
    const offset = nextPage ? communityOffset : 0;
    setCommunityLoading(true); setCommunityError("");
    try {
      const response = await fetch(`${API_BASE_URL}/activity/following?limit=20&offset=${offset}`, { headers: { Authorization: `Bearer ${accessToken}` } });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.detail || "Could not load the community feed.");
      const items = data.activities || [];
      setCommunityFeed((current) => nextPage ? [...current, ...items] : items);
      const newOffset = offset + items.length;
      setCommunityOffset(newOffset);
      setCommunityHasMore(newOffset < (data.total_activities || 0));
    } catch (error) { setCommunityError(error.message || "Could not load the community feed."); }
    finally { setCommunityLoading(false); }
  }

  async function searchCommunityUsers(value = communitySearch) {
    if (!accessToken) { openAuth("login"); return; }
    if (!value.trim()) { setCommunityUsers([]); return; }
    setCommunitySearchLoading(true); setCommunityError("");
    try {
      const response = await fetch(`${API_BASE_URL}/users/search?q=${encodeURIComponent(value.trim())}&limit=12`, { headers: { Authorization: `Bearer ${accessToken}` } });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.detail || "Could not search users.");
      setCommunityUsers(data.users || []);
    } catch (error) { setCommunityError(error.message || "Could not search users."); }
    finally { setCommunitySearchLoading(false); }
  }

  async function toggleFollowCommunityUser(user) {
    if (!accessToken) { openAuth("login"); return; }
    setCommunityActionUser(user.username); setCommunityError("");
    try {
      const following = Boolean(user.is_following);
      const response = await fetch(`${API_BASE_URL}/users/${following ? "unfollow" : "follow"}/${encodeURIComponent(user.username)}`, {
        method: following ? "DELETE" : "POST", headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.detail || "Could not update follow status.");
      setCommunityUsers((items) => items.map((item) => item.id === user.id ? { ...item, is_following: !following } : item));
      if (!following) await loadCommunityFeed(false);
    } catch (error) { setCommunityError(error.message || "Could not update follow status."); }
    finally { setCommunityActionUser(""); }
  }

  useEffect(() => {
    // This effect intentionally starts the feed request when its tab is opened.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (activeTab === "Community" && accessToken) loadCommunityFeed(false);
    // The loader reads the current pagination offset only when called.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, accessToken]);

  function getSelectedTMDBId() {
    const raw = selectedMovie?.tmdbId ?? selectedMovie?.tmdb_id ?? movieDetails?.tmdb_id ?? movieDetails?.id ?? selectedMovie?.id;
    const id = Number(raw);
    return Number.isInteger(id) && id > 0 ? id : null;
  }

  function currentTitleWatchlistEntry() {
    const isTV = selectedMovie?.mediaType === "tv";
    const tmdbId = getSelectedTMDBId();
    if (!tmdbId) return null;
    return watchlistEntries.find((item) => item.kind === (isTV ? "tv" : "movie") && Number(item.tmdb_id) === tmdbId) || null;
  }

  function currentTitleIsInWatchlist() {
    return Boolean(currentTitleWatchlistEntry());
  }

  async function toggleCurrentTitleWatchlist() {
    if (!accessToken) {
      setWatchlistError("Sign in to manage your watchlist.");
      openAuth("login");
      return;
    }
    const isTV = selectedMovie?.mediaType === "tv";
    const tmdbId = getSelectedTMDBId();
    if (!tmdbId) {
      setWatchlistError("This title is missing its TMDB ID. Close the details and search for it again.");
      return;
    }
    setWatchlistActionLoading(true);
    setWatchlistError("");
    setWatchlistMessage("");
    try {
      // Resolve current membership by TMDB ID. This also works if the Watchlist
      // was loaded before this title had a local CineLog record.
      await loadWatchlist();
      const headers = { Authorization: `Bearer ${accessToken}` };
      const listUrl = isTV ? `${API_BASE_URL}/watchlist/tv-shows` : `${API_BASE_URL}/watchlist/`;
      const listResponse = await fetch(listUrl, { headers });
      const listData = await listResponse.json().catch(() => ({}));
      if (!listResponse.ok) throw new Error(listData.detail || `Could not check your watchlist (HTTP ${listResponse.status}).`);
      const entries = Array.isArray(listData) ? listData : [];
      const existing = entries.find((item) => Number(item.tmdb_id) === tmdbId);
      let response;
      if (existing) {
        const localId = isTV ? existing.tv_show_id : existing.movie_id;
        if (localId == null) throw new Error("The saved watchlist item is missing its local ID. Refresh and try again.");
        response = await fetch(`${API_BASE_URL}${isTV ? `/watchlist/tv-shows/${localId}` : `/watchlist/movies/${localId}`}`, {
          method: "DELETE", headers,
        });
      } else {
        response = await fetch(`${API_BASE_URL}/watchlist/${isTV ? "tv-shows" : "movies"}/tmdb/${tmdbId}`, {
          method: "POST", headers,
        });
      }
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.detail || `Could not ${existing ? "remove from" : "add to"} watchlist (HTTP ${response.status}).`);
      setWatchlistMessage(existing ? "Removed from your watchlist." : "Added to your watchlist.");
      await loadWatchlist();
    } catch (err) {
      setWatchlistError(err.message || "Could not update your watchlist.");
    } finally {
      setWatchlistActionLoading(false);
    }
  }

  async function removeWatchlistEntry(entry) {
    if (!accessToken) return setWatchlistError("Sign in to manage your watchlist.");
    setWatchlistError("");
    setWatchlistMessage("");
    setWatchlistActionLoading(true);
    const endpoint = entry.kind === "tv" ? `/watchlist/tv-shows/${entry.local_id}` : `/watchlist/movies/${entry.local_id}`;
    try {
      const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.detail || `Could not remove title (HTTP ${response.status}).`);
      setWatchlistEntries((items) => items.filter((item) => !(item.kind === entry.kind && Number(item.local_id) === Number(entry.local_id))));
      setWatchlistMessage(`${entry.display_title} removed from your watchlist.`);
    } catch (err) {
      setWatchlistError(err.message || "Could not remove this title.");
    } finally {
      setWatchlistActionLoading(false);
    }
  }

  function handleMovieCardKeyDown(event, movie) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      handleMovieClick(movie);
    }
  }

  const detailPoster =
    movieDetails?.poster_path ?? selectedMovie?.posterPath;

  return (
    <div className="app">
      <header className="navbar">
        <a className="brand" href="#">
          <span className="brand-icon">C</span>
          CineLog<span className="brand-dot">.</span>
        </a>

        <nav className="nav-links">
          {["Discover", "Movies", "TV Shows", "Diary", "Watchlist", "Lists", "Community", "Profile"].map(
            (tab) => (
              <button
                key={tab}
                type="button"
                className={
                  activeTab === tab ? "nav-link active" : "nav-link"
                }
                onClick={() => setActiveTab(tab)}
              >
                {tab}
              </button>
            )
          )}
        </nav>

        <div className="nav-actions">
          {currentUser ? (
            <>
              <span className="nav-user-label">
                {currentUser.display_name || currentUser.username || currentUser.email}
              </span>
              <button type="button" className="auth-nav-button" onClick={handleLogout}>
                Sign out
              </button>
            </>
          ) : (
            <>
              <button type="button" className="auth-nav-button" onClick={() => openAuth("login")}>
                Sign in
              </button>
              <button type="button" className="auth-nav-button auth-nav-primary" onClick={() => openAuth("register")}>
                Join CineLog
              </button>
            </>
          )}
        </div>
      </header>

      <main className="main-content">
        <section className="hero">
          <div className="hero-copy">
            <p className="eyebrow">YOUR PERSONAL CINEMA UNIVERSE</p>

            <h1>
              Every film has a story.
              <br />
              <span>Your story starts here.</span>
            </h1>

            <p className="hero-description">
              Track what you watch. Rate what you love. Remember every story.
            </p>

            <div className="hero-actions">
              <button
                type="button"
                className="primary-button"
                onClick={() =>
                  document.getElementById("movie-search")?.focus()
                }
              >
                Explore films <span>↗</span>
              </button>

              <span className="hero-note">
                Your journey. Your ratings. Your CineLog.
              </span>
            </div>
          </div>

          <div className="hero-decoration" aria-hidden="true">
            <div className="orbit orbit-one" />
            <div className="orbit orbit-two" />
            <div className="hero-symbol">C</div>
            <span className="floating-star star-one">✦</span>
            <span className="floating-star star-two">✧</span>
          </div>
        </section>

        <section className="collection">
          <div className="section-heading">
            <div>
              <p className="eyebrow">FIND YOUR NEXT WATCH</p>

              <h2>
                {search.trim()
                  ? "Search results"
                  : activeTab === "Discover"
                    ? "Discover films"
                    : activeTab}
              </h2>
            </div>

            <label className="search-box">
              <span>⌕</span>

              <input
                id="movie-search"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={activeTab === "TV Shows" ? "Search TV shows..." : "Search films..."}
                aria-label={activeTab === "TV Shows" ? "Search TV shows" : "Search films"}
              />

              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                >
                  ×
                </button>
              )}
            </label>
          </div>

          {loading && (
            <p className="status-message">Searching CineLog...</p>
          )}

          {error && <p className="error-message">{error}</p>}

          {activeTab === "Community" ? (
            <section className="community-page" aria-label="CineLog community">
              {!currentUser ? <div className="empty-state"><span>◎</span><h3>Find your film community</h3><p>Sign in to follow CineLog members and see what they are watching.</p><button type="button" className="primary-button" onClick={() => openAuth("login")}>Sign in</button></div> : <>
                <div className="diary-page-heading"><div><p className="eyebrow">WATCH TOGETHER</p><h2>Community</h2><p>Discover CineLog members and catch up on their latest watches, ratings and reviews.</p></div><button type="button" className="primary-button" onClick={() => loadCommunityFeed(false)} disabled={communityLoading}>{communityLoading ? "Refreshing…" : "Refresh feed"}</button></div>
                <section className="community-search-panel">
                  <h3>Find people</h3>
                  <form className="community-search-row" onSubmit={(event) => { event.preventDefault(); searchCommunityUsers(); }}>
                    <input value={communitySearch} onChange={(event) => setCommunitySearch(event.target.value)} placeholder="Search by username or display name…" aria-label="Search CineLog members" />
                    <button className="primary-button" type="submit" disabled={communitySearchLoading || !communitySearch.trim()}>{communitySearchLoading ? "Searching…" : "Search"}</button>
                  </form>
                  {communityUsers.length > 0 && <div className="community-user-grid">{communityUsers.map((person) => <article className="community-user-card" key={person.id}>
                    <div className="community-user-avatar">{person.avatar_url ? <img src={getAvatarSrc(person.avatar_url)} alt="" onError={(event) => { event.currentTarget.style.display = "none"; }} /> : <span>{(person.display_name || person.username || "C").slice(0,1).toUpperCase()}</span>}</div>
                    <div className="community-user-info"><strong>{person.display_name || person.username}</strong><span>@{person.username}</span></div>
                    <button type="button" className={person.is_following ? "auth-nav-button" : "primary-button"} onClick={() => toggleFollowCommunityUser(person)} disabled={communityActionUser === person.username}>{communityActionUser === person.username ? "Please wait…" : person.is_following ? "Following" : "＋ Follow"}</button>
                  </article>)}</div>}
                  {!communitySearchLoading && communitySearch.trim() && communityUsers.length === 0 && <p className="community-empty">No members found. Try another username.</p>}
                </section>
                {communityError && <p className="error-message" role="alert">{communityError}</p>}
                <div className="community-feed-heading"><div><h3>Following activity</h3><p>Latest activity from members you follow.</p></div></div>
                {communityLoading && communityFeed.length === 0 && <p className="status-message">Loading community activity…</p>}
                {!communityLoading && communityFeed.length === 0 && !communityError && <div className="empty-state"><span>✦</span><h3>Your feed is waiting</h3><p>Search for CineLog members above and follow them. Their watches, ratings and reviews will appear here.</p></div>}
                <div className="community-feed-list">{communityFeed.map((item, index) => {
                  const title = item.movie?.title || item.show?.title || item.episode?.title || "a title";
                  const actor = item.display_name || item.username || "A CineLog member";
                  const actions = { movie_watched: "watched", episode_watched: "watched an episode of", movie_rated: "rated", show_rated: "rated", movie_reviewed: "reviewed", show_reviewed: "reviewed", movie_favorited: "added to favorites", show_favorited: "added to favorites" };
                  const dateLabel = item.created_at ? new Date(item.created_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "Recently";
                  return <article className="community-feed-card" key={`${item.activity_type}-${item.user_id}-${item.created_at}-${index}`}>
                    <div className="community-feed-avatar">{item.avatar_url ? <img src={getAvatarSrc(item.avatar_url)} alt="" onError={(event) => { event.currentTarget.style.display = "none"; }} /> : <span>{(actor || "C").slice(0,1).toUpperCase()}</span>}</div>
                    <div className="community-feed-content"><div className="community-feed-title"><strong>{actor}</strong> {actions[item.activity_type] || "updated"} <strong>{title}</strong>{item.rating != null && <span className="community-rating">★ {Number(item.rating).toFixed(1)}</span>}</div>
                      <small>{dateLabel}{item.rewatch ? " · Rewatch" : ""}</small>
                      {item.review_text && <p className="community-feed-review">{item.contains_spoilers ? "⚠ Spoiler review · " : ""}{item.review_text}</p>}
                      {item.notes && <p className="community-feed-review">{item.notes}</p>}
                    </div>
                  </article>;
                })}</div>
                {communityHasMore && <div className="community-load-more"><button type="button" className="auth-nav-button" onClick={() => loadCommunityFeed(true)} disabled={communityLoading}>{communityLoading ? "Loading…" : "Load more activity"}</button></div>}
              </>}
            </section>
          ) : activeTab === "Profile" ? (
            <section className="profile-page" aria-label="Your profile and statistics">
              {!currentUser ? (
                <div className="empty-state"><span>◉</span><h3>Your CineLog profile</h3><p>Sign in to view your profile and personal viewing statistics.</p><button type="button" className="primary-button" onClick={() => openAuth("login")}>Sign in</button></div>
              ) : <>
                <div className="profile-hero-card">
                  <div className="profile-avatar">{currentUser.avatar_url ? <img src={getAvatarSrc(currentUser.avatar_url)} alt="Profile avatar" onError={(e) => { e.currentTarget.style.display = "none"; }} /> : <span>{(currentUser.display_name || currentUser.username || "C").slice(0,1).toUpperCase()}</span>}</div>
                  <div className="profile-identity"><p className="eyebrow">YOUR CINELOG PROFILE</p><h2>{currentUser.display_name || currentUser.username}</h2><p>@{currentUser.username}</p><p>{currentUser.bio || "Add a short bio to tell people about your taste in movies and television."}</p><small>Member since {currentUser.created_at ? new Date(currentUser.created_at).toLocaleDateString(undefined, { month: "long", year: "numeric" }) : "CineLog"}</small></div>
                  <button type="button" className="auth-nav-button" onClick={() => setProfileForm({ display_name: currentUser.display_name || "", bio: currentUser.bio || "", avatar_url: currentUser.avatar_url || "" })}>Edit details below</button>
                </div>
                <div className="diary-page-heading"><div><p className="eyebrow">YOUR VIEWING HISTORY</p><h2>Statistics</h2><p>Calculated from your CineLog diary, ratings and reviews.</p></div><button type="button" className="primary-button" onClick={loadProfileDashboard} disabled={profileLoading}>{profileLoading ? "Refreshing…" : "Refresh statistics"}</button></div>
                {profileError && <p className="error-message" role="alert">{profileError}</p>}
                {profileMessage && <p className="status-message" role="status">{profileMessage}</p>}
                {profileLoading && <p className="status-message">Loading your profile statistics…</p>}
                {profileStats && <>
                  <div className="profile-stat-grid">
                    <article><strong>{profileStats.total_movies_watched ?? 0}</strong><span>Movies watched</span></article>
                    <article><strong>{profileStats.total_shows_tracked ?? 0}</strong><span>TV shows tracked</span></article>
                    <article><strong>{profileStats.total_episodes_watched ?? 0}</strong><span>Episodes watched</span></article>
                    <article><strong>{profileStats.total_diary_entries ?? 0}</strong><span>Diary entries</span></article>
                    <article><strong>{profileStats.total_reviews ?? 0}</strong><span>Reviews written</span></article>
                    <article><strong>{profileStats.total_watchlist_items ?? 0}</strong><span>Watchlist titles</span></article>
                    <article><strong>{profileStats.average_movie_rating == null ? "—" : Number(profileStats.average_movie_rating).toFixed(1)}</strong><span>Average movie rating</span></article>
                    <article><strong>{profileStats.average_show_rating == null ? "—" : Number(profileStats.average_show_rating).toFixed(1)}</strong><span>Average TV rating</span></article>
                  </div>
                  <div className="profile-stat-grid profile-stat-grid-secondary">
                    <article><strong>{profileWatchTime?.total_watch_time_hours ?? 0}h</strong><span>Estimated watch time</span></article>
                    <article><strong>{profileStreaks?.current_streak ?? 0}</strong><span>Current-day streak</span></article>
                    <article><strong>{profileStreaks?.longest_streak ?? 0}</strong><span>Longest-day streak</span></article>
                    <article><strong>{profileStreaks?.total_active_days ?? 0}</strong><span>Active days</span></article>
                  </div>
                  <div className="profile-analytics-grid">
                    <section className="profile-panel"><h3>Monthly activity</h3>{profileMonthly.length === 0 ? <p className="community-empty">No diary activity yet.</p> : <div className="profile-month-bars">{profileMonthly.slice(-12).map((item) => { const total = (item.movies_watched || 0) + (item.episodes_watched || 0); const max = Math.max(1, ...profileMonthly.slice(-12).map((x) => (x.movies_watched || 0) + (x.episodes_watched || 0))); return <div className="profile-month-column" key={`${item.year}-${item.month}`} title={`${total} logs`}><strong>{total}</strong><div className="profile-month-bar"><span style={{ height: `${Math.max(4, total / max * 100)}%` }} /></div><small>{new Date(Number(item.year), Number(item.month)-1, 1).toLocaleDateString(undefined, {month:"short"})} '{String(item.year).slice(-2)}</small></div>; })}</div>}</section>
                    <section className="profile-panel"><h3>Most watched genres</h3>{profileGenres.length === 0 ? <p className="community-empty">Genre statistics will appear as you log movies.</p> : <div className="profile-ranking-list">{profileGenres.slice(0,8).map((item) => <div key={item.genre_id}><span>{item.genre}</span><strong>{item.diary_entries}</strong></div>)}</div>}</section>
                    <section className="profile-panel"><h3>Most watched movies</h3>{profileTopMovies.length === 0 ? <p className="community-empty">No movie watches logged yet.</p> : <div className="profile-ranking-list">{profileTopMovies.slice(0,6).map((item) => <div key={item.movie_id}><span>{item.title}</span><strong>{item.watch_count}×</strong></div>)}</div>}</section>
                    <section className="profile-panel"><h3>Most watched TV shows</h3>{profileTopShows.length === 0 ? <p className="community-empty">No TV episode watches logged yet.</p> : <div className="profile-ranking-list">{profileTopShows.slice(0,6).map((item) => <div key={item.show_id}><span>{item.title}</span><strong>{item.episodes_watched} eps</strong></div>)}</div>}</section>
                  </div>
                  <section className="profile-panel profile-recent-panel"><h3>Recently watched</h3>{profileRecent.length === 0 ? <p className="community-empty">Your recent watches will appear here.</p> : <div className="profile-ranking-list">{profileRecent.slice(0,8).map((item) => <div key={item.diary_entry_id}><span>{item.type === "episode" ? `${item.show_title || "TV show"} — ${item.title}` : item.title}{item.rewatch ? " · Rewatch" : ""}</span><strong>{item.watched_at ? new Date(item.watched_at).toLocaleDateString() : "—"}</strong></div>)}</div>}</section>
                </>}
                <form className="profile-edit-form" onSubmit={saveProfile}><h3>Edit profile</h3><label>Display name<input value={profileForm.display_name} onChange={(e) => setProfileForm((f) => ({...f, display_name:e.target.value}))} maxLength={100} placeholder="Your display name" /></label><div className="avatar-upload-control"><span className="profile-field-label">Profile picture</span><div className="avatar-upload-row">{currentUser.avatar_url ? <img className="avatar-upload-preview" src={getAvatarSrc(currentUser.avatar_url)} alt="Current profile picture" /> : <div className="avatar-upload-preview avatar-upload-placeholder">{(currentUser.display_name || currentUser.username || "C").slice(0,1).toUpperCase()}</div>}<div className="avatar-upload-actions"><label className="secondary-button avatar-file-button">{avatarUploading ? "Uploading…" : "Upload from device"}<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" disabled={avatarUploading} onChange={(e) => { uploadAvatar(e.target.files?.[0]); e.target.value = ""; }} /></label>{currentUser.avatar_url && <button type="button" className="auth-nav-button" onClick={removeAvatar} disabled={avatarUploading}>Remove picture</button>}</div></div><label>Or use an image URL<input type="text" inputMode="url" value={profileForm.avatar_url.startsWith("/uploads/avatars/") ? "" : profileForm.avatar_url} onChange={(e) => setProfileForm((f) => ({...f, avatar_url:e.target.value}))} placeholder="https://…" /></label><small>JPG, PNG, WEBP or GIF · Maximum 5 MB</small></div><label>Bio<textarea rows={3} maxLength={500} value={profileForm.bio} onChange={(e) => setProfileForm((f) => ({...f, bio:e.target.value}))} placeholder="Tell people about your movie and TV tastes" /></label><button type="submit" className="primary-button" disabled={profileSaving}>{profileSaving ? "Saving…" : "Save profile"}</button></form>
              </>}
            </section>
          ) : activeTab === "Lists" ? (
            <section className="lists-page" aria-label="Your custom lists">
              <div className="diary-page-heading">
                <div><p className="eyebrow">YOUR COLLECTIONS</p><h2>My Lists</h2><p>Build collections of movies and TV shows.</p></div>
                <button type="button" className="primary-button" onClick={loadUserLists} disabled={listsLoading}>{listsLoading ? "Refreshing…" : "Refresh lists"}</button>
              </div>
              {listsError && <p className="error-message" role="alert">{listsError}</p>}
              {listsMessage && <p className="status-message" role="status">{listsMessage}</p>}
              <form className="list-create-form" onSubmit={createUserList}>
                <h3>Create a list</h3>
                <input value={newListForm.name} onChange={(e) => setNewListForm((f) => ({...f, name:e.target.value}))} placeholder="List name (e.g. Best Sci-Fi Films)" maxLength={150} required />
                <textarea value={newListForm.description} onChange={(e) => setNewListForm((f) => ({...f, description:e.target.value}))} placeholder="Description (optional)" rows={2} />
                <label className="spoiler-checkbox"><input type="checkbox" checked={newListForm.is_public} onChange={(e) => setNewListForm((f) => ({...f, is_public:e.target.checked}))} /> Public list</label>
                <button type="submit" className="primary-button" disabled={listActionLoading || !newListForm.name.trim()}>{listActionLoading ? "Creating…" : "＋ Create list"}</button>
              </form>
              <div className="lists-layout">
                <div className="lists-sidebar">
                  <h3>Your collections</h3>
                  {listsLoading && <p className="status-message">Loading lists…</p>}
                  {!listsLoading && userLists.length === 0 && <p className="community-empty">You haven't created any lists yet.</p>}
                  {userLists.map((item) => <button key={item.id} type="button" className={`list-select-button ${String(item.id) === selectedListId ? "active" : ""}`} onClick={() => openUserList(item.id)}><strong>{item.name}</strong><span>{item.is_public ? "Public" : "Private"}</span></button>)}
                </div>
                <div className="lists-detail">
                  {!activeListDetails ? <div className="empty-state"><span>▤</span><h3>Select a list</h3><p>Choose one of your collections to view its titles.</p></div> : <>
                    <div className="diary-page-heading"><div><h2>{activeListDetails.name}</h2><p>{activeListDetails.description || "No description"} · {activeListDetails.is_public ? "Public" : "Private"}</p></div><button type="button" className="auth-nav-button" onClick={() => deleteUserList(activeListDetails.id)} disabled={listActionLoading}>Delete list</button></div>
                    <p className="community-summary">{activeListDetails.items?.length || 0} titles</p>
                    {!activeListDetails.items?.length ? <p className="community-empty">This list is empty. Open a movie or TV show and add it to this list.</p> : <div className="list-items-grid">{activeListDetails.items.map((item) => <article className="list-item-card" key={item.id}><strong>{item.movie?.title || item.show?.title || "Untitled"}</strong><span>{item.movie ? "MOVIE" : "TV SHOW"}</span><button type="button" className="auth-nav-button" onClick={() => removeListItem(item.id)} disabled={listActionLoading}>Remove</button></article>)}</div>}
                  </>}
                </div>
              </div>
            </section>
          ) : activeTab === "Watchlist" ? (
            <section className="watchlist-page" aria-label="Your watchlist">
              <div className="diary-page-heading">
                <div><p className="eyebrow">SAVE FOR LATER</p><h2>My Watchlist</h2><p>Movies and TV shows you want to watch.</p></div>
                <button type="button" className="primary-button" onClick={loadWatchlist} disabled={watchlistLoading}>{watchlistLoading ? "Refreshing…" : "Refresh watchlist"}</button>
              </div>
              {watchlistError && <p className="error-message" role="alert">{watchlistError}</p>}
              {watchlistMessage && <p className="status-message" role="status">{watchlistMessage}</p>}
              {watchlistLoading && <p className="status-message">Loading your watchlist…</p>}
              {!watchlistLoading && !watchlistError && watchlistEntries.length === 0 && <div className="empty-state"><span>＋</span><h3>Your watchlist is empty</h3><p>Search for any movie or TV show and add it directly to your watchlist.</p><button type="button" className="primary-button" onClick={() => setActiveTab("Discover")}>Discover titles</button></div>}
              <div className="watchlist-grid">
                {watchlistEntries.map((entry) => {
                  const poster = entry.poster_path;
                  return <article className="watchlist-card" key={`${entry.kind}-${entry.local_id}`}>
                    <div className="watchlist-poster">{poster ? <img src={poster.startsWith("http") ? poster : `${TMDB_IMAGE_BASE}${poster}`} alt={`${entry.display_title} poster`} loading="lazy" onError={(event) => { event.currentTarget.style.display = "none"; }} /> : <span>{entry.kind === "tv" ? "📺" : "🎬"}</span>}</div>
                    <div className="watchlist-card-content"><span className="watchlist-kind">{entry.kind === "tv" ? "TV SHOW" : "MOVIE"}</span><h3>{entry.display_title}</h3>{entry.kind === "tv" && <p className="watchlist-progress">{entry.watched_episodes ?? 0} / {entry.total_episodes ?? 0} episodes watched{entry.progress_percentage != null ? ` · ${Number(entry.progress_percentage).toFixed(0)}%` : ""}</p>}<p className="watchlist-added">Added {entry.added_at ? new Date(entry.added_at).toLocaleDateString() : "to your list"}</p><button type="button" className="auth-nav-button" onClick={() => removeWatchlistEntry(entry)} disabled={watchlistActionLoading}>Remove</button></div>
                  </article>;
                })}
              </div>
            </section>
          ) : activeTab === "Diary" ? (
            <section className="diary-page" aria-label="Your diary">
              <div className="diary-page-heading">
                <div><p className="eyebrow">YOUR WATCH HISTORY</p><h2>Your Diary</h2><p>Movies and episodes you've logged, newest first.</p></div>
                <button type="button" className="primary-button" onClick={loadDiary} disabled={diaryLoading}>{diaryLoading ? "Refreshing…" : "Refresh diary"}</button>
              </div>
              {diaryError && <p className="error-message">{diaryError}</p>}
              {diaryMessage && <p className="status-message">{diaryMessage}</p>}
              {diaryLoading && <p className="status-message">Loading your diary…</p>}
              {!diaryLoading && !diaryError && diaryEntries.length === 0 && (
                <div className="empty-state"><span>▤</span><h3>Your diary is empty</h3><p>Once you log a movie or episode, your watch history will appear here.</p></div>
              )}
              <div className="diary-entry-list">
                {diaryEntries.map((entry) => {
                  const isSeries = Boolean(entry.tv_show_id) && !entry.season_id && !entry.episode_id;
                  const isSeason = Boolean(entry.season_id);
                  const isEpisode = Boolean(entry.episode_id);
                  const title = isSeries
                    ? `${entry.show_title || "TV show"} — Complete series`
                    : isSeason
                      ? `${entry.show_title || "TV show"} — ${entry.season_name || `Season ${entry.season_number ?? ""}`}`
                      : entry.title || entry.episode_name || "Untitled entry";
                  return <article className="diary-entry-card" key={entry.id}>
                    <div className="diary-entry-main">
                      <div className="diary-entry-icon">{isEpisode || isSeason || isSeries ? "📺" : "🎬"}</div>
                      <div className="diary-entry-content">
                        <div className="diary-entry-title-row"><h3>{title}</h3>{entry.rating != null && <span className="movie-rating">★ {Number(entry.rating).toFixed(1)}</span>}</div>
                        <p className="diary-entry-meta">{isSeries ? "Complete TV series" : isSeason ? "TV season" : isEpisode ? `Episode ${entry.episode_number ?? ""}` : "Movie"}{entry.watched_at ? ` · Watched ${String(entry.watched_at).slice(0, 10)}` : ""}{entry.rewatch ? " · Rewatch" : ""}</p>
                        {entry.review && <p className="diary-entry-review">{entry.review}</p>}
                        {entry.notes && <p className="diary-entry-notes"><strong>Notes:</strong> {entry.notes}</p>}
                      </div>
                    </div>
                    {editingDiaryId === entry.id ? <div className="diary-edit-form">
                      <label>Watched on<input type="date" value={diaryEditForm.watched_at} onChange={(e) => setDiaryEditForm((f) => ({...f, watched_at:e.target.value}))}/></label>
                      <label>Rating<select value={diaryEditForm.rating} onChange={(e) => setDiaryEditForm((f) => ({...f, rating:e.target.value}))}><option value="">No rating</option>{[0.5,1,1.5,2,2.5,3,3.5,4,4.5,5].map((r) => <option key={r} value={r}>{r} / 5</option>)}</select></label>
                      <label>Review<textarea rows="2" value={diaryEditForm.review} onChange={(e) => setDiaryEditForm((f) => ({...f, review:e.target.value}))}/></label>
                      <label>Notes<textarea rows="2" value={diaryEditForm.notes} onChange={(e) => setDiaryEditForm((f) => ({...f, notes:e.target.value}))}/></label>
                      <label className="diary-rewatch-label"><input type="checkbox" checked={diaryEditForm.rewatch} onChange={(e) => setDiaryEditForm((f) => ({...f, rewatch:e.target.checked}))}/> Rewatch</label>
                      <div className="diary-entry-actions"><button type="button" className="primary-button" onClick={() => saveDiaryEdit(entry.id)}>Save changes</button><button type="button" className="auth-nav-button" onClick={() => setEditingDiaryId(null)}>Cancel</button></div>
                    </div> : <div className="diary-entry-actions"><button type="button" className="auth-nav-button" onClick={() => beginDiaryEdit(entry)}>Edit</button><button type="button" className="auth-nav-button" onClick={() => deleteDiaryEntry(entry.id)}>Delete</button></div>}
                  </article>;
                })}
              </div>
            </section>
          ) : <>
          {!loading && !error && movies.length === 0 && (
            <div className="empty-state">
              <span>⌕</span>
              <h3>No films found</h3>
              <p>Try another title.</p>
            </div>
          )}

          {!loading && !error && movies.length > 0 && (
            <div className="movie-grid">
              {movies.map((movie, index) => (
                <article
                  className="movie-card"
                  key={`${movie.id}-${index}`}
                  onClick={() => handleMovieClick(movie)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(event) =>
                    handleMovieCardKeyDown(event, movie)
                  }
                  aria-label={`View details for ${movie.title}`}
                >
                  <div
                    className={`movie-poster poster-${(index % 6) + 1}`}
                  >
                    {movie.posterPath ? (
                      <img
                        className="poster-image"
                        src={
                          movie.posterPath.startsWith("http")
                            ? movie.posterPath
                            : `${TMDB_IMAGE_BASE}${movie.posterPath}`
                        }
                        alt={`${movie.title} poster`}
                        loading="lazy"
                        onError={(event) => {
                          event.currentTarget.style.display = "none";
                        }}
                      />
                    ) : (
                      <span className="poster-emoji">
                        {movie.emoji}
                      </span>
                    )}

                    {movie.year && (
                      <span className="poster-year">{movie.year}</span>
                    )}
                  </div>

                  <div className="movie-info">
                    <div className="movie-title-row">
                      <h3>{movie.title}</h3>

                      {movie.rating != null && (
                        <span className="movie-rating">
                          ★ {Number(movie.rating).toFixed(1)}
                        </span>
                      )}
                    </div>

                    <p>
                      {movie.year || "Release year unknown"}
                      <span> · </span>
                      {movie.genre}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          )}
          </>}
        </section>
      </main>

      {selectedMovie && (
        <div
          className="details-overlay"
          onClick={closeMovieDetails}
        >
          <section
            className="details-panel"
            role="dialog"
            aria-modal="true"
            aria-label={`${selectedMovie.title} details`}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="details-close"
              onClick={closeMovieDetails}
              aria-label="Close movie details"
            >
              ×
            </button>

            {detailsLoading && (
              <p className="status-message">
                Loading movie details...
              </p>
            )}

            {detailsError && (
              <p className="error-message">{detailsError}</p>
            )}

            {!detailsLoading && !detailsError && movieDetails && (
              <div className="details-content">
                {detailPoster && (
                  <img
                    className="details-poster"
                    src={
                      detailPoster.startsWith("http")
                        ? detailPoster
                        : `${TMDB_IMAGE_BASE}${detailPoster}`
                    }
                    alt={`${movieDetails.title ?? movieDetails.name ?? selectedMovie.title} poster`}
                  />
                )}

                <div className="details-info">
                  <p className="eyebrow">{selectedMovie.mediaType === "tv" ? "CINELOG TV SHOW DETAILS" : "CINELOG MOVIE DETAILS"}</p>

                  <h2>
                    {movieDetails.title ?? movieDetails.name ?? selectedMovie.title}
                  </h2>

                  <p className="details-meta">
                    {(movieDetails.release_date || movieDetails.first_air_date) || "Release date unavailable"}
                    {movieDetails.runtime ? ` · ${movieDetails.runtime} min` : ""}
                    {selectedMovie.mediaType === "tv" && movieDetails.number_of_seasons
                      ? ` · ${movieDetails.number_of_seasons} season${movieDetails.number_of_seasons === 1 ? "" : "s"}`
                      : ""}
                  </p>

                  {movieDetails.vote_average != null && (
                    <p className="details-rating">
                      ★ {Number(movieDetails.vote_average).toFixed(1)} / 10
                    </p>
                  )}

                  {Array.isArray(movieDetails.genres) &&
                    movieDetails.genres.length > 0 && (
                      <div className="details-genres">
                        {movieDetails.genres.map((genre) => (
                          <span key={genre.id ?? genre.name}>
                            {genre.name}
                          </span>
                        ))}
                      </div>
                    )}

                  <div className="watchlist-detail-actions">
                    {currentUser ? <button type="button" className="primary-button" onClick={toggleCurrentTitleWatchlist} disabled={watchlistActionLoading || !getSelectedTMDBId()}>{watchlistActionLoading ? "Updating watchlist…" : currentTitleIsInWatchlist() ? "Remove from watchlist" : "＋ Add to watchlist"}</button> : <button type="button" className="primary-button" onClick={() => openAuth("login")}>Sign in to use watchlist</button>}
                    {currentUser && !getSelectedTMDBId() && <p className="community-summary">This title is missing its TMDB ID. Please search for it again.</p>}
                    {watchlistError && <p className="error-message" role="alert">{watchlistError}</p>}
                    {watchlistMessage && <p className="status-message" role="status">{watchlistMessage}</p>}
                  </div>
                  {currentUser && (
                    <div className="list-detail-actions">
                      <label htmlFor="add-title-to-list">Add to a custom list</label>
                      <div className="rating-action-row">
                        <select id="add-title-to-list" value={selectedListId} onChange={(e) => setSelectedListId(e.target.value)}>
                          <option value="">Choose a list</option>
                          {userLists.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                        </select>
                        <button type="button" className="auth-nav-button" onClick={addSelectedTitleToList} disabled={listActionLoading || !selectedListId}>{listActionLoading ? "Adding…" : "Add to list"}</button>
                        <button type="button" className="auth-nav-button" onClick={() => { setActiveTab("Lists"); loadUserLists(); }}>Manage lists</button>
                      </div>
                      {listsError && <p className="error-message" role="alert">{listsError}</p>}
                      {listsMessage && <p className="status-message" role="status">{listsMessage}</p>}
                    </div>
                  )}

                  <h3>Overview</h3>

                  <p className="details-overview">
                    {movieDetails.overview || "No overview available."}
                  </p>

                  {selectedMovie.mediaType === "tv" && (
                    <section className="movie-community-section tv-rating-section">
                      <h3>Your TV-show rating</h3>
                      <p className="community-summary">Rate this series from 0.5 to 5 stars. This is separate from your written review.</p>
                      {currentUser ? (
                        <div className="movie-feedback-form">
                          <label className="feedback-label" htmlFor="cinelog-tv-rating">Your rating</label>
                          <div className="rating-action-row">
                            <select id="cinelog-tv-rating" value={tvUserRating} onChange={(event) => setTvUserRating(event.target.value)} disabled={tvRatingLoading}>
                              <option value="">Choose rating</option>
                              {[0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5].map((value) => <option key={value} value={value}>{value.toFixed(1)} / 5</option>)}
                            </select>
                            <button type="button" className="primary-button" onClick={handleSaveTVRating} disabled={tvRatingLoading || !tvUserRating}>{tvRatingLoading ? "Saving..." : "Save rating"}</button>
                            {tvUserRating && <button type="button" className="secondary-button" onClick={handleDeleteTVRating} disabled={tvRatingLoading}>Remove</button>}
                          </div>
                        </div>
                      ) : (
                        <div className="signin-prompt"><p>Sign in to rate this TV show.</p><button type="button" className="primary-button feedback-button" onClick={() => openAuth("login")}>Sign in to rate</button></div>
                      )}
                      {tvRatingError && <p className="error-message" role="alert">{tvRatingError}</p>}
                      {tvRatingMessage && <p className="status-message" role="status">{tvRatingMessage}</p>}
                    </section>
                  )}

                  {selectedMovie.mediaType === "tv" && (
                    <section className="movie-community-section tv-review-section">
                      <h3>TV Show Reviews</h3>
                      <p className="community-summary">Write a review for the whole series, a specific season, or an individual episode.</p>

                      <label className="feedback-label" htmlFor="tv-review-scope">Review scope</label>
                      <select id="tv-review-scope" value={reviewScope} onChange={async (event) => {
                        const scope = event.target.value;
                        setReviewScope(scope); setTVReviewText(""); setTVContainsSpoilers(false); setTvReviewError(""); setTvReviewMessage("");
                        try { if (scope === "overall") await loadScopedTVReviews("overall"); else if (scope === "season" && selectedSeasonId) await loadScopedTVReviews("season", selectedSeasonId, ""); else if (scope === "episode" && selectedEpisodeId) await loadScopedTVReviews("episode", "", selectedEpisodeId); } catch (error) { setTvReviewError(error.message); }
                      }}>
                        <option value="overall">Overall series</option>
                        <option value="season">Season</option>
                        <option value="episode">Episode</option>
                      </select>

                      {(reviewScope === "season" || reviewScope === "episode") && (
                        <>
                          <label className="feedback-label" htmlFor="tv-review-season">Season</label>
                          <select id="tv-review-season" value={selectedSeasonId} onChange={async (event) => {
                            const id = event.target.value; setSelectedSeasonId(id); setSelectedEpisodeId(""); setTvEpisodes([]); setEpisodeReviews([]); setTVReviewText("");
                            const season = tvSeasons.find((item) => String(item.season_id ?? item.id) === id);
                            if (id && localTVShowId && season) {
                              try { if (reviewScope === "season") await loadScopedTVReviews("season", id, ""); if (reviewScope === "episode") await loadTVEpisodes(localTVShowId, season.season_number); } catch (error) { setTvReviewError(error.message); }
                            }
                          }}>
                            <option value="">Choose a season</option>
                            {tvSeasons.map((season) => <option key={season.season_id ?? season.id} value={season.season_id ?? season.id}>{season.name || `Season ${season.season_number}`}</option>)}
                          </select>
                        </>
                      )}

                      {reviewScope === "episode" && (
                        <>
                          <label className="feedback-label" htmlFor="tv-review-episode">Episode</label>
                          <select id="tv-review-episode" value={selectedEpisodeId} disabled={!selectedSeasonId || episodesLoading} onChange={async (event) => {
                            const id = event.target.value; setSelectedEpisodeId(id); setTVReviewText("");
                            if (id) { try { await loadScopedTVReviews("episode", "", id); } catch (error) { setTvReviewError(error.message); } }
                          }}>
                            <option value="">{episodesLoading ? "Loading episodes..." : tvEpisodes.length ? "Choose an episode" : selectedSeasonId ? "No episodes loaded — check the error above" : "Choose a season first"}</option>
                            {tvEpisodes.map((episode) => <option key={episode.id ?? episode.episode_id} value={episode.id ?? episode.episode_id}>{episode.episode_number != null ? `E${episode.episode_number} · ` : ""}{episode.name || episode.title || `Episode ${episode.episode_number ?? ""}`}</option>)}
                          </select>
                        </>
                      )}

                      {seasonsLoading && <p className="status-message">Loading seasons...</p>}
                      {seasonsError && <p className="error-message" role="alert">{seasonsError}</p>}
                      {currentUser ? (
                        <div className="movie-feedback-form">
                          <label className="feedback-label" htmlFor="cinelog-tv-review">Your review</label>
                          <textarea id="cinelog-tv-review" value={tvReviewText} onChange={(event) => setTVReviewText(event.target.value)} placeholder={reviewScope === "overall" ? "What do you think of this series overall?" : reviewScope === "season" ? "What did you think of this season?" : "What did you think of this episode?"} rows={4} disabled={tvReviewLoading} />
                          <label className="spoiler-checkbox"><input type="checkbox" checked={tvContainsSpoilers} onChange={(event) => setTVContainsSpoilers(event.target.checked)} disabled={tvReviewLoading} /> This review contains spoilers</label>
                          <button type="button" className="primary-button feedback-button" onClick={handleSaveTVReview} disabled={tvReviewLoading || !tvReviewText.trim() || (reviewScope === "season" && !selectedSeasonId) || (reviewScope === "episode" && !selectedEpisodeId)}>{tvReviewLoading ? "Saving..." : getCurrentTVReview() ? "Update review" : "Publish review"}</button>
                        </div>
                      ) : (
                        <div className="signin-prompt"><p>Sign in to write TV show, season, and episode reviews.</p><button type="button" className="primary-button feedback-button" onClick={() => openAuth("login")}>Sign in to review</button></div>
                      )}
                      {tvReviewError && <p className="error-message" role="alert">{tvReviewError}</p>}
                      {tvReviewMessage && <p className="status-message" role="status">{tvReviewMessage}</p>}
                      <div className="community-reviews">
                        <h3>{reviewScope === "overall" ? "Overall reviews" : reviewScope === "season" ? "Season reviews" : "Episode reviews"}</h3>
                        {(() => { const reviews = reviewScope === "overall" ? tvShowReviews : reviewScope === "season" ? seasonReviews : episodeReviews; return reviews.length === 0 ? <p className="community-empty">No reviews for this scope yet.</p> : reviews.map((review) => <article className="community-review" key={review.id}><div className="community-review-heading"><strong>{review.display_name || review.username || review.user?.display_name || "CineLog member"}</strong>{review.contains_spoilers && <span className="spoiler-tag">Contains spoilers</span>}</div><p>{review.review_text || review.review || ""}</p>{reviewScope === "overall" && <ReviewInteractions reviewType="show" reviewId={review.id} token={accessToken} currentUser={currentUser} openAuth={openAuth} />}</article>); })()}
                      </div>
                    </section>
                  )}

                  {ratingReviewMessage && <p className="status-message" role="status">{ratingReviewMessage}</p>}

                  <section className="movie-community-section watch-log-section">
                    <h3>Log a watch</h3>
                    <p className="community-summary">Add this movie or a selected TV episode to your personal diary. This is separate from your overall title rating.</p>
                    {!currentUser ? (
                      <div className="signin-prompt"><p>Sign in to add a diary entry.</p><button type="button" className="primary-button feedback-button" onClick={() => openAuth("login")}>Sign in to log a watch</button></div>
                    ) : (
                      <div className="movie-feedback-form">
                        {selectedMovie.mediaType === "tv" && <>
                          <label className="feedback-label" htmlFor="watch-log-target">What did you watch?</label>
                          <select id="watch-log-target" value={watchLogTarget} onChange={(event) => { setWatchLogTarget(event.target.value); setWatchLogError(""); setWatchLogMessage(""); }} disabled={watchLogLoading}>
                            <option value="episode">A single episode</option>
                            <option value="season">An entire season</option>
                            <option value="series">The complete series</option>
                          </select>
                          <p className="community-summary">Logging a season or series also marks its available episodes watched. Existing episode history is preserved; already-logged episodes are not duplicated unless you mark this as a rewatch.</p>
                          {watchLogTarget !== "series" && <>
                            <label className="feedback-label" htmlFor="watch-log-season">Season</label>
                            <select id="watch-log-season" value={selectedSeasonId} onChange={async (event) => {
                              const id = event.target.value;
                              setSelectedSeasonId(id);
                              setSelectedEpisodeId("");
                              setTvEpisodes([]);
                              const season = tvSeasons.find((item) => String(item.season_id ?? item.id) === String(id));
                              if (id && localTVShowId && season) await loadTVEpisodes(localTVShowId, season.season_number);
                            }} disabled={watchLogLoading || seasonsLoading}>
                              <option value="">{seasonsLoading ? "Loading seasons…" : "Choose a season"}</option>
                              {tvSeasons.map((season) => <option key={season.season_id ?? season.id} value={season.season_id ?? season.id}>{season.name || `Season ${season.season_number}`}</option>)}
                            </select>
                            {watchLogTarget === "episode" && <>
                              <label className="feedback-label" htmlFor="watch-log-episode">Episode</label>
                              <select id="watch-log-episode" value={selectedEpisodeId} onChange={(event) => setSelectedEpisodeId(event.target.value)} disabled={!selectedSeasonId || episodesLoading || watchLogLoading}>
                                <option value="">{episodesLoading ? "Loading episodes…" : "Choose an episode"}</option>
                                {tvEpisodes.map((episode) => <option key={episode.episode_id ?? episode.id} value={episode.episode_id ?? episode.id}>{`E${episode.episode_number ?? "?"} · ${episode.name || episode.title || "Untitled episode"}`}</option>)}
                              </select>
                            </>}
                          </>}
                        </>}
                        <label className="feedback-label" htmlFor="watch-log-date">Watched on</label>
                        <input id="watch-log-date" type="date" value={watchLogForm.watched_at} onChange={(event) => setWatchLogForm((form) => ({ ...form, watched_at: event.target.value }))} disabled={watchLogLoading} />
                        <label className="feedback-label" htmlFor="watch-log-rating">Diary rating</label>
                        <select id="watch-log-rating" value={watchLogForm.rating} onChange={(event) => setWatchLogForm((form) => ({ ...form, rating: event.target.value }))} disabled={watchLogLoading}>
                          <option value="">No rating</option>{[0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5].map((value) => <option key={value} value={value}>{value.toFixed(1)} / 5</option>)}
                        </select>
                        <label className="feedback-label" htmlFor="watch-log-review">Diary review</label>
                        <textarea id="watch-log-review" rows={3} value={watchLogForm.review} onChange={(event) => setWatchLogForm((form) => ({ ...form, review: event.target.value }))} placeholder="How did it feel watching this?" disabled={watchLogLoading} />
                        <label className="feedback-label" htmlFor="watch-log-notes">Notes</label>
                        <textarea id="watch-log-notes" rows={2} value={watchLogForm.notes} onChange={(event) => setWatchLogForm((form) => ({ ...form, notes: event.target.value }))} placeholder="Optional personal notes" disabled={watchLogLoading} />
                        <label className="spoiler-checkbox"><input type="checkbox" checked={watchLogForm.rewatch} onChange={(event) => setWatchLogForm((form) => ({ ...form, rewatch: event.target.checked }))} disabled={watchLogLoading} /> This was a rewatch</label>
                        <div className="rating-action-row"><button type="button" className="primary-button feedback-button" onClick={createWatchLog} disabled={watchLogLoading || (selectedMovie.mediaType === "tv" ? (watchLogTarget === "series" ? !localTVShowId : watchLogTarget === "season" ? !selectedSeasonId : !selectedEpisodeId) : !localMovieId)}>{watchLogLoading ? "Adding to diary…" : selectedMovie.mediaType === "tv" && watchLogTarget === "series" ? "Log complete series" : selectedMovie.mediaType === "tv" && watchLogTarget === "season" ? "Log season" : "Add to diary"}</button></div>
                        {watchLogError && <p className="error-message" role="alert">{watchLogError}</p>}
                        {watchLogMessage && <p className="status-message" role="status">{watchLogMessage}</p>}
                      </div>
                    )}
                  </section>

                  {selectedMovie.mediaType !== "tv" && (
                  <section className="movie-community-section">
                    <h3>Community</h3>
                    <p className="community-summary">
                      {movieDetails.average_rating != null
                        ? `CineLog average: ${Number(movieDetails.average_rating).toFixed(1)} / 5`
                        : "No CineLog ratings yet"}
                      {" · "}{movieDetails.rating_count ?? 0} ratings
                      {" · "}{movieDetails.review_count ?? movieReviews.length} reviews
                    </p>

                    {currentUser ? (
                      <div className="movie-feedback-form">
                        <label className="feedback-label" htmlFor="cinelog-rating">Your rating</label>
                        <div className="rating-action-row">
                          <select id="cinelog-rating" value={userRating}
                            onChange={(event) => setUserRating(event.target.value)} disabled={ratingReviewLoading}>
                            <option value="">Choose rating</option>
                            {[0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5].map((value) => (
                              <option key={value} value={value}>{value.toFixed(1)} / 5</option>
                            ))}
                          </select>
                          <button type="button" className="primary-button feedback-button"
                            onClick={handleSaveRating} disabled={ratingReviewLoading || !userRating}>Save rating</button>
                          {movieDetails.user_rating != null && (
                            <button type="button" className="auth-nav-button"
                              onClick={handleDeleteRating} disabled={ratingReviewLoading}>Remove</button>
                          )}
                        </div>

                        <label className="feedback-label" htmlFor="cinelog-review">Your review</label>
                        <textarea id="cinelog-review" value={reviewText}
                          onChange={(event) => setReviewText(event.target.value)}
                          placeholder="What did you think of this film?" rows={4} disabled={ratingReviewLoading} />
                        <label className="spoiler-checkbox">
                          <input type="checkbox" checked={containsSpoilers}
                            onChange={(event) => setContainsSpoilers(event.target.checked)} disabled={ratingReviewLoading} />
                          This review contains spoilers
                        </label>
                        <div className="rating-action-row">
                          <button type="button" className="primary-button feedback-button"
                            onClick={handleSaveReview} disabled={ratingReviewLoading || !reviewText.trim()}>
                            {ownReview() ? "Update review" : "Publish review"}
                          </button>
                          {ownReview() && (
                            <button type="button" className="auth-nav-button"
                              onClick={handleDeleteReview} disabled={ratingReviewLoading}>Delete review</button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="signin-prompt">
                        <p>Sign in to rate this movie and write your review.</p>
                        <button type="button" className="primary-button feedback-button"
                          onClick={() => openAuth("login")}>Sign in to review</button>
                      </div>
                    )}

                    {ratingReviewError && <p className="error-message" role="alert">{ratingReviewError}</p>}
                    {ratingReviewMessage && <p className="status-message" role="status">{ratingReviewMessage}</p>}

                    <div className="community-reviews">
                      <h3>Reviews from CineLog members</h3>
                      {movieReviews.length === 0 ? (
                        <p className="community-empty">No reviews yet. Be the first to share your thoughts.</p>
                      ) : movieReviews.map((review) => (
                        <article className="community-review" key={review.id}>
                          <div className="community-review-heading">
                            <strong>{review.display_name || review.username || review.user?.display_name || "CineLog member"}</strong>
                            {review.contains_spoilers && <span className="spoiler-tag">Contains spoilers</span>}
                          </div>
                          <p>{review.review_text || review.review || ""}</p>
                          <ReviewInteractions reviewType="movie" reviewId={review.id} token={accessToken} currentUser={currentUser} openAuth={openAuth} />
                        </article>
                      ))}
                    </div>
                  </section>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {authMode && (
        <div className="details-overlay auth-overlay" onClick={closeAuth}>
          <section
            className="auth-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-title"
            onClick={(event) => event.stopPropagation()}
          >
            <button type="button" className="details-close" onClick={closeAuth} aria-label="Close authentication">
              ×
            </button>
            <p className="eyebrow">YOUR PERSONAL CINEMA UNIVERSE</p>
            <h2 id="auth-title">{authMode === "register" ? "Create your account" : "Welcome back"}</h2>
            <p className="auth-description">
              {authMode === "register"
                ? "Join CineLog to build your own movie diary and keep track of what you love."
                : "Sign in to continue your personal CineLog journey."}
            </p>

            {authMessage && <p className="status-message" role="status">{authMessage}</p>}
            {authError && <p className="error-message" role="alert">{authError}</p>}

            <form className="auth-form" onSubmit={handleAuthSubmit}>
              {authMode === "register" && (
                <>
                  <label>
                    Username
                    <input
                      type="text"
                      autoComplete="username"
                      required
                      minLength={3}
                      value={authForm.username}
                      onChange={(event) => setAuthForm({ ...authForm, username: event.target.value })}
                      placeholder="Choose a username"
                    />
                  </label>
                  <label>
                    Display name <span className="auth-optional">(optional)</span>
                    <input
                      type="text"
                      autoComplete="name"
                      value={authForm.display_name}
                      onChange={(event) => setAuthForm({ ...authForm, display_name: event.target.value })}
                      placeholder="How should we call you?"
                    />
                  </label>
                </>
              )}
              <label>
                Email
                <input
                  type="email"
                  autoComplete="email"
                  required
                  value={authForm.email}
                  onChange={(event) => setAuthForm({ ...authForm, email: event.target.value })}
                  placeholder="you@example.com"
                />
              </label>
              <label>
                Password
                <input
                  type="password"
                  autoComplete={authMode === "register" ? "new-password" : "current-password"}
                  required
                  minLength={authMode === "register" ? 8 : undefined}
                  value={authForm.password}
                  onChange={(event) => setAuthForm({ ...authForm, password: event.target.value })}
                  placeholder={authMode === "register" ? "At least 8 characters" : "Enter your password"}
                />
              </label>
              <button className="primary-button auth-submit" type="submit" disabled={authLoading}>
                {authLoading
                  ? "Please wait..."
                  : authMode === "register"
                    ? "Create account"
                    : "Sign in"}
                {!authLoading && <span>↗</span>}
              </button>
            </form>

            <p className="auth-switch">
              {authMode === "register" ? "Already have an account?" : "New to CineLog?"}{" "}
              <button
                type="button"
                onClick={() => openAuth(authMode === "register" ? "login" : "register")}
              >
                {authMode === "register" ? "Sign in" : "Create account"}
              </button>
            </p>
          </section>
        </div>
      )}

      <footer className="footer">
        <span className="brand small-brand">
          CineLog<span className="brand-dot">.</span>
        </span>

        <p>Made for people who love cinema.</p>

        <span>© 2026 CineLog</span>
      </footer>
    </div>
  );
}

export default App;