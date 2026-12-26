*This project has been created as part of the 42 curriculum by zakburak, avauclai, elsahin, mlorenzo.*

# FLOCKOMB

## Description

### Goal

FLOCKOMB is a real-time multiplayer word game for the browser, in French. In turn, each player receives a syllable and must type a word that contains it, before a hidden timer makes the bomb explode. A player who fails loses a life, and the last player standing wins. Around the game, the site offers accounts, friends, chat, statistics, levels and a leaderboard, so that people have a reason to meet and come back.

### Overview

The project was built by four students as the final project of the 42 Common Core. The frontend is a React 18 single-page application (Vite, Tailwind CSS 4). The backend is a FastAPI application on Python 3.12, with a SQLAlchemy ORM and a PostgreSQL 16 database (SQLite for local development and tests). Everything real-time (rooms, game, chat, online status) goes through one WebSocket, `wss://<host>/ws`. The whole stack starts with a single command (`make up`), behind an nginx reverse proxy that serves the site over HTTPS only. The game rules run on the server, which is the only authority on the state of a game.

### Key features

- Game rooms, public or private, with a code and an invitation link: up to 16 players plus spectators, customizable settings (lives, turn duration, difficulty) with defaults.
- Remote play with reconnection: a player who loses the connection or refreshes keeps their place for 30 seconds.
- Accounts with secure sign-up and login, profile, avatar upload and a default avatar.
- Friends with live online status, and a friends list in the lobby.
- Chat: global, per room and private conversations, with stored history, unread counters and notifications.
- Advanced chat: blocking users, typing indicator, game invitations from a conversation, and access to profiles from the chat.
- Game statistics and match history on each profile.
- Gamification: XP and levels, achievements and a leaderboard.
- A French interface, with public Privacy Policy and Terms of Service pages linked in the footer.

---

## Instructions

### Prerequisites

To run the whole project (recommended):
- Docker with Docker Compose v2 (`docker compose`)
- `make` and `python3` (only used to generate the secrets in `.env`)

For local development without Docker:
- Linux, macOS, or Windows with WSL
- Python 3.12 (with the `venv` module)
- Node.js 20 or newer, with `npm` 10+ (for the frontend)

### Configuration

All settings live in a `.env` file at the repository root. It is never committed; `.env.example` lists every variable. `make up`, `make build` and `make env` create `.env` from `.env.example` if it doesn't exist, with a random `SECRET_KEY` and `POSTGRES_PASSWORD`.

| Variable | Meaning | Default |
|---|---|---|
| `SECRET_KEY` | Secret used to sign session tokens. Never commit it. | random value |
| `APP_ENV` | `development` (local) or `production`. Docker always uses `production`, where the backend refuses to start without a strong `SECRET_KEY` (32+ characters), `Secure` cookies and PostgreSQL. | `development` |
| `LOG_LEVEL` | Backend log level (`DEBUG`, `INFO`, `WARNING`...) | `INFO` |
| `COOKIE_SECURE` | Local run only: `true` sends the session cookie only over HTTPS. Docker always uses `true`. | `false` |
| `DATABASE_URL` | Local run only. Docker builds the PostgreSQL address itself. | `sqlite:///./spike.db` |
| `POSTGRES_USER`, `POSTGRES_DB` | PostgreSQL user and database (Docker) | `transcendence` |
| `POSTGRES_PASSWORD` | PostgreSQL password (Docker) | random value |
| `HTTPS_PORT`, `HTTP_PORT` | Ports published on the host. HTTP only redirects to HTTPS. | `8443`, `8080` |
| `CERT_HOSTS` | Names and IPs covered by the self-signed certificate, comma-separated | `localhost,127.0.0.1` |
| `BIND_ADDRESS` | Address the published ports listen on. `127.0.0.1` behind a reverse proxy (the server) | `0.0.0.0` |
| `TRUSTED_PROXIES` | Address range of the reverse proxy whose `X-Forwarded-For` gives the real client IP for the rate limits. Keep the default when nginx is reached directly; the server uses `0.0.0.0/0`, safe there because only its Caddy can reach the port | `127.0.0.1/32` |
| `MEDIA_DIR` | Local run only: folder for uploaded avatars. Docker uses a volume. | `./media` |
| `ALLOWED_ORIGINS` | Comma-separated origins the site is served from (`scheme://host[:port]`); only their pages may open the WebSocket. Empty: the page must have the host of the request. The server uses `https://transcendance.codeky.fr` | empty |
| `CORS_ORIGINS` | Optional, comma-separated origins allowed to call the API with cookies | the Vite dev server in development, none in production |
| `API_DOCS` | Optional, `false` hides the interactive API documentation | `true` |

The frontend optionally reads `VITE_API_URL`, the address of the backend (default `http://localhost:8000` in development, empty in the Docker build so the API is called on the same origin).

### Run the project (Docker)

```bash
make up               # build and start everything in the background
```

Then open **https://localhost:8443** and accept the self-signed certificate warning. The same command without `make` is `docker compose up --build` (after creating `.env`).

```bash
make logs             # follow the logs of every container
make ps               # list the containers and their state
make down             # stop the containers (database and avatars are kept)
make down-volumes     # stop and DELETE the database, avatars and certificate
```

Three containers are started. Only nginx is reachable from the host:

| Service | Image | Role |
|---|---|---|
| `nginx` | built from `nginx/Dockerfile` | Serves the built React app over HTTPS (TLS 1.2/1.3), redirects HTTP to HTTPS, and forwards `/api/` and the WebSocket `/ws` to the backend |
| `backend` | built from `backend/Dockerfile` | FastAPI served by uvicorn, as an unprivileged user |
| `db` | `postgres:16-alpine` | PostgreSQL; the backend waits for its health check before starting |

Data is kept in three Docker volumes: `db-data` (database), `media` (avatars) and `certs` (the certificate, generated on the first start).

To play from another computer, add this machine's hostname or IP to `CERT_HOSTS` in `.env`, run `make down-volumes` once (it also deletes the database) or remove only the `ft_transcendence_certs` volume, then `make up`, and open `https://<hostname>:8443`.

If `.env` is deleted and generated again (for example by `make fclean`), the new `POSTGRES_PASSWORD` no longer matches the existing database: run `make down-volumes`.

### Run locally without Docker (development)

Run these commands from the repository root.

```bash
make build            # create the virtual environment, install dependencies, create .env
make run              # apply the database migrations, start the API with auto-reload
make migrate          # apply the database migrations only
make revision m="..." # generate a migration after changing a model
make test             # run all backend tests
make test_<name>      # run only the tests whose name contains <name>
make tests-list       # list every test name
make freeze           # write the exact installed versions to requirements.lock.txt
make clean            # remove caches and local databases
make fclean           # clean + remove the virtual environment and .env
make re               # fclean, then build
```

A local database created before the migrations existed (`spike.db`) must be deleted once with `make clean`, so that `make migrate` can create it again.

The frontend runs separately, with the backend started:

```bash
cd frontend
npm install           # first time only
npm run dev           # development server
```

### Access

With Docker:
- Application: https://localhost:8443
- API: https://localhost:8443/api/
- Interactive API documentation: https://localhost:8443/api/docs
- Health check: https://localhost:8443/api/health
- WebSocket: wss://localhost:8443/ws

Without Docker:
- API (local): http://127.0.0.1:8000
- Interactive API documentation: http://127.0.0.1:8000/api/docs
- Frontend (local): http://localhost:5173
- Uploaded avatars are served by the backend under `/api/media/avatars/`

### Deployment to the production server

The `production` branch is deployed automatically to the team server (`zekypi`, a Raspberry Pi reachable through Tailscale) on every push to it:

```bash
git checkout production
git merge main          # or any change to deploy
git push                # starts the "Deploy to production" workflow
```

The progress and the result are in the repository's **Actions** tab. The workflow can also be started by hand from that tab (only for the `production` branch).

**Public addresses:**
- **https://transcendance.codeky.fr**: the site. The frontend, the API (`/api/...`) and the WebSocket (`/ws`) share this one origin, so the session cookie needs no CORS.
- **https://api.transcendance.codeky.fr**: direct access to the API only (`/api/...`, `/ws`). The root opens the interactive documentation, and every other path answers 404.

The server's Caddy (`deploy/Caddyfile`) serves both domains with Let's Encrypt certificates and forwards to the project's nginx. On the server, nginx only listens on `127.0.0.1:8443` (`BIND_ADDRESS=127.0.0.1`), so the stack cannot be reached without Caddy.

**How it works** (`.github/workflows/deploy.yml`, `deploy/`):
1. The GitHub runner joins the tailnet with a short-lived, tagged Tailscale node (`tag:ci`).
2. It sends a git bundle of the `production` branch over SSH to the `transcendence` user. The server never needs access to GitHub.
3. On the server, the SSH key can only run `deploy/deploy.sh`, installed as `/usr/local/bin/ft-transcendence-deploy`. That script updates the clone in `/home/transcendence/Documents/ft_transcendence`, creates `.env` with fresh secrets the first time, then runs `docker compose up -d --build`. The database, avatars and certificate stay in their volumes.

**Isolation:** the deployment can only reach this project.
- The `transcendence` user has no password, no `sudo` and is not in the `docker` group. Its home folder is closed to other users.
- Docker runs in **rootless** mode for this user only. The containers and the deployment have this user's rights and nothing more: no access to the other users' files, nor to the other applications of the server.
- The SSH key is restricted in `authorized_keys`, a root-owned file that the user cannot change: `restrict` (no shell, terminal or forwarding), `command=` (only the deploy script), and `from=` (only from Tailscale addresses).

**One-time setup** (already done for zekypi; for another server, adapt the names in `deploy/`):
1. On the server, from a copy of the `deploy/` folder: `sudo bash server-setup.sh`. Read the script first. It installs the rootless Docker packages, creates the user, allows it in the SSH configuration (`AllowUsers`), creates the deploy key, and prints the values of the secrets. An optional argument, a git bundle of `production`, also runs the first deployment. `--new-key` replaces the deploy key (the old one stops working). The script can be run again safely.
2. Tailscale admin console:
   - In **Access controls**, declare the tag and allow it to reach only SSH on the server:
     ```json
     "tagOwners": { "tag:ci": ["autogroup:admin"] },
     "grants": [{ "src": ["tag:ci"], "dst": ["<server>"], "ip": ["tcp:22"] }]
     ```
     (if the policy already uses `acls` instead of `grants`, add the equivalent rule there).
   - In **Settings → OAuth clients**, create a client with the `auth_keys` write scope and the tag `tag:ci`.
