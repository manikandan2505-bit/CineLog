const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";

async function apiRequest(path, options = {}) {
  const { token, headers: customHeaders, ...fetchOptions } = options;

  const headers = {
    ...(fetchOptions.body ? { "Content-Type": "application/json" } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...customHeaders,
  };

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...fetchOptions,
    headers,
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;

    try {
      const errorData = await response.json();
      message = errorData.detail || message;
    } catch {
      // Keep the default error message.
    }

    throw new Error(
      typeof message === "string" ? message : JSON.stringify(message)
    );
  }

  if (response.status === 204) return null;

  return response.json();
}

function jsonBody(data) {
  return JSON.stringify(data);
}

// MOVIES

export function searchMovies(query) {
  const params = new URLSearchParams({ query });
  return apiRequest(`/movies/search?${params.toString()}`);
}

export function getMovieDetails(tmdbId) {
  return apiRequest(`/movies/tmdb/${encodeURIComponent(tmdbId)}`);
}

export function importMovie(tmdbId) {
  return apiRequest(`/movies/import/${encodeURIComponent(tmdbId)}`, {
    method: "POST",
  });
}

// TV SHOWS

export function searchTVShows(query) {
  const params = new URLSearchParams({ query });
  return apiRequest(`/tv-shows/search?${params.toString()}`);
}

export function getTVShowDetails(tmdbId) {
  return apiRequest(`/tv-shows/tmdb/${encodeURIComponent(tmdbId)}`);
}

export function importTVShow(tmdbId) {
  return apiRequest(`/tv-shows/import/${encodeURIComponent(tmdbId)}`, {
    method: "POST",
  });
}

// MOVIE RATINGS

export function getMovieRating(movieId, token) {
  return apiRequest(`/ratings/movies/${movieId}`, { token });
}

export function rateMovie(movieId, rating, token) {
  return apiRequest(`/ratings/movies/${movieId}`, {
    method: "POST",
    token,
    body: jsonBody({ rating }),
  });
}

export function updateMovieRating(movieId, rating, token) {
  return apiRequest(`/ratings/movies/${movieId}`, {
    method: "PUT",
    token,
    body: jsonBody({ rating }),
  });
}

export function deleteMovieRating(movieId, token) {
  return apiRequest(`/ratings/movies/${movieId}`, {
    method: "DELETE",
    token,
  });
}

// TV-SHOW RATINGS

export function getTVShowRating(tvShowId, token) {
  return apiRequest(`/ratings/tv-shows/${tvShowId}`, { token });
}

export function rateTVShow(tvShowId, rating, token) {
  return apiRequest(`/ratings/tv-shows/${tvShowId}`, {
    method: "POST",
    token,
    body: jsonBody({ rating }),
  });
}

export function updateTVShowRating(tvShowId, rating, token) {
  return apiRequest(`/ratings/tv-shows/${tvShowId}`, {
    method: "PUT",
    token,
    body: jsonBody({ rating }),
  });
}

export function deleteTVShowRating(tvShowId, token) {
  return apiRequest(`/ratings/tv-shows/${tvShowId}`, {
    method: "DELETE",
    token,
  });
}

// EPISODE DIARY ENTRIES / RATINGS

export function getEpisodeRating(episodeId, token) {
  return apiRequest(`/ratings/episodes/${episodeId}`, { token });
}

export function rateEpisode(episodeId, entry, token) {
  return apiRequest(`/ratings/episodes/${episodeId}`, {
    method: "POST",
    token,
    body: jsonBody(entry),
  });
}

export function updateEpisodeRating(episodeId, entry, token) {
  return apiRequest(`/ratings/episodes/${episodeId}`, {
    method: "PUT",
    token,
    body: jsonBody(entry),
  });
}

export function deleteEpisodeRating(episodeId, token) {
  return apiRequest(`/ratings/episodes/${episodeId}`, {
    method: "DELETE",
    token,
  });
}

// MOVIE REVIEWS

export function getMovieReviews(movieId) {
  return apiRequest(`/reviews/movies/${movieId}`);
}

export function createMovieReview(movieId, review, token) {
  return apiRequest(`/reviews/movies/${movieId}`, {
    method: "POST",
    token,
    body: jsonBody(review),
  });
}

export function updateMovieReview(reviewId, review, token) {
  return apiRequest(`/reviews/movies/${reviewId}`, {
    method: "PUT",
    token,
    body: jsonBody(review),
  });
}

export function deleteMovieReview(reviewId, token) {
  return apiRequest(`/reviews/movies/${reviewId}`, {
    method: "DELETE",
    token,
  });
}

// TV-SHOW REVIEWS

export function getTVShowReviews(tvShowId) {
  return apiRequest(`/reviews/tv-shows/${tvShowId}`);
}

export function createTVShowReview(tvShowId, review, token) {
  return apiRequest(`/reviews/tv-shows/${tvShowId}`, {
    method: "POST",
    token,
    body: jsonBody(review),
  });
}

export function updateTVShowReview(reviewId, review, token) {
  return apiRequest(`/reviews/tv-shows/${reviewId}`, {
    method: "PUT",
    token,
    body: jsonBody(review),
  });
}

export function deleteTVShowReview(reviewId, token) {
  return apiRequest(`/reviews/tv-shows/${reviewId}`, {
    method: "DELETE",
    token,
  });
}


 // SEASON AND EPISODE REVIEWS

export function getSeasonReviews(tvShowId, seasonId) {
  return apiRequest(
    `/reviews/tv-shows/${tvShowId}/seasons/${seasonId}`
  );
}

export function createSeasonReview(tvShowId, seasonId, review, token) {
  return apiRequest(
    `/reviews/tv-shows/${tvShowId}/seasons/${seasonId}`,
    {
      method: "POST",
      token,
      body: jsonBody(review),
    }
  );
}

export function getEpisodeReviews(tvShowId, episodeId) {
  return apiRequest(
    `/reviews/tv-shows/${tvShowId}/episodes/${episodeId}`
  );
}

export function createEpisodeReview(
  tvShowId,
  episodeId,
  review,
  token
) {
  return apiRequest(
    `/reviews/tv-shows/${tvShowId}/episodes/${episodeId}`,
    {
      method: "POST",
      token,
      body: jsonBody(review),
    }
  );
}


// REVIEW LIKES & COMMENTS
export function getReviewInteractions(reviewType, reviewId, token) {
  return apiRequest(`/interactions/${reviewType}/${reviewId}`, { token });
}

export function likeReview(reviewType, reviewId, token) {
  return apiRequest(`/interactions/${reviewType}/${reviewId}/like`, {
    method: "POST",
    token,
  });
}

export function unlikeReview(reviewType, reviewId, token) {
  return apiRequest(`/interactions/${reviewType}/${reviewId}/like`, {
    method: "DELETE",
    token,
  });
}

export function getReviewComments(reviewType, reviewId) {
  return apiRequest(`/interactions/${reviewType}/${reviewId}/comments`);
}

export function addReviewComment(reviewType, reviewId, commentText, token) {
  return apiRequest(`/interactions/${reviewType}/${reviewId}/comments`, {
    method: "POST",
    token,
    body: jsonBody({ comment_text: commentText }),
  });
}

export function deleteReviewComment(commentId, token) {
  return apiRequest(`/interactions/comments/${commentId}`, {
    method: "DELETE",
    token,
  });
}
