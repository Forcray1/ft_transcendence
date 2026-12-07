"""
The Alembic migrations must build exactly the schema the models describe.
If this fails after a model change: `make revision m="what changed"`.
"""

import uuid
from pathlib import Path

import pytest
from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.config import Config
from alembic.runtime.migration import MigrationContext
from sqlalchemy import create_engine, inspect, text

from app.core.db import Base

ALEMBIC_INI = Path(__file__).resolve().parent.parent / "alembic.ini"


@pytest.fixture
def migration_db(tmp_path):
    engine = create_engine(f"sqlite:///{tmp_path / 'migrations.db'}")
    yield engine
    engine.dispose()


def run_alembic(engine, *args):
    cfg = Config(str(ALEMBIC_INI))
    with engine.begin() as connection:
        cfg.attributes["connection"] = connection
        getattr(command, args[0])(cfg, *args[1:])


def test_migrations_match_models(migration_db):
    run_alembic(migration_db, "upgrade", "head")
    with migration_db.connect() as connection:
        context = MigrationContext.configure(connection, opts={"compare_type": True})
        diff = compare_metadata(context, Base.metadata)
    assert diff == [], f"models and migrations differ, run `make revision`: {diff}"


def test_downgrade_then_upgrade_again(migration_db):
    run_alembic(migration_db, "upgrade", "head")
    run_alembic(migration_db, "downgrade", "base")
    assert inspect(migration_db).get_table_names() == ["alembic_version"]
    run_alembic(migration_db, "upgrade", "head")
    assert "users" in inspect(migration_db).get_table_names()


def test_0002_handles_names_that_only_differ_by_case(migration_db):
    run_alembic(migration_db, "upgrade", "0001")
    with migration_db.begin() as connection:
        for email, name in [("a@x.fr", "Alice"), ("b@x.fr", "alice"), ("c@x.fr", "bob")]:
            connection.execute(
                text(
                    "INSERT INTO users (email, display_name, password_hash, created_at, xp) "
                    "VALUES (:email, :name, 'x', CURRENT_TIMESTAMP, 0)"
                ),
                {"email": email, "name": name},
            )
    run_alembic(migration_db, "upgrade", "0002")
    with migration_db.connect() as connection:
        rows = connection.execute(
            text("SELECT display_name, display_name_key FROM users ORDER BY id")
        ).all()
    assert rows == [("Alice", "alice"), ("alice_2", "alice_2"), ("bob", "bob")]


def _add_user(connection, email, name):
    connection.execute(
        text(
            "INSERT INTO users (email, display_name, display_name_key, password_hash, created_at, xp) "
            "VALUES (:email, :name, lower(:name), 'hash', CURRENT_TIMESTAMP, 3)"
        ),
        {"email": email, "name": name},
    )


def test_0003_keeps_the_accounts_with_new_random_ids(migration_db):
    run_alembic(migration_db, "upgrade", "0002")
    with migration_db.begin() as connection:
        _add_user(connection, "a@x.fr", "alice")
        _add_user(connection, "b@x.fr", "bob")
    run_alembic(migration_db, "upgrade", "0003")
    with migration_db.connect() as connection:
        rows = connection.execute(
            text("SELECT id, email, display_name, password_hash, xp FROM users ORDER BY email")
        ).all()
    assert [r[1:] for r in rows] == [("a@x.fr", "alice", "hash", 3), ("b@x.fr", "bob", "hash", 3)]
    ids = [uuid.UUID(r[0]) for r in rows]  # SQLite stores them as 32 hex characters
    assert all(i.version == 4 for i in ids) and ids[0] != ids[1]


def test_0003_refuses_to_lose_data_of_other_tables(migration_db):
    run_alembic(migration_db, "upgrade", "0002")
    with migration_db.begin() as connection:
        connection.execute(
            text("INSERT INTO achievements (code, name, description, xp_reward) VALUES ('w', 'W', 'w', 0)")
        )
    with pytest.raises(RuntimeError, match="achievements"):
        run_alembic(migration_db, "upgrade", "0003")
    # Nothing changed: still at 0002, the row is still there.
    with migration_db.connect() as connection:
        assert connection.execute(text("SELECT COUNT(*) FROM achievements")).scalar() == 1