3. Public domains: point the DNS `A` records of both domains to the server's public IP, then run `sudo bash caddy-setup.sh` from the `deploy/` folder. The script backs up `/etc/caddy/Caddyfile`, adds `deploy/Caddyfile` once, validates the result and reloads Caddy, or restores the backup if the configuration is invalid.
4. GitHub repository (the owner or an admin): **Settings → Secrets and variables → Actions**, add `TS_OAUTH_CLIENT_ID`, `TS_OAUTH_SECRET`, `DEPLOY_HOST`, `DEPLOY_KNOWN_HOSTS` and `DEPLOY_SSH_KEY`. The setup script prints the last three. Then delete the key file it wrote on the server.

**Useful commands on the server** (as an administrator):

```bash
sudo -iu transcendence                       # then:
export XDG_RUNTIME_DIR=/run/user/$(id -u) DOCKER_HOST=unix:///run/user/$(id -u)/docker.sock
cd ~/Documents/ft_transcendence && docker compose ps
docker compose logs -f backend
```

---

## Resources

### References

- FastAPI, security tutorial: https://fastapi.tiangolo.com/tutorial/security/
- SQLAlchemy 2.0 ORM quickstart: https://docs.sqlalchemy.org/en/20/orm/quickstart.html
- PyJWT documentation: https://pyjwt.readthedocs.io
- MDN, Set-Cookie header: https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Set-Cookie
- OWASP Password Storage Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
- OWASP Session Management Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html
- OWASP Input Validation Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html
- OWASP File Upload Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html
- FastAPI, request files: https://fastapi.tiangolo.com/tutorial/request-files/
- FastAPI, static files: https://fastapi.tiangolo.com/tutorial/static-files/
- Pillow, ImageOps: https://pillow.readthedocs.io/en/stable/reference/ImageOps.html
- MDN, FormData: https://developer.mozilla.org/en-US/docs/Web/API/FormData
- React documentation: https://react.dev
- React Router documentation: https://reactrouter.com
- Tailwind CSS 4 documentation (theme variables, Vite plugin): https://tailwindcss.com/docs
- Fontsource, self-hosted fonts: https://fontsource.org/docs/getting-started/install
- MDN, Content Security Policy `font-src`: https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Content-Security-Policy/font-src

### Use of AI

#### mlorenzo:

- AI was used to fill the readme, correct typo, helped with the search of ressources and has a teaching tool. It has also been used to correct bugs but all code corrected by AI has been understood and verified.

#### elsahin:

- AI (Claude Code) was used as an assistant on the frontend: to speed up the Tailwind setup, to generate design proposals that the team chose from, to help write the lobby and game screens, and to check the pages in a browser. I decided what to build, how it should look and feel, and in which language, and I read, tested and adapted the code before committing it.

#### zakburak:

- AI was used as an assistant on my tasks. It helped me write code for Docker and HTTPS, the database schema and migrations, the backend foundation, the WebSocket layer and the deployment. I also used it to explain tools I didn't know (SQLAlchemy, Alembic), to look for security problems, and to help write the documentation. I chose what to build and asked for changes, for example UUIDs instead of sequential ids, profiles addressed by name, and a server account limited to this project.

#### avauclai:

- AI (Claude Code) was used to think through the architecture of my part (game engine, rooms, reconnection), to answer questions about technical choices, and to help me connect my part to the work of the others and understand their code better. It was also used to review the state of the project and to draft my sections of this README.

---

## Team Information

### zakburak

- **Role(s):** Technical Lead / Architect, Developer
- **Responsibilities:** Defines the technical architecture and makes technology stack decisions. Ensures code quality and best practices, and reviews critical code changes. Sets up the infrastructure (Docker, HTTPS, database schema and migrations) and builds the real-time WebSocket layer and the backend framework foundation.

### avauclai

- **Role(s):** Product Owner (PO), Developer
- **Responsibilities:** Defines the product vision and prioritizes features. Maintains the product backlog, makes decisions on features, and validates completed work. Develops the game itself: game rules and engine, multiplayer rooms, reconnection handling and game customization.

### elsahin

- **Role(s):** Developer
- **Responsibilities:** Implements features and modules, takes part in code reviews, tests and documents their work. Builds the frontend (interface, responsive layout and game UI), spectator mode, game statistics and match history, and the gamification system.

### mlorenzo

- **Role(s):** Project Manager (PM) / Scrum Master, Developer
- **Responsibilities:** Organizes team meetings and planning sessions, tracks progress and deadlines, ensures team communication, and manages risks and blockers. Develops authentication and user management, friends, chat and advanced chat features, and writes the Privacy Policy, Terms of Service and README.

---

## Project Management

**Organization of the work.** The plan is in `orga.md`. The 13 modules are grouped into four areas, each with an owner: A, zakburak (real-time sockets, framework, ORM, infrastructure); B, avauclai (web game, multiplayer, remote players and reconnection, game customization); C, elsahin (spectator mode, game statistics, gamification, the frontend); D, mlorenzo (user management, user interaction, advanced chat, authentication, legal pages, README). Each shared task (Docker and HTTPS, database schema, authentication, frontend shell, legal pages, concurrency safety) has an owner and a different reviewer. The work was planned in three phases: foundations and a first vertical slice, then the major modules and the modules that depend on them, then the last minor modules, polish and evaluation preparation. A check of the mandatory part was planned at the end of the first and second phases.

**Git workflow.** The `main` branch holds the project, and a push to the `production` branch deploys it (see "Deployment to the production server"). The WebSocket message format and the API conventions were written down early (`docs/protocol.md`).

**Meetings:** A call each week to look the advencements of the past week

**Tools used for project management:** github

**Communication channels:** A Discord server

---

## Technical Stack

### Frontend

- **React 18** with **React Router 6** for the pages and client-side routing
- **Vite 5** as the development server and build tool
- **Tailwind CSS 4** (Vite plugin) for the styles, with the design system's colors and fonts declared once as theme variables in `src/styles.css`
- **Bungee** and **Rubik** fonts, self-hosted with **Fontsource** (the Content Security Policy only allows fonts served by the site itself)
- The native `fetch` API for calls to the backend, and the native `WebSocket` API for rooms and games
- The **Web Audio API** for the game sounds, generated in the browser (no audio file)

### Backend

- **Python 3.12** with **FastAPI**, an asynchronous web framework, served by **uvicorn**
- **Pydantic** for request and response validation
- **PyJWT** for signed session tokens
- **argon2-cffi** for password hashing
- **Pillow** to validate and process uploaded avatar images
- **python-multipart** to receive file uploads
- **StaticFiles** (Starlette) to serve avatars and the default avatar

### Database

- **SQLAlchemy 2.x** ORM for the data layer.
- **PostgreSQL 16** is the database of the project when it runs with Docker (driver: **psycopg 3**).
- **SQLite** is used for local development without Docker and for the automated tests.

### Other technologies and libraries

- **pytest** and **httpx2** for automated tests
- **make** and a Python virtual environment for the local build, run and test commands
- **Docker** and **Docker Compose** to run the whole project with one command
- **nginx** as the HTTPS reverse proxy, with a self-signed certificate generated by **OpenSSL** on the first start

### Justification of major technical choices

- **FastAPI:** it is asynchronous, validates data automatically through type hints, and has native WebSocket support for the real-time features.
- **PostgreSQL:** our data is relational (users, friends, matches, messages), and PostgreSQL enforces its rules with foreign keys, unique keys and `CHECK` constraints. It also handles several writes at the same time, while SQLite allows only one, so SQLite is kept for local runs and tests.
- **SQLAlchemy and Alembic:** the tables are written as Python classes, the same code runs on PostgreSQL and SQLite, and each schema change is a versioned migration.
- **Docker Compose and nginx:** one command starts the same project on every machine. nginx is the only entry point: it handles HTTPS and serves the site, the API and the WebSocket from one address.
- **Argon2 for passwords:** it is the current first choice of OWASP for password storage, and the salt is stored inside the hash, so a single column is enough.
- **Session in an HttpOnly cookie:** JavaScript can't read the cookie, which protects the session from script injection. The browser also sends the same cookie on the WebSocket handshake, so one mechanism can authenticate both the REST API and the real-time connection.
- **Avatars re-encoded on the server:** an uploaded file is never trusted (name, declared type or content). It is opened with Pillow, checked, cropped to a square and saved as a new 256 × 256 PNG under a random name, so hidden data in the original file is discarded and path traversal is impossible. The database only stores the file name, and the URL is built by the backend.
- **React and Vite:** component-based pages with a shared authentication context, so one update (for example a new avatar) refreshes every part of the interface.
- **Tailwind CSS and one design system:** the colors, fonts and animations are defined once (`src/styles.css`), and the elements used everywhere (buttons, inputs, cards, links) have one shared class list each (`src/lib/ui.js`). Every page looks the same without a large stylesheet, and the whole look can be changed in one place. The interface has a single dark theme ("Arcade cabinet": violet on deep ink, one yellow accent for danger), with flat colors and hard shadows.
- **Validation and database constraints:** inputs are validated by Pydantic, and uniqueness is enforced by the database, so two simultaneous sign-ups can never create the same account.

---

## Database Schema

The schema is defined by the SQLAlchemy models in `backend/app/models/` and created by the Alembic migrations in `backend/alembic/versions/`. PostgreSQL 16 runs it in Docker, and SQLite runs it locally and in the tests.

### Diagram

```mermaid
erDiagram
    users ||--o{ friendships : "is in"
    users ||--o{ blocks : "blocks / is blocked"
    users ||--o{ channel_members : "is member"
    channels ||--o{ channel_members : has
    channels ||--o{ messages : contains
    users |o--o{ messages : sends
    users |o--o{ matches : wins
    matches ||--|{ match_players : has
    users |o--o{ match_players : "plays as"
    users ||--o{ user_achievements : unlocks
    achievements ||--o{ user_achievements : "unlocked by"

    users {
        uuid id PK
        string email UK
        string display_name UK
        string password_hash
        string avatar_path
        string bio
        int xp
        timestamptz last_seen_at
        timestamptz created_at
    }
    friendships {
        uuid user_low_id PK,FK
        uuid user_high_id PK,FK
        uuid requester_id FK
        string status "pending | accepted"
        timestamptz created_at
        timestamptz accepted_at
    }
    blocks {
        uuid blocker_id PK,FK
        uuid blocked_id PK,FK
        timestamptz created_at
    }
    channels {
        uuid id PK
        string kind "global | room | dm"
        string key UK
        timestamptz created_at
    }
    channel_members {
        uuid channel_id PK,FK
        uuid user_id PK,FK
        timestamptz joined_at
        timestamptz last_read_at
    }
    messages {
        uuid id PK
        uuid channel_id FK
        uuid sender_id FK
        string kind "text | game_invite"
        string content
        string room_code
        timestamptz created_at
    }
    matches {
        uuid id PK
        string room_code
        json settings
        timestamptz started_at
        timestamptz ended_at
        uuid winner_id FK
    }
    match_players {
        uuid id PK
        uuid match_id FK
        uuid user_id FK
        int rank
        int words_found
        int xp_gained
    }
    achievements {
        uuid id PK
        string code UK
        string name
        string description
        int xp_reward
    }
    user_achievements {
        uuid user_id PK,FK
        uuid achievement_id PK,FK
        timestamptz unlocked_at
    }
```

