from helpers import USER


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
        "/api/auth/login", json={"email": USER["email"], "password": "wrong password"}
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


def test_session_is_null_without_cookie(client):
    r = client.get("/api/auth/session")
    assert r.status_code == 200
    assert r.json() is None


def test_session_returns_user_when_logged_in(logged_client):
    r = logged_client.get("/api/auth/session")
    assert r.status_code == 200
    assert r.json()["email"] == USER["email"]


def test_session_ids_are_random_uuids(client):
    import uuid as _uuid

    client.post("/api/auth/register", json=USER)
    r = client.post("/api/auth/login", json={"email": USER["email"], "password": USER["password"]})
    assert _uuid.UUID(r.json()["id"]).version == 4


def test_token_with_an_old_integer_id_is_refused(client):
    import jwt as _jwt

    from app.core import config as _config

    old = _jwt.encode({"sub": "1"}, _config.SECRET_KEY, algorithm=_config.ALGORITHM)
    client.cookies.set(_config.SESSION_COOKIE_NAME, old)
    assert client.get("/api/auth/me").status_code == 401
