import io

from PIL import Image

USER = {
    "email": "alice@example.com",
    "display_name": "alice",
    "password": "correct horse battery",
}


BOB = {
    "email": "bob@example.com",
    "display_name": "bob",
    "password": "another password",
}

CAROL = {
    "email": "carol@example.com",
    "display_name": "carol",
    "password": "yet another password",
}


def user_id(client) -> str:
    """
    The id (a UUID, as a string) of the user logged in with this client.
    """
    return client.get("/api/users/me").json()["id"]


def make_image(fmt="PNG", size=(600, 300), color="red") -> bytes:
    """
    Build a small real image in memory.
    """
    buf = io.BytesIO()
    Image.new("RGB", size, color).save(buf, fmt)
    return buf.getvalue()
