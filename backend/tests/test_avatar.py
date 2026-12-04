import io

from PIL import Image

from app.core import config
from helpers import make_image


def upload(client, content, name="me.png", mime="image/png"):
    return client.put("/api/users/me/avatar", files={"file": (name, content, mime)})


def test_upload_valid_image_is_resized_and_served(logged_client):
    r = upload(logged_client, make_image())
    assert r.status_code == 200
    url = r.json()["avatar_url"]
    assert not url.endswith("default_avatar.svg")

    served = logged_client.get(url)
    assert served.status_code == 200
    assert Image.open(io.BytesIO(served.content)).size == (256, 256)


def test_jpeg_is_accepted_and_converted_to_png(logged_client):
    r = upload(logged_client, make_image("JPEG"), "me.jpg", "image/jpeg")
    assert r.status_code == 200
    assert r.json()["avatar_url"].endswith(".png")


def test_text_file_renamed_png_is_rejected(logged_client):
    r = upload(logged_client, b"this is not an image", "evil.png", "image/png")
    assert r.status_code == 415
    assert r.json()["error"]["code"] == "invalid_image"


def test_oversized_file_is_rejected(logged_client):
    r = upload(logged_client, b"x" * (config.AVATAR_MAX_BYTES + 1))
    assert r.status_code == 413
    assert r.json()["error"]["code"] == "file_too_large"


def test_image_with_too_many_pixels_is_rejected(logged_client):
    r = upload(logged_client, make_image(size=(6000, 5000)))
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "image_dimensions_too_large"


def test_new_upload_replaces_old_file(logged_client):
    upload(logged_client, make_image(color="red"))
    upload(logged_client, make_image(color="blue"))
    assert len(list(config.AVATAR_DIR.glob("*.png"))) == 1


def test_delete_avatar_restores_default_and_removes_file(logged_client):
    upload(logged_client, make_image())
    r = logged_client.delete("/api/users/me/avatar")
    assert r.status_code == 200
    assert r.json()["avatar_url"].endswith("default_avatar.svg")
    assert list(config.AVATAR_DIR.glob("*.png")) == []


def test_upload_requires_login(client):
    assert upload(client, make_image()).status_code == 401
