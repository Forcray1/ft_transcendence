import os
import shutil
import tempfile

# Must run before the app is imported: config reads the environment at import time.
os.environ["DATABASE_URL"] = "sqlite:///./test_spike.db"
os.environ["MEDIA_DIR"] = tempfile.mkdtemp(prefix="test_media_")

import pytest
from fastapi.testclient import TestClient

from app.core import config
from app.core.db import Base, engine
from app.game.rooms import rooms
from app.main import app
from app.ws.manager import manager as ws_manager
from helpers import BOB, CAROL, USER


@pytest.fixture
def client():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    shutil.rmtree(config.AVATAR_DIR, ignore_errors=True)
    config.AVATAR_DIR.mkdir(parents=True, exist_ok=True)
    ws_manager.reset()
    rooms.reset()
    with TestClient(app) as c:
        yield c


def _login(c, user):
    c.post("/api/auth/register", json=user)
    c.post("/api/auth/login", json={"email": user["email"], "password": user["password"]})
    return c


@pytest.fixture
def bob(client):
    """
    A second, independent browser (its own cookies), logged in as bob.
    """
    with TestClient(app) as c:
        yield _login(c, BOB)


@pytest.fixture
def carol(client):
    with TestClient(app) as c:
        yield _login(c, CAROL)


@pytest.fixture
def logged_client(client):
    client.post("/api/auth/register", json=USER)
    client.post(
        "/api/auth/login", json={"email": USER["email"], "password": USER["password"]}
    )
    return client
