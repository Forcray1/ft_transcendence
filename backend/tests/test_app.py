"""
Application foundation: health check, common error format, configuration checks.
"""

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.core import config
from app.core.errors import AppError, register_error_handlers


def test_health(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_unknown_route_uses_the_error_format(client):
    response = client.get("/api/does-not-exist")
    assert response.status_code == 404
    assert response.json()["error"]["code"] == "not_found"


def test_wrong_method_uses_the_error_format(client):
    response = client.delete("/api/health")
    assert response.status_code == 405
    assert response.json()["error"]["code"] == "method_not_allowed"


def test_api_docs_are_served_under_api(client):
    assert client.get("/api/openapi.json").status_code == 200


def _error_app() -> FastAPI:
    app = FastAPI()
    register_error_handlers(app)

    @app.get("/bug")
    def bug():
        raise ZeroDivisionError("secret internals")

    @app.get("/detailed")
    def detailed():
        raise AppError(409, "conflict_here", "Conflict", details={"field": "x"})

    return app


def test_unexpected_error_is_json_and_hides_internals():
    client = TestClient(_error_app(), raise_server_exceptions=False)
    response = client.get("/bug")
    assert response.status_code == 500
    assert response.json() == {
        "error": {"code": "internal_error", "message": "Something went wrong on the server"}
    }
    assert "secret" not in response.text


def test_app_error_details():
    response = TestClient(_error_app()).get("/detailed")
    assert response.status_code == 409
    assert response.json()["error"] == {
        "code": "conflict_here",
        "message": "Conflict",
        "details": {"field": "x"},
    }


@pytest.fixture
def production(monkeypatch):
    monkeypatch.setattr(config, "APP_ENV", "production")
    monkeypatch.setattr(config, "IS_PRODUCTION", True)
    monkeypatch.setattr(config, "SECRET_KEY", "x" * 48)
    monkeypatch.setattr(config, "COOKIE_SECURE", True)
    monkeypatch.setattr(config, "DATABASE_URL", "postgresql+psycopg://u:p@db/app")


def test_production_config_ok(production):
    config.check()


@pytest.mark.parametrize(
    "name, value",
    [
        ("SECRET_KEY", "dev-only-change-me"),
        ("SECRET_KEY", "short"),
        ("COOKIE_SECURE", False),
        ("DATABASE_URL", "sqlite:///./spike.db"),
    ],
)
def test_production_refuses_unsafe_config(production, monkeypatch, name, value):
    monkeypatch.setattr(config, name, value)
    with pytest.raises(RuntimeError, match="Unsafe production configuration"):
        config.check()


def test_unknown_app_env_is_refused(monkeypatch):
    monkeypatch.setattr(config, "APP_ENV", "prod")
    with pytest.raises(RuntimeError, match="APP_ENV"):
        config.check()
