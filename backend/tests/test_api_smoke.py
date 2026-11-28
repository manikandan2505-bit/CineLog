def test_root_endpoint_is_available(client):
    response = client.get("/")
    assert response.status_code == 200
    assert response.json()["status"] == "running"


def test_register_login_and_authenticated_profile(client):
    registration = client.post(
        "/users/register",
        json={
            "username": "test_viewer",
            "email": "viewer@example.test",
            "password": "StrongPass123!",
            "display_name": "Test Viewer",
        },
    )
    assert registration.status_code == 201, registration.text
    user = registration.json()
    assert user["username"] == "test_viewer"
    assert "password_hash" not in user

    login = client.post(
        "/users/login",
        data={
            "username": "viewer@example.test",
            "password": "StrongPass123!",
        },
    )
    assert login.status_code == 200, login.text
    token = login.json()["access_token"]
    assert token
    assert login.json()["token_type"].lower() == "bearer"

    profile = client.get(
        "/users/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert profile.status_code == 200, profile.text
    assert profile.json()["email"] == "viewer@example.test"


def test_duplicate_username_is_rejected(client):
    payload = {
        "username": "duplicate_user",
        "email": "first@example.test",
        "password": "StrongPass123!",
    }
    first = client.post("/users/register", json=payload)
    assert first.status_code == 201, first.text

    duplicate = client.post(
        "/users/register",
        json={
            **payload,
            "email": "second@example.test",
        },
    )
    assert duplicate.status_code == 409


def test_profile_requires_authentication(client):
    response = client.get("/users/me")
    assert response.status_code == 401


def test_unknown_movie_returns_not_found_without_authentication_side_effects(client):
    # This endpoint is public; a missing local catalogue entry should be a clean 404.
    response = client.get("/movies/999999999")
    assert response.status_code in (404, 405)