### Tables and relationships

| Table | Module | Content |
|---|---|---|
| `users` | #11, #10 | Accounts and profiles. `xp` is the total experience; the level is computed from it. `last_seen_at` is shown for offline users (the online status itself comes from the WebSocket presence). |
| `friendships` | #11, #12 | Friend requests and friends. There is one row per pair of users, whatever the direction of the request. |
| `blocks` | #13 | Users blocked by another user. |
| `channels` | #12 | Chat channels. The unique `key` (`global`, `room:<code>` or `dm:<low id>:<high id>`) prevents duplicates. |
| `channel_members` | #12 | The members of a DM channel, and when each member last read it (for unread counts). |
| `messages` | #12, #13 | Stored messages. A `game_invite` message carries the code of the room to join. |
| `matches` | #9 | One row per finished game, with the settings used and the winner. |
| `match_players` | #9, #10 | One row per player of a match: final rank, accepted words and XP gained. |
| `achievements` | #10 | The list of achievements. They are data, so new ones need no schema change. |
| `user_achievements` | #10 | Which user unlocked which achievement, and when. |

Design choices:
- **Integrity is enforced by the database**, not only by the code: unique keys, foreign keys and `CHECK` constraints (for example, nobody can block themselves, two players of one match cannot share a rank, and an invitation must name a room).
- **Friendships are stored once per pair.** The two ids are stored in order (`user_low_id < user_high_id`), so "A asks B" and "B asks A" fall on the same primary key and can never coexist. `requester_id` says who sent the request, and `Friendship.pair(a, b)` builds the key.
- **Deleting an account** removes that user's own data (friendships, blocks, memberships, achievements) with `ON DELETE CASCADE`. It does not break other users' data: their matches and conversations stay, with the deleted user replaced by `NULL` (`ON DELETE SET NULL`).
- **Enumerations** (`status`, `kind`) are stored as short strings with a `CHECK` constraint instead of native PostgreSQL enums. Adding a value later is a simple migration, and the schema stays compatible with SQLite.
- **Constraint names follow a convention** (`pk_`, `fk_`, `uq_`, `ck_`, `ix_` prefixes, set in `app/core/db.py`), which Alembic needs in order to change or drop them later.
- **Ids are random UUIDs** (uuid4) in every table, never sequential numbers: an id seen in an API answer or a message tells nothing about how many rows exist and cannot be guessed (migration 0003).
- **Indexes** cover the frequent queries: a user's friends, blocks and memberships, a user's match history (`match_players.user_id`, `matches.ended_at`), a channel's history (`messages(channel_id, created_at)`) and the leaderboard.

### Migrations

- Docker applies the migrations automatically each time the backend container starts (`alembic upgrade head` in `backend/docker-entrypoint.sh`).
- Locally, `make migrate` applies them, and `make run` does it before starting the API.
- After changing a model, run `make revision m="what changed"`. It generates a new file in `backend/alembic/versions/`, which must be read, then committed with the model change.
- The test `test_migrations_match_models` fails if the models and the migrations differ, so a forgotten migration is caught by `make test`.

### Key fields and data types

**`users`**

| Field | Type | Constraints |
|---|---|---|
| `id` | UUID | primary key, random (uuid4), never sequential |
| `email` | string (254) | unique, indexed, stored in lowercase |
| `display_name` | string (30) | unique |
| `display_name_key` | string (30) | the display name in lowercase, set automatically; unique, so `Alice` and `alice` cannot both exist |
| `password_hash` | string (255) | Argon2 hash, never the password |
| `avatar_path` | string (255) | nullable (default avatar when empty), stores only the file name |
| `bio` | string (280) | nullable |
| `xp` | integer | default 0, never negative |
| `last_seen_at` | timestamp with time zone | nullable |
| `created_at` | timestamp with time zone | UTC, set automatically |

**`friendships`**

| Field | Type | Constraints |
|---|---|---|
| `user_low_id`, `user_high_id` | UUID | primary key together, foreign keys to `users` (cascade), `user_low_id < user_high_id` |
| `requester_id` | UUID | foreign key to `users`, equal to one of the two ids |
| `status` | string | `pending` or `accepted` |
| `created_at`, `accepted_at` | timestamp with time zone | `accepted_at` is nullable |

**`messages`**

| Field | Type | Constraints |
|---|---|---|
| `id` | UUID | primary key, random |
| `channel_id` | UUID | foreign key to `channels` (cascade) |
| `sender_id` | UUID | foreign key to `users`, nullable (set to `NULL` if the account is deleted) |
| `kind` | string | `text` or `game_invite` |
| `content` | string (500) | |
| `room_code` | string (8) | required when `kind` is `game_invite` |
| `created_at` | timestamp with time zone | indexed with `channel_id` |

**`matches`** and **`match_players`**

| Field | Type | Constraints |
|---|---|---|
| `matches.settings` | JSON | the room settings (lives, turn durations, difficulty) |
| `matches.started_at`, `matches.ended_at` | timestamp with time zone | `ended_at >= started_at`, `ended_at` indexed |
| `matches.winner_id` | UUID | foreign key to `users`, nullable |
| `match_players.rank` | integer | 1 = winner, unique within a match, at least 1 |
| `match_players.user_id` | UUID | foreign key to `users`, nullable, unique within a match, indexed |
| `match_players.words_found`, `match_players.xp_gained` | integer | default 0, never negative |

---

## Features List

