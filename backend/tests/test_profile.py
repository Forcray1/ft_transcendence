from helpers import USER


def test_me_returns_profile_with_default_avatar(logged_client):
    r = logged_client.get("/api/users/me")
    assert r.status_code == 200
    body = r.json()
    assert body["email"] == USER["email"]
    assert body["avatar_url"].endswith("default_avatar.svg")


def test_default_avatar_is_served(logged_client):
    url = logged_client.get("/api/users/me").json()["avatar_url"]
    assert logged_client.get(url).status_code == 200


def test_patch_only_changes_sent_fields(logged_client):
    r = logged_client.patch("/api/users/me", json={"bio": "hello"})
    assert r.status_code == 200
    assert r.json()["bio"] == "hello"
    assert r.json()["display_name"] == USER["display_name"]


def test_patch_empty_bio_clears_it(logged_client):
    logged_client.patch("/api/users/me", json={"bio": "hello"})
    r = logged_client.patch("/api/users/me", json={"bio": "   "})
    assert r.status_code == 200
    assert r.json()["bio"] is None


def test_patch_rejects_unknown_and_null_fields(logged_client):
    assert logged_client.patch("/api/users/me", json={"email": "x@y.com"}).status_code == 422
    assert logged_client.patch("/api/users/me", json={"display_name": None}).status_code == 422


def test_patch_rejects_invalid_display_name(logged_client):
    r = logged_client.patch("/api/users/me", json={"display_name": "no spaces!"})
    assert r.status_code == 422


def test_patch_display_name_conflict(client):
    other = {
        "email": "bob@example.com",
        "display_name": "bob",
        "password": "another password",
    }
    client.post("/api/auth/register", json=other)
    client.post("/api/auth/register", json=USER)
    client.post(
        "/api/auth/login", json={"email": USER["email"], "password": USER["password"]}
    )
    r = client.patch("/api/users/me", json={"display_name": "bob"})
    assert r.status_code == 409
    assert r.json()["error"]["code"] == "display_name_taken"


def test_profile_routes_require_login(client):
    assert client.get("/api/users/me").status_code == 401
    assert client.patch("/api/users/me", json={"bio": "x"}).status_code == 401
    assert client.get(f"/api/users/{USER['display_name']}").status_code == 401


def test_public_profile_hides_email(logged_client):
    r = logged_client.get(f"/api/users/{USER['display_name']}")
    assert r.status_code == 200
    assert r.json()["display_name"] == USER["display_name"]
    assert "email" not in r.json()


def test_profile_lookup_ignores_case(logged_client):
    r = logged_client.get(f"/api/users/{USER['display_name'].upper()}")
    assert r.status_code == 200
    assert r.json()["display_name"] == USER["display_name"]


def test_profiles_are_not_reachable_by_id(logged_client):
    assert logged_client.get("/api/users/1").status_code == 404


def test_unknown_user_returns_404(logged_client):
    r = logged_client.get("/api/users/nobody_here")
    assert r.status_code == 404
    assert r.json()["error"]["code"] == "user_not_found"


def test_display_name_taken_whatever_the_case(logged_client):
    other = {"email": "bob@example.com", "display_name": USER["display_name"].upper(), "password": "correct horse battery"}
    r = logged_client.post("/api/auth/register", json=other)
    assert r.status_code == 409


def test_renaming_to_another_case_of_someone_else_is_refused(client):
    client.post("/api/auth/register", json=USER)
    bob = {"email": "bob@example.com", "display_name": "bob", "password": "correct horse battery"}
    client.post("/api/auth/register", json=bob)
    client.post("/api/auth/login", json={"email": bob["email"], "password": bob["password"]})
    r = client.patch("/api/users/me", json={"display_name": USER["display_name"].upper()})
    assert r.status_code == 409


def test_changing_the_case_of_my_own_name_is_allowed(logged_client):
    r = logged_client.patch("/api/users/me", json={"display_name": USER["display_name"].capitalize()})
    assert r.status_code == 200
    assert r.json()["display_name"] == USER["display_name"].capitalize()
