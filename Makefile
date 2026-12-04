# Configuration (override with e.g. `make run PORT=9000`)
VENV      := .venv
SYS_PY    ?= python3
PYTHON    := $(VENV)/bin/python
PIP       := $(VENV)/bin/pip
UVICORN   := $(VENV)/bin/uvicorn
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
.PHONY: help build run test tests-list freeze clean fclean re

help:
	@echo "Targets:"
	@echo "  make build            create the venv, install dependencies, create .env"
	@echo "  make run              start the API with auto-reload (http://$(HOST):$(PORT))"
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

# create .env with a fresh random SECRET_KEY if it does not exist
.env:
	@echo "SECRET_KEY=$$($(SYS_PY) -c 'import secrets; print(secrets.token_urlsafe(48))')" > .env
	@echo "COOKIE_SECURE=false" >> .env
	@echo "DATABASE_URL=sqlite:///./spike.db" >> .env
	@echo ".env created (never commit it)"

run: build
	$(UVICORN) app.main:app --reload --host $(HOST) --port $(PORT)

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