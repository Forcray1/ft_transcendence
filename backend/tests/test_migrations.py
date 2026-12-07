"""
The Alembic migrations must build exactly the schema the models describe.
If this fails after a model change: `make revision m="what changed"`.
"""

from pathlib import Path

import pytest
from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.config import Config
from alembic.runtime.migration import MigrationContext
from sqlalchemy import create_engine, inspect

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
