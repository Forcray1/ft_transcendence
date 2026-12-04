import os

os.environ["DATABASE_URL"] = "sqlite:///./test_spike.db"  # before importing the app

import pytest
from fastapi.testclient import TestClient

from app.core.db import Base, engine
from app.main import app

USER = {
    "email": "alice@example.com",
    "display_name": "alice",
    "password": "correct horse battery",
}


@pytest.fixture
def client():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    with TestClient(app) as c:
        yield c


def test_register_ok_and_no_hash_leak(client):
    r = client.post("/api/auth/register", json=USER)
    assert r.status_code == 201
    assert "password" not in r.text
    assert r.json()["email"] == USER["email"]


def test_register_duplicate_returns_409(client):
    client.post("/api/auth/register", json=USER)
    r = client.post("/api/auth/register", json=USER)
    assert r.status_code == 409
    assert r.json()["error"]["code"] == "user_already_exists"


def test_register_invalid_input_returns_422(client):
    bad = {**USER, "password": "short"}
    r = client.post("/api/auth/register", json=bad)
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "validation_error"


def test_login_wrong_password_returns_401(client):
    client.post("/api/auth/register", json=USER)
    r = client.post(
        "/api/auth/login", json={
            "email": USER["email"], "password": "wrong password"
            }
    )
    assert r.status_code == 401


def test_me_requires_cookie(client):
    assert client.get("/api/auth/me").status_code == 401


def test_login_me_logout_flow(client):
    client.post("/api/auth/register", json=USER)
    r = client.post(
        "/api/auth/login",
        json={"email": USER["email"], "password": USER["password"]},
    )
    assert r.status_code == 200
    assert "httponly" in r.headers["set-cookie"].lower()

    assert client.get("/api/auth/me").status_code == 200

    client.post("/api/auth/logout")
    assert client.get("/api/auth/me").status_code == 401