| Feature | Description | Team member(s) |
|---|---|---|
| Registration | Creates an account from an email, a display name and a password. Validates the input and rejects duplicates. | mlorenzo |
| Login | Checks the credentials and starts a session stored in an HttpOnly cookie. The error is the same for an unknown email and a wrong password. | mlorenzo |
| Logout | Deletes the session cookie. | mlorenzo |
| Current user | Returns the logged-in user. A reusable dependency (`get_current_user`) lets every route and the WebSocket layer know who is calling. | mlorenzo |
| Password security | Passwords are hashed with Argon2, with a random salt, and never stored in clear text. | mlorenzo |
| Input validation | Email format, display name pattern and length, and password length are validated in the backend. | mlorenzo |
| Common error format | Every API error returns the same JSON structure with a code and a message. | mlorenzo |
| Session check | `GET /api/auth/session` tells the frontend who is logged in when it starts. It always answers 200 (the user, or `null`), so visitors who are not logged in do not cause error lines in the browser console. | mlorenzo |
| Profile addresses by name | A profile's address is `/profile/<display name>`, not its sequential id, so the URLs neither reveal the number of users nor let anyone walk through every account. Names are unique whatever the case, which also prevents impersonation (`Alice` vs `alice`). | zakburak |
| Profile page | Shows a user's avatar, display name, bio and join date. Any logged-in user can view any profile. The public view never contains the email, which is only returned to its owner. | mlorenzo |
| Edit profile | Change the display name and the bio. Only the modified fields are sent and updated. Values are validated in the frontend and in the backend, a display name already taken is reported as a conflict, and unknown fields are rejected. | mlorenzo |
| Avatar upload | Upload a JPEG, PNG, WebP or GIF image of up to 2 MB, with a preview before sending. The server checks that it is a real image, refuses images with too many pixels, fixes its orientation, crops it to a square and saves it as a new 256 × 256 PNG under a random name. | mlorenzo |
| Default avatar and avatar removal | Users without an avatar get a default image, and can remove their avatar to return to it. Replacing or removing an avatar deletes the old file. | mlorenzo |
| Frontend pages and navigation | Login, registration, profile and edit-profile pages, a navigation bar showing the current user, and route protection that sends logged-out visitors to the login page. | mlorenzo |
| Game engine | Server-side game rules, independent from the network: random first player, fixed turn order that skips eliminated players, hidden turn timer, lives, elimination, winner and final ranking. | avauclai |
| Word validation | A submitted word must contain the current syllable, exist in the dictionary and not have been played yet in the game. Case and accents are ignored (`Élève` = `eleve`). | avauclai |
| Syllable generator | Syllables of 2 or 3 letters are ranked by how many dictionary words contain them. The difficulty (easy, medium, hard) chooses a band of that ranking, and the same syllable never comes twice in a row. | avauclai |
| French word list | 159,916 French word forms from Lexique 4, including plurals, feminines and conjugated verbs, with abbreviations and onomatopoeias filtered out. A script rebuilds the list from the source. | avauclai |
| Game settings | Lives, minimum and maximum turn duration, and number of players can be set per game, with defaults and validated ranges. | avauclai |
| WebSocket protocol | One documented message format for rooms and games, shared by the backend and the frontend (`docs/protocol.md`). | avauclai |
| Game rooms | Create a room and get a 6-character code and an invite link. Rooms are public or private and hold up to 16 players plus spectators. The host changes the settings and starts the game; if the host leaves, the oldest member takes over. The server is the only authority on the game state. | avauclai |
| Reconnection | A player who loses the connection or refreshes the page keeps their place for 30 seconds and finds the game where it is. After that, they are removed from the room. | avauclai |
| Brute-force protection | Login and registration are limited to 10 attempts per minute per IP (burst of 5), then answer 429 with the common JSON error. Opening WebSockets is limited too (2 per second, 10 at the same time per IP). Behind the server's proxy, the real client IP is used, and a forged `X-Forwarded-For` is ignored. | zakburak |
| Content Security Policy | The site's pages may only load scripts, styles, images and connections from the site itself, and cannot be embedded in a frame: an injected script (XSS) would not run. | zakburak |
| WebSocket connection | `wss://<host>/ws`, authenticated with the session cookie, with origin check, message size and rate limits, one socket per user (a new tab replaces the old one), and a common error format. `system.ping` checks the connection. | zakburak |
| Real-time broadcast | Messages to one user, to a group (room, lobby, chat channel) or to everyone, without a slow client slowing down the others. Members of a group receive its messages again as soon as they reconnect. | zakburak |
| Public hosting and automatic deployment | Every push to `production` is deployed to https://transcendance.codeky.fr by a GitHub Actions workflow, through Tailscale and a restricted SSH key, as an isolated user with rootless Docker. | zakburak |
| One-command deployment over HTTPS | `make up` starts the database, the backend and the nginx reverse proxy. The site is served only over HTTPS, and HTTP redirects to it. | zakburak |
| Health check | `GET /api/health` checks that the API and the database answer. Docker uses it to start nginx only once the backend is ready. | zakburak |
| Safe production settings | In production, the backend refuses to start with a weak secret, non-`Secure` cookies or SQLite, and CORS is closed. | zakburak |
| Unexpected errors | A bug returns the common JSON error format (`internal_error`) without any internal detail, and its traceback goes to the server log. Unknown routes and wrong methods also answer in the common format (`not_found`, `method_not_allowed`). | zakburak |
| Design system | One dark "Arcade cabinet" theme for the whole interface: color, font and animation tokens in Tailwind, shared styles for buttons, inputs, cards and links, self-hosted fonts. Every existing page (login, registration, profile, edit profile, Privacy Policy) was moved to it. | elsahin |
| Responsive layout and navigation | Navigation bar with the logo, Play and Settings links, the current user and logout; a footer stuck to the bottom; every page usable on a phone. | elsahin |
| Lobby | Home page after login: create a room, join one with its 6-character code (checked in the browser), and the list of public rooms with their status (open, in game, full), players, host, lives, difficulty and spectators. The list updates live from the server (`lobby.subscribe`), with the number of people in public rooms; an eye button watches any room as a spectator, and a last "New room" card creates one. A short example turn plays once next to the title to show how the game works. | elsahin |
| Game screen | Players seated around the syllable, with their lives, the current player highlighted, what they type shown live, eliminated and offline players marked; a burning fuse without countdown (the turn duration is hidden) that speeds up, turns red and shakes once the bomb can explode; a needle in the bomb that turns toward the current player; the syllable highlighted in what is typed and in the last moves (accents ignored, like the server); a refused word's reason shown under the player's seat for everyone; the word input, which flashes green or shakes red on Enter; a heart that bursts when a life is lost; the list of words already played, the players' scores, the last moves and an invite link. Before and between games: a waiting room (members, host, player or spectator, settings editable by the host, start button) and the result of the last game: the podium, then the highlights (the longest word spelled out in tiles, the fastest answer, the best streak and the last explosion, each with its player). The end of a game stays on the board for a few seconds: victory card, winner highlighted, confetti, then the waiting room (skippable). Everything comes from the server's WebSocket events. | elsahin |
| Statistics and match history | Every finished game is saved. A player's profile shows their games played, wins with the win rate, words found and best game, then their last games: result, words found, when, duration, difficulty and players; each game opens on its full ranking. | elsahin |
| Gamification | Each game gives XP (for playing, for each word, for a win, plus the achievements unlocked) and the level comes from the XP. 11 achievements, from the first game to 50 wins. At the end of a game, each player sees what they won: XP, the level bar filling up, a level up, the achievements unlocked. A profile shows the level and every achievement, unlocked or not. A leaderboard ranks the players by XP or by wins. The navigation bar shows the player's level. | elsahin |
| Spectator mode | Watch a room from the lobby or switch to "Watch" in the waiting room. Spectators see the game live (syllable, typing, words, lives) with a "Spectator mode" badge and no word input; the room header shows who is watching. The server refuses any word they send. | elsahin |
| Game sounds | Arcade sounds generated in the browser: game start, your turn, word accepted or refused, explosion, elimination, victory and defeat. A sound button in the room turns them off, and the choice is remembered. Sound only repeats what the screen shows. | elsahin |
| Friends | Search players by name, send, accept, decline or cancel friend requests, remove a friend (also from their profile). Friends are listed online first, with "En ligne" or when they were last seen; their status changes live (`presence.update`). The number of requests received shows on the "Amis" link of the navigation bar, and the lobby lists the friends online. | mlorenzo (server, first version of the page), elsahin (interface) |
| Login and register pages | On wide screens, the game's logo, tagline and example turn next to the form; on phones, only the logo above the form. | elsahin |
| Global chat | Every logged-in user talks in one shared chat. Messages are stored, and the last 50 are loaded when arriving, with "Charger les messages plus anciens". | mlorenzo |
| Room chat | The people of a game room (players and spectators) talk together next to the board, in a tab beside the last moves during a game, with the number of unread messages. Only members can write or read. The chat is deleted when the room closes. | mlorenzo (chat), elsahin (its place next to the game) |
| Private conversations | One-to-one conversations with a list of conversations, last message preview and unread counters. | mlorenzo |
| Message storage | Messages are validated (1 to 500 characters), stored with their channel, and read back with a cursor-based pagination. | mlorenzo |
| Chat and profiles | The name of an author links to their profile, and an "Envoyer un message" button on profiles and a "Message" button on the friends list open the conversation. | mlorenzo |
| Chat protection | At most 5 messages per 5 seconds per user, text shown as plain text (no HTML injection), and the sender of a message is never taken from the client. | mlorenzo |
| Chat notifications | A badge on the "Chat" link shows the unread count (capped at 9+) for new DM and global messages received while away from the chat page. A bottom-left toast appears for each new message and auto-dismisses after 5 seconds. | mlorenzo |
| Block users | A user can block another one from their profile or from a private conversation. Private messages and invitations are refused in both directions, and the messages of a blocked user are not delivered to the blocker nor shown in the global and room history. A list of blocked users allows unblocking. | mlorenzo |
| Typing indicator | "alice écrit..." in private conversations and in rooms. Signals are throttled on both sides and never stored. | mlorenzo |
| Game invitations | "Inviter à jouer" in a private conversation creates a private room (or reuses the user's room) and sends the code as a message with a "Rejoindre" button. | mlorenzo |
| Profile access from the chat | A header in each private conversation, and the avatar and name of every author, lead to the profile. | mlorenzo |
| French interface | Every page is in French, including the Privacy Policy. API errors (in English) are shown in French from their error code, and an unreachable server gives a clear message. | elsahin |
| No console errors | Every page was checked in a browser with no error or warning in the console. | elsahin |

---

## Modules

### Chosen modules and points

| # | Module | Type | Points | Team member(s) |
|---|---|---|---|---|
| 1 | Real-time sockets | Major | 2 | zakburak |
| 2 | Framework front + back | Major | 2 | zakburak (backend), elsahin (frontend) |
| 3 | ORM | Minor | 1 | zakburak |
| 4 | Web-based game | Major | 2 | avauclai |
| 5 | Multiplayer 3+ | Major | 2 | avauclai |
| 6 | Remote players + reconnection | Major | 2 | avauclai |
| 7 | Game customization | Minor | 1 | avauclai |
| 8 | Spectator mode | Minor | 1 | elsahin |
| 9 | Game stats + match history | Minor | 1 | elsahin |
| 10 | Gamification | Minor | 1 | elsahin |
| 11 | Standard user management | Major | 2 | mlorenzo |
| 12 | User interaction (chat, profile, friends) | Major | 2 | mlorenzo |
| 13 | Advanced chat | Minor | 1 | mlorenzo |

**Total points:** 20 (7 major modules = 14 points, 6 minor modules = 6 points). The subject requires 14.

### Justification and implementation

#### 1. Real-time sockets

**Why:** the game, the chat and the online status need the server to push updates to the browsers immediately. A WebSocket keeps one open connection per tab in both directions, which HTTP requests cannot do.

**Implemented so far:** the socket layer in `backend/app/ws/`, which every real-time feature builds on:
- `wss://<host>/ws`, authenticated with the session cookie (close code 4401 otherwise). The browser's origin is checked to block other sites (4403). Logging out closes the user's socket (4401).
- One JSON message format for everything (`{type, payload, id}`), with errors in the same spirit as the REST API (`bad_message`, `unknown_type`, `rate_limited`...). The socket stays open after an error.
- Limits: 4 KB per message, 20 messages per second per socket, frames over 64 KB refused before being read.
- One socket per user: a second tab replaces the first one (4409).
- A connection manager: send to a user, groups (rooms, lobby, chat channels) and broadcast, presence (who is online), and hooks when a user goes online or offline, for the reconnection grace period and the friends' online status.
- Sending never blocks: each socket has its own queue, and a client that does not read is disconnected instead of slowing down the others.
- A handler registry: each feature declares its message types in `app/ws/handlers/`, with automatic payload validation (Pydantic).
- On a deployment, sockets are closed with 1001 so that clients reconnect to the new server.
- `system.ping` answers `system.pong`, to check a connection end to end.
- 29 automated tests, plus an end-to-end check through nginx over `wss://`.

**Member:** zakburak

#### 2. Framework front + back

**Why:** a backend framework gives routing, validation and documentation for free, so the team can focus on the features. FastAPI was chosen for its native support of asynchronous code and WebSockets (needed for the real-time game), Pydantic validation, and automatic OpenAPI documentation.

**Implemented so far (backend):**
- `app/main.py` builds the application (`create_app()`): settings check, logging, CORS (development only), the common error handlers, the routes and the media files.
- `app/api/router.py` gathers every REST route under `/api`. To add a feature, create `app/api/<feature>.py` with its own `APIRouter(prefix="/<feature>")` and include it there.
- `app/core/config.py` reads every setting from the environment once, with a development and a production mode (see Configuration).
- `app/core/errors.py` gives every error the same JSON format, including framework errors and unexpected errors (no traceback sent to the client).
- Layers: `api/` (routes), `schemas/` (Pydantic input and output), `services/` (logic), `models/` (SQLAlchemy), `core/` (configuration, database, security, errors).
- The interactive documentation is served under `/api/docs`, also behind nginx.
- 12 automated tests for the health check, the error format and the configuration checks.

**Implemented so far (frontend):**
- React 18 with React Router: public pages (login, registration, Privacy Policy) and pages protected by `ProtectedRoute` (lobby, room, profile, settings), declared in `src/App.jsx`.
- `src/pages/` for the pages, `src/components/` for reusable parts (`game/` for the game screen), `src/api/` for the calls to the backend, `src/context/` for the logged-in user, `src/lib/` for shared helpers.
- Tailwind CSS 4 through its Vite plugin. The design system lives in `src/styles.css` (`@theme`: colors, fonts, animations) and `src/lib/ui.js` (shared class lists). Default Tailwind colors are not used, so every page follows the theme.
- Fonts bundled with the app (`@fontsource`), Latin subset only, which covers French accents.

**Members:** zakburak (backend), elsahin (frontend)

#### 3. ORM

**Why:** every feature stores data (users, friends, chat, matches, achievements). An ORM keeps the queries safe from SQL injection, lets the same code run on PostgreSQL and SQLite, and turns relations into attributes (`match.players`, `player.user`).

**Implemented so far:** SQLAlchemy 2 models for the whole schema (10 tables, see Database Schema), with constraints, cascades and indexes. Alembic migrations are applied automatically when the backend container starts, and a test checks that they match the models. Further tests show the constraints at work and a query across relationships (a user's match history, with the winner and the players of each match).

**Member:** zakburak

#### 4. Web-based game

**Why:** the game is the heart of the project. It is a real-time word game: players take turns, and each one must type a word containing a given syllable before a hidden timer runs out.

**Implemented so far:** the game engine (`backend/app/game/`), written as plain Python with no network, database or clock access. The server is authoritative: clients only send intentions (submit a word, leave), and the engine decides and returns the events to broadcast, in the `{type, payload}` format of the WebSocket protocol. The current time is passed in by the caller, which makes the engine deterministic and easy to test. It covers word validation (syllable, dictionary, words already played), turn order, the hidden turn timer, lives, elimination, the winner and the final ranking. Words are checked against a list of 159,916 French word forms built from Lexique 4, and every syllable that can be drawn appears in at least 50 words, so there is always an answer. The behavior is covered by 77 automated tests (25 for words and syllables, 31 for the game rules, 21 on the real word list). The message format between the server and the browsers is documented in `docs/protocol.md`.

The game interface (elsahin, see the Features List) is connected to the server through one WebSocket client (`src/lib/socket.js`, `src/context/SocketContext.jsx`): the lobby (`src/pages/LobbyPage.jsx`) and the room (`src/pages/RoomPage.jsx`, with `src/hooks/useRoom.js` and `src/components/game/`). The browser only sends intentions (`room.create`, `room.join`, `room.start`, `game.submit_word`, `game.typing`...) and shows the events the server sends back; every word is checked by the server.

**Member:** avauclai

#### 5. Multiplayer 3+

**Why:** a word game with a bomb is a party game: the pressure comes from watching the turn go around the table and from outlasting several opponents. With only two players, there is no elimination order and no real ranking.

**Implemented so far:** rooms on the WebSocket layer (`backend/app/game/rooms.py`, messages in `app/ws/handlers/rooms.py` and `game.py`). A room is created with a 6-character code (no ambiguous characters such as 0/O or 1/I/L), and others join it with the code or the `/room/<code>` link. A room can be public, so it appears in the live lobby list, or private. It holds up to 16 players plus spectators. The creator is the host: only the host changes the settings and starts the game, and if the host leaves, the oldest member becomes host. Each room runs one game at a time, with a fixed turn order that skips eliminated players, and every member receives the same events at the same time. Someone who joins while a game is running becomes a spectator until the next game.

Concurrency: the server runs a single asyncio event loop, and every method that reads or changes a room is synchronous (no `await` inside). Each call therefore runs from start to end before any other message is handled. Each room has a single authoritative state, and two words sent at the same moment are processed one after the other, so they cannot corrupt the game. The bomb timer and the grace periods run as background tasks that check the room again after each wait.

The interface (lobby, waiting room, game, game over) is connected to it (elsahin). Complete games were played locally with 2 and 3 players. The room layer is covered by 20 automated tests (creating and joining a room, full room, host change, a full turn, an explosion through to the end of the game, leaving during a game).

**Member:** avauclai

#### 6. Remote players + reconnection

**Why:** friends rarely sit at the same computer, so the game must work between distant machines. Over a real network, a refresh or a short connection loss is common, and it should not cost a player the game.

**Implemented so far:** players are on different machines and play over `wss://`; the site is online at https://transcendance.codeky.fr. When a member's socket closes (refresh, closed tab, lost network), they keep their place in the room for 30 seconds and are shown as offline to the others. The game goes on in the meantime, so their bomb can still explode. If they come back within 30 seconds, the room's full state (`room.state`, with the game `snapshot`) is sent to them, the others see them online again, and they keep playing. After 30 seconds they are removed from the room, and in a running game they are eliminated (`remove_player`). A second tab replaces the first one (close code 4409), so a player never controls the same seat twice. In the browser, the WebSocket client reconnects on its own and shows a banner while the connection is lost (elsahin). Both cases, coming back in time and being removed, are covered by automated tests.

**Member:** avauclai

#### 7. Game customization

**Why:** a group of beginners and a group of regular players do not want the same game. Lives, turn duration and syllable difficulty change its length and its pressure, and the defaults let anyone start without configuring anything.

**Implemented:** each room has its own settings (`RoomSettings` in `backend/app/game/rooms.py`), with defaults that are used when nothing is changed: lives (default 2, from 1 to 10), minimum and maximum turn duration (default 10 to 20 seconds, from 3 to 120), and syllable difficulty (easy, medium or hard, default medium). The room's visibility (public or private) can also be changed. Only the host can change them, with `room.settings`, and only between games. The server checks every value and refuses invalid ones (`invalid_settings`). The form is in the waiting room (`frontend/src/components/game/RoomSettings.jsx`, elsahin), and the lobby shows each public room's lives and difficulty.

**Member:** avauclai

#### 8. Spectator mode

**Why:** watching a game is how a new player learns it, and how friends follow a game they cannot join (it is running or full).

**Implemented:** on the server (avauclai's room layer), a member joins a room as a player or a spectator (`room.join` with `as`), and anyone who joins during a game becomes a spectator. A spectator can never be the current player, so any word they send is refused (`not_your_turn`, sent to them only) and what they type is never relayed. In the interface (elsahin): an eye button in the lobby watches any public room, "Watch" is the only choice for a running or full room, and the waiting room has a Play / Watch switch. During the game, spectators get the same live board with a "Spectator mode" badge instead of the word input, and the room header shows the spectators' avatars and count. Tested with three accounts: two players and one spectator, who saw the game live; a word forced through the spectator's own socket was refused by the server and never reached the players.

**Member:** elsahin (server side: avauclai)

#### 9. Game stats + match history

**Why:** players want to see how they do over time, and their history makes the profile worth visiting. It also feeds the gamification (#10).

**Implemented:** every finished game is saved when the engine sends `game.over` (`backend/app/services/matches.py`, called from the room layer): the room code, the settings used, start and end times, the winner, and each player's rank and number of words found, in the `matches` and `match_players` tables. A database error is logged and never breaks the room. A player whose account is deleted stays in the other players' history as "deleted account". Two endpoints give a player's statistics (games played, wins, win rate, words found, best game) and their match history, most recent first, page by page. On the profile page (`frontend/src/components/profile/`), the statistics are shown as tiles with a win rate meter, and the last games as a list (result, words found, when, duration, difficulty, players); each game opens on its full ranking, and "Voir plus" loads the next ones. Covered by 8 automated tests: a real game played over the WebSocket and then read through the API, a failed save that leaves the room working, totals over several games, paging, a deleted account, a game without winner, unknown player and login required.

**Member:** elsahin

#### 10. Gamification

**Why:** levels, achievements and a leaderboard give players a reason to come back and a goal beyond one game. The subject asks for at least three of these systems, saved in the database, with a progress interface.

**Implemented:** three systems (`backend/app/services/gamification.py`), computed when a finished game is saved (module #9):
- *XP and levels:* 10 XP for a game, 3 per word found, 50 for a win, plus the XP of the achievements unlocked. A player who found no word gets no XP for the game itself, and a game shorter than 30 seconds gives nothing, so starting and ending games on purpose does not farm XP. XP is added in the database (`UPDATE users SET xp = xp + n`), so two games ending at once cannot lose any. The level is computed from the XP, not stored: level N needs 50 × N × (N − 1) XP (100 for level 2, 300 for level 3, 600 for level 4...).
- *Achievements:* 11, from "First game" to "50 wins", some about one game (10 words, win without losing a life, win with 5 players or more, win in hard difficulty), some about totals. The catalog is defined in code and copied into the `achievements` table at startup, so adding one needs no migration. Each one is unlocked once and gives XP.
- *Leaderboard:* every player with at least one game, by XP or by wins; equal values share a rank, and the player's own row is given even when it is not in the page shown.

After `game.over`, each player receives a private `game.rewards` message (`docs/protocol.md`, section 4) with the XP won, the new level and the achievements unlocked. A failed reward is logged and never loses the saved match nor breaks the room. Endpoints: a player's progress and achievements, and the leaderboard (see Usage). In the interface (`frontend/src/components/gamification/`): the XP won in the victory card, then a rewards card in the waiting room with the level bar filling up from where it was, the level up and the achievements unlocked; the level and every achievement (locked ones greyed with their condition) on the profile; a leaderboard page with XP and wins tabs; the level next to the avatar in the navigation bar, updated after each game. Covered by 26 automated tests: the level formula, XP of a game, rewards of a game, an achievement unlocked only once, short games, every kind of achievement, the catalog sync, the leaderboard order, ties and paging, access rules, a real game played over the WebSocket that sends `game.rewards`, and a failed reward that keeps the match.

**Member:** elsahin

#### 11. Standard user management

**Why:** every other feature depends on knowing who the player is (rooms, friends, chat, statistics), and the subject requires secure sign-up and login.

**Implemented:** registration, login, logout and current-user endpoints (see the Features List). Passwords are hashed with Argon2, the session is a signed token in an HttpOnly cookie, inputs are validated with Pydantic, and uniqueness is guaranteed by database constraints. Users have a profile page, can edit their display name and bio, and can upload an avatar, which the server validates and re-encodes, with a default avatar when they have none. A shared `get_current_user` dependency protects routes for the whole team. The behavior is covered by 26 automated tests (8 for authentication, 10 for profiles, 8 for avatars).

Friends: search users by display name, send, accept, decline and cancel friend requests, remove a friend. The REST endpoints (`GET/POST/DELETE /api/friends/*`) cover every action. When any friend action is taken, the other party is notified in real-time over their WebSocket connection with `friend.request_received`, `friend.request_accepted`, `friend.request_cancelled` or `friend.removed` (see `docs/protocol.md`, section 11). The same actions are also available directly over WebSocket (`friend.send_request`, `friend.accept_request`, `friend.cancel_request`, `friend.remove`). Online status and "last seen" come from the WebSocket presence (section 10 of the protocol). Covered by 34 automated tests: search, sending, accepting, declining, cancelling, removing, access control, and 6 tests for the WebSocket notifications.

**Member:** mlorenzo

#### 12. User interaction (chat, profile, friends)

**Why:** the subject requires players to be able to chat with each other and manage their social relationships. A friend system (search, requests, online status) makes the game social.

**Implemented (friends):** covered by module 11 above. The backend exposes 8 REST endpoints and 4 WebSocket handlers for every friend action, with real-time push notifications to the other party. The frontend shows the friends page, the request badge on the navigation bar, the online friends in the lobby, and "last seen" in words, all kept live by `presence.update` and the new `friend.*` notifications.

**Implemented (chat):** users chat in a global channel, in the channel of their game room and in private conversations. Messages are sent over the WebSocket (`chat.send`), stored in the database and delivered in real time; the history is read through a paginated REST route (`GET /api/chat/messages`). The profile of each author is one click away. A badge on the "Chat" navigation link shows the unread count (capped at 9+), and a bottom-left toast appears for each new message received while away from the chat page. Covered by 38 automated tests (service, REST routes, WebSocket delivery, room cleanup).

**Member:** mlorenzo

#### 13. Advanced chat

**Why:** a chat open to everybody needs a way to stop unwanted contact, and a game needs a quick way to bring a friend into a room. These features make the chat usable between real people, and connect it to the game.

**Implemented:**
- **Block users:** `blocks` table (one row per blocker and blocked), `services/blocks.py` and `GET|PUT|DELETE /api/blocks`. The rules live in the service layer: a private message or an invitation is refused when either user blocked the other (`blocked_by_user`, `user_blocked`); the global and room chats do not deliver the messages of a blocked user to the blocker and hide them in the history.
- **Typing indicator:** `chat.typing`, relayed to the other person of a private conversation or to the members of a room, throttled to one signal per second by the server (and one per two seconds by the client), never stored, dropped silently when it makes no sense.
- **Game invitations from chat:** `chat.invite` stores a `game_invite` message carrying a room code. It uses the sender's room, or creates a private one, and the block is checked before the room exists. The recipient gets a "Rejoindre" button directly in the conversation.
- **Access to profiles from chat:** a header in each private conversation, and the avatar and name of every author, lead directly to the profile.
- **Chat history persistence:** already provided by module #12 (stored messages, cursor-based pagination). The entire history of a DM or room channel is replayed on each visit.
- **Read receipts:** when a user opens or receives a message in a private conversation, `POST /api/chat/dm/{id}/read` updates `last_read_at` in the database and immediately pushes a `chat.read` WebSocket message to the other person. Their chat panel listens for it and shows a "Lu ✓" indicator below the message list in real time.
- **Game notifications in chat:** when a game starts, the room's chat receives a system message "🎮 La partie commence !" and when it ends it receives "🏆 {winner} remporte la partie !" (or "💥 Tout le monde a perdu !"). These are `kind: "system"` messages stored in the database (migration `0004`) and broadcast live as `chat.message`. They appear as a centered italic line in the chat, without an avatar or author name.

**Member:** mlorenzo. Covered by 21 automated tests (rules, REST, delivery, throttling, invitations).

---

## Individual Contributions

### zakburak

- Docker setup: the whole project starts with one command (`make up` or `docker compose up --build`), with three services (nginx, backend, PostgreSQL), persistent volumes, a database health check and an internal network where only nginx is published.
- HTTPS: nginx reverse proxy with TLS 1.2/1.3, a self-signed certificate generated on the first start (names configurable with `CERT_HOSTS`), redirection from HTTP to HTTPS, and WebSocket forwarding on `/ws`.
- Images: the backend runs as an unprivileged user; the frontend is built in a separate stage and served as static files by nginx.
- `.env.example` with every variable, and `make env`, which generates the secrets.
- Database schema and ER diagram: 10 tables covering users, friends, blocks, chat, matches and achievements, with constraints, cascades and indexes.
- ORM: SQLAlchemy models for every table, shared helpers (UTC timestamps, string enums, constraint naming convention), and foreign keys enforced on SQLite too.
- Alembic migrations: initial migration, applied automatically in Docker, plus `make migrate` and `make revision`. 10 tests for the migrations and the schema rules.
- Backend foundation: application factory, one `/api` router for every feature, settings with a development and a production mode (the backend refuses to start with unsafe settings in production), CORS limited to development, API documentation under `/api/docs`, and a health check used by Docker.
- Error handling: the common error format extended to framework errors and unexpected errors (logged on the server, never exposed to the client), with optional `details`. 12 tests.
- Security in nginx: rate limits on login, registration and WebSocket opening (per real client IP, behind the proxy too), JSON 429 errors, and a Content Security Policy on the site's pages.
- WebSocket layer (`backend/app/ws/`): authenticated `/ws` endpoint with origin check, message format and limits, connection manager (one socket per user, groups, broadcast, presence hooks), non-blocking sending, handler registry with payload validation, `system.ping`. 29 tests. Protocol sections 1, 2, 6, 7 and 8 completed in `docs/protocol.md`.

### avauclai

- Game engine (`backend/app/game/engine.py`): game states, turn order, hidden turn timer, lives, elimination, winner and ranking, as events ready to be sent over the WebSocket.
- Dictionary (`dictionary.py`): word normalization (lowercase, no accents, ligatures expanded) and a read-only word set shared by every room.
- Syllable generator (`syllables.py`): syllables ranked by frequency, three difficulty levels.
- French word list built from Lexique 4 (`scripts/build_wordlist.py`, `backend/app/game/data/words.txt`), and shared loading of the game data (`resources.py`).
- Game settings with validation, for game customization.
- 77 automated tests for the game (words, syllables, game rules and the real word list).
- WebSocket protocol for rooms and games (`docs/protocol.md`).
- Room layer (`backend/app/game/rooms.py`, `app/ws/handlers/rooms.py` and `game.py`): rooms with a code and a link, public and private rooms, live lobby list, host, players and spectators, room settings, one running game per room with its bomb timer, 30-second reconnection grace period, one authoritative state per room. 20 automated tests.

**Challenges and how they were solved:**
- *Testing a game that depends on time and chance:* a hidden random timer, a random first player and random syllables make tests slow and unpredictable. Solved by never reading the clock in the engine (the caller passes the current time) and by injecting the random generator, so a test can use a fixed seed and make the bomb explode without waiting.
- *Two actions at the same moment:* two words, or a word and the explosion, can arrive together. Solved by making every room operation synchronous on the single event loop, so they run one after the other. The engine also checks the timer before the word, so a word that arrives after the deadline is always too late.
- *Refresh or real departure:* when a socket closes, the server cannot tell a refresh from a player who left. Solved with a 30-second grace period handled by the room layer: the engine only eliminates the player once it is over. The bomb keeps running meanwhile, so disconnecting does not save a player from an explosion.
- *Syllables without an answer:* a rare syllable could be nearly impossible to play. Solved by only drawing syllables found in at least 50 words of the list, even in hard mode.
- *Accents and word forms:* players type fast and often skip accents. Solved by applying the same normalization to the word list and to the submitted words, and by keeping plurals, feminines and conjugated verbs in the list.

### elsahin

- Tailwind CSS 4 setup and migration of every existing page and component from plain CSS.
- Design system "Arcade cabinet": three visual directions proposed to the team, then the chosen one built as Tailwind theme tokens (`src/styles.css`) and shared styles (`src/lib/ui.js`), with self-hosted fonts that respect the Content Security Policy.
- App shell: routes for the lobby and the rooms, wider layout, navigation bar with the logo and the main links, footer at the bottom, responsive pages.
- Lobby page: create a room, join with a code (format checked like the server), public room list.
- Game screen: players around the syllable (`components/game/PlayerSeat.jsx`), burning fuse without countdown (`components/game/Bomb.jsx`), live typing, word input, scores, last moves, invite link.
- WebSocket client (`src/lib/socket.js`): one connection for the whole app while logged in, requests with their answer, automatic reconnection, and a banner when the connection is lost or the game is open in another tab.
- Lobby and room wired to the server: live public room list, room creation, waiting room with the host's settings, the game from the real events, the game over screen with the ranking.
- Spectator mode in the interface: watch buttons in the lobby, Play / Watch switch, spectator badge and no word input during the game, spectators shown in the room header.
- Game feel: the fuse speeds up, turns red and shakes once the bomb can explode; a needle pointing to the current player; the syllable highlighted in typed and played words (`components/game/SyllableMatch.jsx`); refused words explained under the seat for everyone; feedback on the word input; a heart that bursts on a lost life; the words already played; a victory moment at the end of a game (victory card, confetti, ranking arriving row by row); game sounds generated with the Web Audio API, with a mute button.
- Statistics and match history (#9): saving every finished game, the stats and history endpoints with their tests, and the profile page sections (stat tiles, game list with the ranking of each game).
- Gamification (#10): XP and levels, 11 achievements and the leaderboard, computed when a game is saved, with the private `game.rewards` message and 26 tests; in the interface, the rewards at the end of a game (XP, level bar, level up, achievements), the level and achievements on the profile, the leaderboard page and the level in the navigation bar.
- Friends interface: page restyled to the design system (`components/UserRow.jsx`), one shared state for the friends and requests (`context/FriendsContext.jsx`) kept live by `presence.update`, a badge with the requests received on the navigation bar, the friends online in the lobby, "last seen" in words.
- End of a game: podium and highlights (`components/game/GameResult.jsx`, `components/game/Highlights.jsx`), computed in the browser from the words and explosions it saw (`lib/highlights.js`).
- Room chat next to the game (`components/game/RoomChat.jsx`): a compact version of mlorenzo's `ChatPanel` in the side column, sharing its place with the last moves during a game, with an unread badge. It is hidden, never removed, so a message being written survives the start and the end of a game.
- Fuller pages: an example turn that plays once on the lobby and the login pages, live player count, a "New room" card, two-column login and register pages.
- French interface: every page translated, API error codes shown as French messages, clear message when the server cannot be reached.
- Console cleaned: no error or warning on any page (React Router v7 flags enabled).

**Challenges and how they were solved:**
- *Fonts and the Content Security Policy:* nginx only allows fonts served by the site (`font-src 'self'`), so Google Fonts could not be used. Solved by bundling the fonts with Fontsource, Latin subset only to keep the build small.
- *No countdown in the game:* the protocol hides the turn duration, so the design's countdown ring could not show a time. Solved with a looping fuse animation around the syllable.
- *Wrong package:* `npm install tailwind` installs an unrelated package; Tailwind CSS is `tailwindcss` with `@tailwindcss/vite`.
- *Knowing when the bomb is close without a countdown:* the server draws each turn's duration between the room's minimum and maximum, which are public settings. So the bomb cannot explode before the minimum and surely explodes by the maximum: the fuse only shows that range, never the real time left, and the hidden timer stays a surprise. A ticking sound based on the same range was tried and removed: it follows the longest possible turn, so it could sound calm one second before the blast.
- *An abrupt end of game:* right after `game.over`, the server sends the room without a game, which jumped straight to the waiting room. The last board is now kept for a few seconds for the victory moment.
- *Highlighting the syllable:* the server ignores case and accents, so `ion` must be found in `Camión`. The text is compared letter by letter without accents, and the match is highlighted in the original word.
- *Confetti and the fuse:* drawing the fuse on every frame without React re-renders, and starting each confetti piece above the board so none shows before it falls.

### mlorenzo

- Authentication backend: registration, login, logout and current-user endpoints.
- Password hashing with Argon2 and session management with a signed token in an HttpOnly cookie.
- A reusable `get_current_user` dependency for the team, plus a helper that the WebSocket layer can reuse.
- Request validation and a common error format for the API.
- Profile endpoints: viewing your own profile and other users' profiles, and a partial update of the display name and bio. A public view and a private view of a user, so the email is never exposed to others.
- Avatar upload: server-side validation, size and pixel limits, re-encoding to a 256 × 256 PNG, random file names, a default avatar, and avatar removal.
- Frontend: authentication context and API layer, login, registration, profile and edit-profile pages, an avatar component, an avatar uploader with preview, a navigation bar and route protection.
- 26 automated tests (authentication, profiles, avatars).
- Makefile (`build`, `run`, `test`, `test_<name>`, `clean`), `.gitignore` and `requirements.txt`.
- Friend system backend: 8 REST endpoints (search, send, accept, decline, cancel, remove, list, relationship), service layer with safe SQL patterns and race-condition recovery, database schema (`friendships` table with ordered pair primary key).
- Real-time friend notifications: WebSocket push events (`friend.request_received`, `friend.request_accepted`, `friend.request_cancelled`, `friend.removed`) fired from both REST and WebSocket paths so any friend action immediately notifies the other party. Four WebSocket message handlers (`friend.send_request`, `friend.accept_request`, `friend.cancel_request`, `friend.remove`) as an alternative to REST.
- 34 automated tests covering the full friend lifecycle, edge cases (crossed requests, race conditions, access control) and 6 WebSocket notification tests.
- Chat (module #12): global, room and private channels, message storage with cursor-based pagination, the `chat.send` WebSocket handler with per-user rate limiting (5 messages per 5 seconds), conversations with unread counts, cleanup of room chat on close and at startup, 38 automated tests (service, REST, WebSocket delivery, room cleanup).
- Chat frontend: `ChatPanel` (history + live + send box, reused for every channel), `ConversationList` (sidebar with unread badges), `ChatPage`, links from profiles and the friends list, room chat panel in `RoomPage`.
- Chat notifications: a badge on the "Chat" NavBar link (unread count, capped at 9+) updated live from the WebSocket, and a bottom-left toast popup for each new message received while away from the chat page, auto-dismissed after 5 seconds.
- `docs/protocol.md` section 12, Privacy Policy and README updated for chat.
- Advanced chat (#13): blocks (service, REST and rules in chat delivery/history), typing indicator (`chat.typing`), game invitations (`chat.invite`), conversation header and blocked-users list, with 21 automated tests.
- `docs/protocol.md` section 13 and README advanced-chat sections updated.
- Privacy Policy and Terms of Service: two public pages in French, linked in the footer, written from what the code stores.

**Challenges and how they were solved:**
- *Tests could not import the application:* the Makefile sits at the repository root while the code lives in `backend/`, so Python could not find the `app` package. Solved by adding `backend/` to `PYTHONPATH` in the Makefile.
- *The server did not start after the avatar feature was added:* the `PIL` module was missing because the new packages were not installed in the virtual environment. Solved by adding `pillow` and `python-multipart` to `requirements.txt` and rebuilding.
- *The frontend did not start:* the frontend project had no `package.json`. Solved by creating it and installing the dependencies.
- *A deprecation warning in the test suite:* the installed Starlette version expects the `httpx2` package for its test client. Solved by replacing `httpx` with `httpx2` in the requirements.
- *Friendship stored once per pair:* "A asks B" and "B asks A" must not create two rows. Solved by sorting the two IDs before storing (`user_low_id < user_high_id`) and using the ordered pair as the composite primary key. `requester_id` records who sent the request, and a database check constraint enforces it is one of the two users.
- *Crossed requests race condition:* if both users click "Add" at exactly the same time, one insert wins and the other gets an `IntegrityError`. Solved by catching the error, reloading the row, and treating it as "the other person had already asked" (auto-accept), with a monkeypatched test to simulate the race.
- *A refused invitation could leave an empty private room behind:* solved by checking block and DM rules before creating the room, with a dedicated test.
- *Tests that create rooms from several `TestClient`s failed at shutdown because of background tasks of another event loop:* solved by making every member leave and waiting for the room layer to be idle before test exit.
- *Chat tests across several users:* two `TestClient`s run two event loops, so the connection manager could not deliver between them. Solved by opening every socket through the same client, with each user's cookie, following the same pattern as `test_presence.py`.

---

## Additional Information

### Usage documentation

Authentication endpoints (the full interactive documentation is available on `/api/docs`):

| Method | Path | Success | Errors |
|---|---|---|---|
| POST | `/api/auth/register` | 201, returns the created user | 409 user already exists, 422 invalid input |
| POST | `/api/auth/login` | 200, sets the session cookie | 401 invalid credentials, 422 invalid input |
| POST | `/api/auth/logout` | 204, deletes the cookie | |
| GET | `/api/auth/me` | 200, returns the current user | 401 not authenticated |

All errors use the same format: `{ "error": { "code": "...", "message": "..." } }`.

Session and profile endpoints:

| Method | Path | Description | Errors |
|---|---|---|---|
| GET | `/api/auth/session` | The current user, or `null` (always 200) | |
| GET | `/api/users/me` | Your own profile, including your email | 401 |
| PATCH | `/api/users/me` | Update the display name and/or the bio | 401, 409 display name taken, 422 invalid input |
| PUT | `/api/users/me/avatar` | Upload an avatar (`multipart/form-data`, field `file`) | 401, 413 file too large, 415 not a valid image, 422 too many pixels or empty file |
| DELETE | `/api/users/me/avatar` | Remove your avatar (back to the default) | 401 |
| GET | `/api/users/{display_name}` | The public profile of another user (no email). The name is case-insensitive (`Alice` = `alice`); profiles are not reachable by their numeric id | 401, 404 user not found |
| GET | `/api/users/{display_name}/stats` | A player's statistics: games played, wins, win rate (0 to 1), words found, most words in one game | 401, 404 user not found |
| GET | `/api/users/{display_name}/matches?offset=0&limit=10` | A player's finished games, most recent first, with every player's rank and words (`limit` up to 50) | 401, 404 user not found, 422 invalid paging |
| GET | `/api/users/{display_name}/progress` | A player's XP and level, with the XP bounds of the level: `{xp, level, level_xp, next_level_xp}` | 401, 404 user not found |
| GET | `/api/users/{display_name}/achievements` | Every achievement in order, with `unlocked_at` (`null` while locked) | 401, 404 user not found |
| GET | `/api/leaderboard?by=xp&offset=0&limit=20` | Players with at least one game, by `xp` or `wins`, with rank, level, XP, wins and games; `me` is the logged-in user's row (`null` if they never played) | 401, 422 invalid order or paging |
| GET | `/api/media/avatars/<file>.png` | A stored avatar | 404 |
| GET | `/api/media/defaults/default_avatar.svg` | The default avatar | |

Friend endpoints:

| Method | Path | Description | Errors |
|---|---|---|---|
| GET | `/api/friends` | Your friends (online first, then alphabetical), with online status and last seen | 401 |
| GET | `/api/friends/requests` | Pending requests you received (`incoming`) and sent (`outgoing`) | 401 |
| POST | `/api/friends/requests` | Send a friend request (`{ "user_id": "..." }`). If the other person already sent you one, both become friends instantly | 401, 404 user not found, 409 already friends / request already sent, 422 |
| POST | `/api/friends/requests/{user_id}/accept` | Accept an incoming request | 401, 403 cannot accept own request, 404 request not found |
| DELETE | `/api/friends/requests/{user_id}` | Decline an incoming request or cancel an outgoing one | 401, 404, 409 not pending |
| DELETE | `/api/friends/{user_id}` | Remove a friend | 401, 404 not friends |
| GET | `/api/friends/search?q=` | Search users by display name (min 2, max 30 chars), with your relationship to each | 401, 422 |
| GET | `/api/friends/relationship/{user_id}` | Your relationship with a user: `none`, `request_sent`, `request_received`, `friends` or `self` | 401, 404 |

Every friend mutation also pushes a real-time notification to the other party over WebSocket if they are connected (`friend.request_received`, `friend.request_accepted`, `friend.request_cancelled`, `friend.removed`). See `docs/protocol.md`, section 11.

Chat endpoints (messages go through the WebSocket `chat.send`; see `docs/protocol.md`, section 12):

| Method | Path | Description | Errors |
|---|---|---|---|
| GET | `/api/chat/messages?channel=&before=` | Stored messages of a channel (50 per page, oldest first) | 401, 403, 404, 422 |
| GET | `/api/chat/conversations` | My private conversations with the unread count | 401 |
| POST | `/api/chat/dm/{user_id}/read` | Mark a private conversation as read | 401 |

Blocks endpoints:

| Method | Path | Description | Errors |
|---|---|---|---|
| GET | `/api/blocks` | The users I blocked | 401 |
| GET | `/api/blocks/{user_id}` | Did I block this user? | 401 |
| PUT | `/api/blocks/{user_id}` | Block a user (harmless when repeated) | 401, 404, 422 |
| DELETE | `/api/blocks/{user_id}` | Unblock a user (harmless when repeated) | 401 |

Real-time messages (rooms, games, friend notifications and chat) go through a WebSocket at `wss://<host>/ws` (session cookie required). Their format, every message type, the error and close codes, and how to add a message handler are documented in [`docs/protocol.md`](docs/protocol.md).

### Known limitations

- Logging out removes the cookie from the browser, but the signed token itself stays valid until it expires (7 days). Server-side session revocation is not implemented.
- The session cookie is marked `Secure` with Docker (HTTPS). In the local setup without Docker it is not, since that runs over plain HTTP.
- The HTTPS certificate is self-signed, so browsers show a warning that must be accepted once.
- Avatars are stored on the server's disk (`MEDIA_DIR`, the `media` volume with Docker). Animated GIFs keep only their first frame.
- Uploads are not rate limited yet.
- Someone who joins or reconnects in the middle of a turn does not know when it started: for that turn only, their fuse speeds up later than it should.
- Browsers only play sound after a click or a key press on the page, so the sounds start after the first interaction.
- There is no account deletion button: the team deletes an account on request (see the Privacy Policy).
- In development without Docker, the frontend calls the backend directly (`http://localhost:8000`, with CORS enabled for the local frontend). With Docker, nginx serves the frontend and the API on a single origin.
- Chat has no moderation tools: the team removes content by hand.
- Messages are plain text: no formatting, no link previews and no images.
- A user has one WebSocket at a time, so a second tab stops receiving live messages until it is reloaded.
- The history of the global chat and of private conversations is never deleted automatically.
- Blocking does not end a friendship and does not hide the blocker's online status from a friend.
- A game invitation never expires: when its room is closed, its button leads to "room not found".
- The "Lu ✓" read receipt resets to hidden when you switch conversations; it does not show the exact time the message was read.

### Privacy Policy and Terms of Service

Both pages are public (no login needed), in French like the rest of the interface, and linked in the footer of every page:

- Privacy Policy: `/privacy` (`frontend/src/pages/PrivacyPage.jsx`)
- Terms of Service: `/terms` (`frontend/src/pages/TermsPage.jsx`)

Their content describes what the code does: the data stored for each feature, who can see it, how long it is kept, the session cookie, and what happens when an account is deleted (there is no deletion button: it is done by the team on request). The values that depend on the hosting and on the team (hosting, log retention, contact, license) are constants at the top of each file.

### License

## License

All rights reserved. The source code and associated design are the property of the project team.

### Credits

- **Lexique 4** (http://www.lexique.org), by Boris New, Christophe Pallier, Gauvain Schalchli, Jessica Bourgin, Manuel Gimenes and contributors, licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The game word list (`backend/app/game/data/words.txt`) is a modified version of it (normalized and filtered word forms) and is distributed under the same license. See `backend/app/game/data/README.md`.

### Timeline

```
01/12/2026:
	mlorenzo:
		- Structure of the repo
		- Squeletton of the README
03/12/2026:
	mlorenzo:
		- Start of the Authentification backend core
		- Added Makefile, .gitignore, and requirements.txt
04/12/2026
	mlorenzo:
		- V1 of Authentification backend core done
		- Added done parts of the README
		- Profiles working with basic frontend
		- Update requirements
06/12/2026:
	mlorenzo:
		- Privacy policy draft
	avauclai:
		- Game engine, dictionary and syllable generator
		- Game tests
		- WebSocket protocol draft (docs/protocol.md)
		- Public room list, room codes and links in the protocol
		- French word list from Lexique 4
07/12/2026:
	zakburak:
		- Docker setup: the whole project starts with one command (make up): PostgreSQL, backend, nginx
		- HTTPS with nginx (self-signed certificate), HTTP redirected to HTTPS, /api and /ws forwarded to the backend
		- Database schema (10 tables) and ER diagram in the README
		- SQLAlchemy models and Alembic migrations, applied at start-up (make migrate, make revision)
		- Backend foundation: app factory, one /api router, production settings check, health check, common error format
		- Public hosting on https://transcendance.codeky.fr and https://api.transcendance.codeky.fr
		- Automatic deployment of the production branch (GitHub Actions, isolated user, rootless Docker)
		- Tests for the migrations, the schema rules, the health check and the error format
		- WebSocket layer: /ws with cookie authentication and origin check, message format and limits,
		  connection manager (one socket per user, groups, broadcast, presence hooks), system.ping, tests
		- Logout closes the user's WebSocket (4401)
		- Security: brute-force limits on login, registration and /ws (nginx, real client IP), Content Security Policy
		- Profiles addressed by display name (/profile/<name>) instead of the sequential id; names unique whatever the case (migration 0002)
		- Random UUID primary keys in every table instead of sequential integers, existing accounts kept (migration 0003)
08/12/2026:
	avauclai:
		- Room layer on the WebSocket: create, join by code or link, leave, host, settings, start (app/game/rooms.py)
		- Public and private rooms, live lobby list (lobby.subscribe), spectators
		- One running game per room with its bomb timer, one authoritative state per room
		- Reconnection: 30-second grace period, full room state sent back on return
		- Room tests
	elsahin:
		- Tailwind CSS 4 setup, every existing page and component moved from plain CSS to Tailwind
		- Design system: three directions proposed, "Arcade cabinet" chosen by the team (dark theme, violet, Bungee and Rubik fonts)
		- Theme tokens in src/styles.css, shared styles in src/lib/ui.js, self-hosted fonts (Fontsource)
		- App shell: lobby and room routes, navigation bar with logo, responsive layout
		- Lobby page (create, join with a code, public rooms) with fake data shaped like lobby.rooms
		- Game screen (players around the syllable, fuse animation, live typing, scores, last moves) with fake data shaped like room.state
		- Interface translated to French, including the Privacy Policy; API errors shown in French
		- No error or warning in the browser console on any page
11/12/2026:
	elsahin:
		- WebSocket client (src/lib/socket.js): requests with answers, automatic reconnection, close codes handled
		- One socket for the whole app while logged in (SocketProvider), banner when the connection is lost or the game is open in another tab
		- Lobby wired to the server: live public room list (lobby.subscribe), room creation, "Watch" joins as a spectator
		- Waiting room: members, host badge, player/spectator switch, settings editable by the host only, start button
		- Game screen wired to the real events: turns, live typing, accepted and rejected words, explosions, eliminations
		- Game over screen with the winner and the ranking, then back to the waiting room
		- Fake data removed; full games played locally with 2 and 3 players
		- Spectator mode in the interface: watch buttons in the lobby, spectator badge, spectators in the room header; tested with three accounts
		- Moves list scrolls inside the side column instead of stretching the game board
		- Lobby: example turn played once, live player count, "New room" card; two-column login and register pages
		- The fuse speeds up, turns red and shakes once the bomb can explode (from the room's public min and max turn duration)
		- Victory moment at the end of a game: victory card, confetti, ranking rows arriving one by one
		- Game sounds generated with the Web Audio API, with a mute button
		- Logout button fits on small phones
		- Game screen: needle toward the current player, syllable highlighted, refused words explained to everyone, input feedback, heart that bursts, words already played
	mlorenzo:
		- friend system
12/12/2026:
	mlorenzo:
		- Friend system backend: REST endpoints, service layer, real-time WebSocket notifications (friend.request_received, friend.request_accepted, friend.request_cancelled, friend.removed), WebSocket handlers (friend.send_request, friend.accept_request, friend.cancel_request, friend.remove), 34 tests
		- README: module 11 and 12 documented, friend API endpoints in usage documentation, protocol.md section 11 (friend notifications)
	elsahin:
		- README merge conflict fixed (both timelines kept)
		- Friends page moved to the design system, wording with "tu" like the rest of the site
		- Shared friends state: loaded once, online status updated live, reloaded on reconnection
		- Badge with the friend requests received on the "Amis" link; friends online in the lobby
		- Navigation bar fits on 360 px phones with the new "Amis" link
		- Module #9: every finished game saved, stats and match history endpoints (8 tests), stats and last games on the profile page
13/12/2026:
	mlorenzo:
		- Chat: global, room and private channels, message storage, cursor-based pagination
		- WebSocket handler chat.send with per-user rate limiting (5 messages per 5 seconds)
		- REST routes: GET /api/chat/messages, GET /api/chat/conversations, POST /api/chat/dm/{id}/read
		- Room history deleted on close and at startup; 38 automated tests (service, REST, WebSocket, room cleanup)
		- README updated
14/12/2026:
	elsahin:
		- Module #10 backend: XP and levels, 11 achievements (catalog in code, synced at startup), leaderboard by XP or wins, private game.rewards after each game, 26 tests
		- Module #10 interface: rewards at the end of a game, level and achievements on the profile, leaderboard page, level in the navigation bar
	mlorenzo:
		- Module #13 backend: blocks service and REST routes, chat delivery/history filtering, chat.typing and chat.invite handlers, 21 tests
		- Module #13 frontend: block button, blocked users list, conversation header, typing indicator, invitation card and profile access from chat avatars
		- docs/protocol.md section 13, README and privacy policy updated for advanced chat
		- Privacy Policy and Terms of Service pages in French, linked in the footer
15/12/2026:
	mlorenzo:
		- Route and footer link of the Terms of Service page, gamification added to the legal pages
		- README: description, project management, total points, known limitations
		- cleaned repetitive windows (paramètre in the navbar wich is exactly the same as edit profile)
21/12/2026:
	mlorenzo:
		- Finished terms and privacy policy
		- Completed the missing parts of the README
24/12/2026:
	elsahin:
		- Game screen rework: the bomb is thrown from player to player and explodes, seats never overlap up to 16 players, eliminations and final duel announced
		- Hints while typing (syllable found, word already played), "À toi !" in the tab title, input kept above the phone's keyboard
		- Podium, highlights and rematch button; ready-made settings, rules window, sound volume, details of each achievement
25/12/2026:
	elsahin:
		- The game gets its name: FLOCKOMB (interface, browser tab, Terms of Service, API documentation, README)
		- End of a game: highlights redesigned, the longest word in tiles, one card with a big value for each other fact
		- Room chat moved from under the board to the side column, in a tab next to the last moves, with an unread badge
	mlorenzo:
		- Readme update
		- Debugg check and full check for mandatories
		- Added read receipt and boradcast for games and tournaments
```

## need to add to the WS the MaJ of the read message, has if there's no interaction, the 'lu' isn't shown has the flag isn't refreshed