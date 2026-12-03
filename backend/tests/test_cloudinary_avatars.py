import pytest
from app.routers import users as users_router
PNG_CONTENT = b"\x89PNG\r\n\x1a\n" + b"\x00" * 16
def register_and_login(client):
    registration = client.post(
        "/users/register",
        json={
            "username": "avatar_tester",
            "email": "avatar@example.test",
            "password": "StrongPass123!",
            "display_name": "Avatar Tester",
        },
    )
    assert registration.status_code == 201, registration.text
    login = client.post(
        "/users/login",
        data={
            "username": "avatar@example.test",
            "password": "StrongPass123!",
        },
    )
    assert login.status_code == 200, login.text
    return {
        "Authorization": f"Bearer {login.json()['access_token']}"
    }
def upload_png(client, headers):
    return client.post(
        "/users/me/avatar",
        headers=headers,
        files={
            "file": (
                "avatar.png",
                PNG_CONTENT,
                "image/png",
            )
        },
    )
def test_extract_managed_cloudinary_public_id():
    url = (
        "https://res.cloudinary.com/demo/image/upload/"
        "v1234567890/cinelog/avatars/user_1_abc123.png"
    )
    assert (
        users_router.get_managed_cloudinary_public_id(url)
        == "cinelog/avatars/user_1_abc123"
    )
@pytest.mark.parametrize(
    "url",
    [
        None,
        "",
        "https://example.com/avatar.png",
        (
            "https://res.cloudinary.com/demo/image/upload/"
            "v123/cinelog/posters/movie.png"
        ),
        (
            "https://res.cloudinary.com.evil.example/demo/image/upload/"
            "cinelog/avatars/user.png"
        ),
    ],
)
def test_reject_unmanaged_cloudinary_urls(url):
    assert users_router.get_managed_cloudinary_public_id(url) is None
def test_cloudinary_upload_and_old_avatar_replacement(
    client,
    monkeypatch,
):
    headers = register_and_login(client)
    old_url = (
        "https://res.cloudinary.com/demo/image/upload/"
        "v123/cinelog/avatars/old_avatar.png"
    )
    profile = client.put(
        "/users/me",
        headers=headers,
        json={"avatar_url": old_url},
    )
    assert profile.status_code == 200, profile.text
    uploaded = {}
    def fake_upload(file, **kwargs):
        uploaded["options"] = kwargs
        return {
            "secure_url": (
                "https://res.cloudinary.com/demo/image/upload/"
                "v456/cinelog/avatars/new_avatar.png"
            ),
            "public_id": "cinelog/avatars/new_avatar",
        }
    deleted = []
    def fake_destroy(public_id, **kwargs):
        deleted.append((public_id, kwargs))
        return {"result": "ok"}
    monkeypatch.setattr(users_router, "CLOUDINARY_ENABLED", True)
    monkeypatch.setattr(
        users_router.cloudinary.uploader,
        "upload",
        fake_upload,
    )
    monkeypatch.setattr(
        users_router.cloudinary.uploader,
        "destroy",
        fake_destroy,
    )
    response = upload_png(client, headers)
    assert response.status_code == 200, response.text
    assert response.json()["avatar_url"].startswith(
        "https://res.cloudinary.com/"
    )
    assert uploaded["options"]["folder"] == "cinelog/avatars"
    assert uploaded["options"]["resource_type"] == "image"
    assert uploaded["options"]["overwrite"] is False
    assert len(deleted) == 1
    assert deleted[0][0] == "cinelog/avatars/old_avatar"
def test_cloudinary_upload_rejects_incomplete_response(
    client,
    monkeypatch,
):
    headers = register_and_login(client)
    deleted = []
    def fake_upload(file, **kwargs):
        return {
            "public_id": "cinelog/avatars/new_avatar",
        }
    def fake_destroy(public_id, **kwargs):
        deleted.append(public_id)
        return {"result": "ok"}
    monkeypatch.setattr(users_router, "CLOUDINARY_ENABLED", True)
    monkeypatch.setattr(
        users_router.cloudinary.uploader,
        "upload",
        fake_upload,
    )
    monkeypatch.setattr(
        users_router.cloudinary.uploader,
        "destroy",
        fake_destroy,
    )
    with pytest.raises(RuntimeError):
        upload_png(client, headers)
    assert deleted == ["cinelog/avatars/new_avatar"]
def test_cloudinary_asset_is_cleaned_up_when_database_commit_fails(
    client,
    monkeypatch,
):
    from sqlalchemy.orm import Session
    headers = register_and_login(client)
    deleted = []
    def fake_upload(file, **kwargs):
        return {
            "secure_url": (
                "https://res.cloudinary.com/demo/image/upload/"
                "v456/cinelog/avatars/new_avatar.png"
            ),
            "public_id": "cinelog/avatars/new_avatar",
        }
    def fake_destroy(public_id, **kwargs):
        deleted.append(public_id)
        return {"result": "ok"}
    original_commit = Session.commit
    def failing_commit(self):
        raise RuntimeError("Simulated database commit failure")
    monkeypatch.setattr(users_router, "CLOUDINARY_ENABLED", True)
    monkeypatch.setattr(
        users_router.cloudinary.uploader,
        "upload",
        fake_upload,
    )
    monkeypatch.setattr(
        users_router.cloudinary.uploader,
        "destroy",
        fake_destroy,
    )
    monkeypatch.setattr(Session, "commit", failing_commit)
    try:
        with pytest.raises(RuntimeError):
            upload_png(client, headers)
    finally:
        monkeypatch.setattr(Session, "commit", original_commit)
    assert deleted == ["cinelog/avatars/new_avatar"]
def test_local_avatar_upload_and_removal(
    client,
    monkeypatch,
    tmp_path,
):
    headers = register_and_login(client)
    monkeypatch.setattr(users_router, "CLOUDINARY_ENABLED", False)
    monkeypatch.setattr(users_router, "AVATAR_DIR", tmp_path)
    uploaded = upload_png(client, headers)
    assert uploaded.status_code == 200, uploaded.text
    avatar_url = uploaded.json()["avatar_url"]
    assert avatar_url.startswith("/uploads/avatars/")
    filename = avatar_url.rsplit("/", 1)[-1]
    avatar_file = tmp_path / filename
    assert avatar_file.exists()
    assert avatar_file.read_bytes() == PNG_CONTENT
    removed = client.delete(
        "/users/me/avatar",
        headers=headers,
    )
    assert removed.status_code == 200, removed.text
    assert removed.json()["avatar_url"] is None
    assert not avatar_file.exists()
def test_cloudinary_avatar_removal(
    client,
    monkeypatch,
):
    headers = register_and_login(client)
    avatar_url = (
        "https://res.cloudinary.com/demo/image/upload/"
        "v123/cinelog/avatars/user_1_test.png"
    )
    profile = client.put(
        "/users/me",
        headers=headers,
        json={"avatar_url": avatar_url},
    )
    assert profile.status_code == 200, profile.text
    deleted = []
    def fake_destroy(public_id, **kwargs):
        deleted.append((public_id, kwargs))
        return {"result": "ok"}
    monkeypatch.setattr(users_router, "CLOUDINARY_ENABLED", True)
    monkeypatch.setattr(
        users_router.cloudinary.uploader,
        "destroy",
        fake_destroy,
    )
    response = client.delete(
        "/users/me/avatar",
        headers=headers,
    )
    assert response.status_code == 200, response.text
    assert response.json()["avatar_url"] is None
    assert len(deleted) == 1
    assert deleted[0][0] == "cinelog/avatars/user_1_test"
