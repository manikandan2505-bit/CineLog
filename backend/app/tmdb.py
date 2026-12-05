import asyncio
import json
import os
import platform
import subprocess
import tempfile
import time
from urllib.parse import quote

import httpx
from dotenv import load_dotenv

load_dotenv()

TMDB_BASE_URL = "https://api.themoviedb.org/3"
TMDB_API_KEY = os.getenv("TMDB_API_KEY", "").strip()

if not TMDB_API_KEY:
    raise RuntimeError("TMDB_API_KEY is not set in the environment")


def _tmdb_get(url: str, params: dict | None = None):
    """
    Make a TMDB request using a platform-specific HTTP client.

    Windows: curl.exe with Schannel TLS.
    Linux/macOS: HTTPX.
    """

    request_params = {"api_key": TMDB_API_KEY}

    if params:
        request_params.update(params)

    last_error = None

    for attempt in range(6):
        try:
            if platform.system() == "Windows":
                query_string = "&".join(
                    f"{quote(str(key), safe='')}="
                    f"{quote(str(value), safe='')}"
                    for key, value in request_params.items()
                )

                full_url = f"{url}?{query_string}"
                temp_path = None

                try:
                    with tempfile.NamedTemporaryFile(
                        suffix=".json",
                        delete=False
                    ) as temp_file:
                        temp_path = temp_file.name

                    result = subprocess.run(
                        [
                            "curl.exe",
                            "-4",
                            "-sS",
                            "--fail",
                            "--connect-timeout", "15",
                            "--max-time", "45",
                            "--retry", "3",
                            "--retry-delay", "2",
                            "--retry-all-errors",
                            full_url,
                            "-o",
                            temp_path,
                        ],
                        timeout=180,
                        check=False,
                    )

                    if result.returncode != 0:
                        raise RuntimeError(
                            "TMDB curl request failed "
                            f"(exit code {result.returncode})"
                        )

                    with open(
                        temp_path,
                        "r",
                        encoding="utf-8",
                        errors="replace"
                    ) as file:
                        response_text = file.read()

                    if not response_text.strip():
                        raise RuntimeError(
                            "TMDB returned an empty response"
                        )

                    return json.loads(response_text)

                finally:
                    if temp_path and os.path.exists(temp_path):
                        try:
                            os.remove(temp_path)
                        except OSError:
                            pass

            else:
                response = httpx.get(
                    url,
                    params=request_params,
                    timeout=45,
                )
                response.raise_for_status()
                return response.json()

        except Exception as error:
            last_error = error

            print(
                f"TMDB REQUEST FAILED "
                f"(Attempt {attempt + 1}/6): "
                f"{type(error).__name__}"
            )

            if attempt < 5:
                print("Retrying TMDB request in 3 seconds...")
                time.sleep(3)

    raise RuntimeError(
        "TMDB request failed after 6 attempts. "
        "Check sanitized server logs for details."
    ) from None


async def search_movies(query: str):
    return await asyncio.to_thread(
        _tmdb_get,
        f"{TMDB_BASE_URL}/search/movie",
        {
            "query": query,
            "include_adult": "false",
            "language": "en-US",
            "page": 1,
        },
    )


async def get_movie_details(tmdb_id: int):
    return await asyncio.to_thread(
        _tmdb_get,
        f"{TMDB_BASE_URL}/movie/{tmdb_id}",
        {
            "language": "en-US",
            "append_to_response": "credits",
        },
    )


async def search_tv_shows(query: str):
    return await asyncio.to_thread(
        _tmdb_get,
        f"{TMDB_BASE_URL}/search/tv",
        {
            "query": query,
            "language": "en-US",
            "page": 1,
        },
    )


async def get_tv_show_details(tmdb_id: int):
    return await asyncio.to_thread(
        _tmdb_get,
        f"{TMDB_BASE_URL}/tv/{tmdb_id}",
        {
            "language": "en-US",
        },
    )


async def get_season_details(tmdb_id: int, season_number: int):
    return await asyncio.to_thread(
        _tmdb_get,
        f"{TMDB_BASE_URL}/tv/{tmdb_id}/season/{season_number}",
        {
            "language": "en-US",
        },
    )
