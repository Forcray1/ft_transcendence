import io
import uuid
from pathlib import Path
from typing import BinaryIO

from PIL import Image, ImageOps, UnidentifiedImageError

from app.core import config
from app.core.errors import AppError


def avatar_url(avatar_path: str | None) -> str:
    """
    URL of the user's avatar, or of the default image when there is none.
    """
    if not avatar_path:
        return config.DEFAULT_AVATAR_URL
    return f"{config.MEDIA_URL_PREFIX}/avatars/{avatar_path}"


def read_limited(fileobj: BinaryIO) -> bytes:
    """
    Read an upload, refusing anything above the size limit.
    """
    data = fileobj.read(config.AVATAR_MAX_BYTES + 1)
    if len(data) > config.AVATAR_MAX_BYTES:
        raise AppError(413, "file_too_large", "The image is too large (2 MB maximum)")
    if not data:
        raise AppError(422, "empty_file", "The uploaded file is empty")
    return data


def process_avatar(data: bytes) -> bytes:
    """
    Check that `data` is a real image and return a clean 256x256 PNG.
    """
    try:
        # Header only: real format and dimensions, nothing decoded yet.
        with Image.open(io.BytesIO(data)) as probe:
            image_format = probe.format
            width, height = probe.size

        if image_format not in config.AVATAR_ALLOWED_FORMATS:
            raise AppError(415, "invalid_image", "Use a JPEG, PNG, WebP or GIF image")
        if width * height > config.AVATAR_MAX_PIXELS:
            raise AppError(
                422, "image_dimensions_too_large", "The image has too many pixels"
            )

        # Decode, fix orientation, crop to a square, resize, re-encode.
        with Image.open(io.BytesIO(data)) as img:
            img = ImageOps.exif_transpose(img)
            img = img.convert("RGBA")
            img = ImageOps.fit(
                img,
                (config.AVATAR_SIZE, config.AVATAR_SIZE),
                Image.Resampling.LANCZOS,
            )
            out = io.BytesIO()
            img.save(out, format="PNG", optimize=True)
            return out.getvalue()
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError):
        raise AppError(415, "invalid_image", "The file is not a valid image")


def save_avatar(png_bytes: bytes) -> str:
    """
    Write the image under a random name and return the filename.
    """
    config.AVATAR_DIR.mkdir(parents=True, exist_ok=True)
    filename = f"{uuid.uuid4().hex}.png"
    (config.AVATAR_DIR / filename).write_bytes(png_bytes)
    return filename


def delete_avatar_file(filename: str | None) -> None:
    """
    Remove a stored avatar. Never fails the request if the file is gone.
    """
    if not filename:
        return
    path = config.AVATAR_DIR / Path(filename).name
    try:
        path.unlink(missing_ok=True)
    except OSError:
        pass
