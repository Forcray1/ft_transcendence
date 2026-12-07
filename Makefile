# Configuration (override with e.g. `make run PORT=9000`)
VENV      := .venv
SYS_PY    ?= python3
PYTHON    := $(VENV)/bin/python
PIP       := $(VENV)/bin/pip
UVICORN   := $(VENV)/bin/uvicorn
ALEMBIC   := $(VENV)/bin/alembic -c backend/alembic.ini
HOST      ?= 127.0.0.1
PORT      ?= 8000

# PYTHONPATH lets pytest and uvicorn find `import app...` from the repo root.
BACKEND   ?= backend
export PYTHONPATH := $(BACKEND)

# Load .env if it exists and export its variables to every command.
# (wildcard check: `make help` must not create .env as a side effect)
ifneq ($(wildcard .env),)
include .env
export
endif

.DEFAULT_GOAL := help
.PHONY: help build run test tests-list freeze clean fclean re \
        env up down down-volumes logs ps migrate revision

COMPOSE   ?= docker compose

help:
	@echo "Docker (whole project):"
	@echo "  make up               build and start db + backend + nginx, in the background"
	@echo "                        then open https://localhost:8443"
	@echo "  make down             stop the containers (data is kept)"
	@echo "  make down-volumes     stop and DELETE the database, avatars and certificate"
	@echo "  make logs             follow the logs of every container"
	@echo "  make ps               list the containers and their state"
	@echo "  make env              create .env with random secrets (if missing)"
	@echo ""
	@echo "Local backend (without Docker):"
	@echo "  make build            create the venv, install dependencies, create .env"
	@echo "  make run              apply migrations, start the API with auto-reload (http://$(HOST):$(PORT))"
	@echo "  make migrate          apply every database migration (alembic upgrade head)"
	@echo "  make revision m=\"...\" generate a migration after changing a model"
	@echo "  make test             run ALL tests"
	@echo "  make test_<name>      run the tests whose name contains <name>"
	@echo "                        e.g. make test_register_duplicate"
	@echo "                             make test_login_me_logout_flow"
	@echo "  make tests-list       list every test name"
	@echo "  make freeze           write exact installed versions to requirements.lock.txt"
	@echo "  make clean            remove caches, test/spike databases, cookies.txt"
	@echo "  make fclean           clean + remove the venv and .env"
	@echo "  make re               fclean then build"

build: $(VENV)/.installed .env
	@echo "Build OK. Next: make test   or   make run"

$(VENV)/bin/activate:
	$(SYS_PY) -m venv $(VENV)

# install dependencies (re-runs only when requirements.txt changes)
$(VENV)/.installed: $(VENV)/bin/activate requirements.txt
	$(PIP) install --upgrade pip
	$(PIP) install -r requirements.txt
	touch $@

# create .env from .env.example, with fresh random secrets, if it does not exist
env: .env

.env:
	@cp .env.example .env
	@SECRET=$$($(SYS_PY) -c 'import secrets; print(secrets.token_urlsafe(48))'); \
	 DBPASS=$$($(SYS_PY) -c 'import secrets; print(secrets.token_urlsafe(24))'); \
	 sed -i.bak -e "s/^SECRET_KEY=.*/SECRET_KEY=$$SECRET/" \
	            -e "s/^POSTGRES_PASSWORD=.*/POSTGRES_PASSWORD=$$DBPASS/" .env
	@rm -f .env.bak
	@echo ".env created (never commit it)"

# ---------- Docker: the whole project (db + backend + nginx/HTTPS) ----------
up: .env
	$(COMPOSE) up --build -d
	@echo "Running: https://localhost:$${HTTPS_PORT:-8443}  (self-signed certificate)"

down:
	$(COMPOSE) down

down-volumes:
	$(COMPOSE) down -v

logs:
	$(COMPOSE) logs -f

ps:
	$(COMPOSE) ps

run: build migrate
	$(UVICORN) app.main:app --reload --host $(HOST) --port $(PORT)

# ---------- Database migrations (Alembic) ----------
migrate: build
	$(ALEMBIC) upgrade head

revision: build
	@test -n "$(m)" || (echo 'usage: make revision m="what changed"' && exit 1)
	$(ALEMBIC) upgrade head
	$(ALEMBIC) revision --autogenerate -m "$(m)"
	@echo "Read the generated file in backend/alembic/versions/ before committing it."

test: build
	$(PYTHON) -m pytest -q

test_%: build
	$(PYTHON) -m pytest -q -k "$*"

tests-list: build
	$(PYTHON) -m pytest --collect-only -q

freeze: build
	$(PIP) freeze > requirements.lock.txt

clean:
	rm -rf .pytest_cache cookies.txt
	rm -f spike.db test_spike.db
	find . -type d -name __pycache__ -not -path "./$(VENV)/*" -exec rm -rf {} + 2>/dev/null || true

fclean: clean
	rm -rf $(VENV) .env

re: fclean build