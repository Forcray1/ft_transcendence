import io

from PIL import Image

USER = {
    "email": "alice@example.com",
    "display_name": "alice",
    "password": "correct horse battery",
}


def make_image(fmt="PNG", size=(600, 300), color="red") -> bytes:
    """
    Build a small real image in memory.
    """
    buf = io.BytesIO()
    Image.new("RGB", size, color).save(buf, fmt)
    return buf.getvalue()
