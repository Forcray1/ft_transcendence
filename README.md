*This project has been created as part of the 42 curriculum by zakburak, avauclai, elsahin, mlorenzo.*

# Project name

## Description

### Goal

### Overview

### Key features

---

## Instructions

### Prerequisites

- Linux, macOS, or Windows with WSL
- Python 3.12 (with the `venv` module)
- `make`

### Configuration

`make build` creates a `.env` file automatically if it doesn't exist, with a freshly generated random secret. The variables are:

| Variable | Meaning | Default created by `make build` |
|---|---|---|
| `SECRET_KEY` | Secret used to sign session tokens. Never commit it. | random value |
| `COOKIE_SECURE` | `true` to send the session cookie only over HTTPS | `false` (local HTTP) |
| `DATABASE_URL` | Database address | `sqlite:///./spike.db` |

`COOKIE_SECURE` must be `true` once the application is served over HTTPS.

### Run the project

Run these commands from the repository root. This describes the backend authentication part, which is what exists at the moment.

```bash
make build            # create the virtual environment, install dependencies, create .env
make run              # start the API with auto-reload
make test             # run all backend tests
make test_<name>      # run only the tests whose name contains <name>
make tests-list       # list every test name
make freeze           # write the exact installed versions to requirements.lock.txt
make clean            # remove caches and local databases
make fclean           # clean + remove the virtual environment and .env
make re               # fclean, then build
```

### Access

- API (local): http://127.0.0.1:8000
- Interactive API documentation: http://127.0.0.1:8000/docs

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

### Use of AI

#### mlorenzo:

- AI was used to fill the readme, correct typo, helped with the search of ressources and has a teaching tool. It has also been used to correct bugs but all code corrected by AI has been understood and verified.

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

## Technical Stack

### Frontend

### Backend

- **Python 3.12** with **FastAPI**, an asynchronous web framework, served by **uvicorn**
- **Pydantic** for request and response validation
- **PyJWT** for signed session tokens
- **argon2-cffi** for password hashing

### Database

- **SQLAlchemy 2.x** ORM for the data layer.
- **SQLite** is used for local development and for the automated tests of the authentication backend. PostgreSQL is the target database of the project.

### Other technologies and libraries

- **pytest** and **httpx2** for automated tests
- **make** and a Python virtual environment for the local build, run and test commands

### Justification of major technical choices

- **FastAPI:** it is asynchronous, validates data automatically through type hints, and has native WebSocket support for the real-time features.
- **Argon2 for passwords:** it is the current first choice of OWASP for password storage, and the salt is stored inside the hash, so a single column is enough.
- **Session in an HttpOnly cookie:** JavaScript can't read the cookie, which protects the session from script injection. The browser also sends the same cookie on the WebSocket handshake, so one mechanism can authenticate both the REST API and the real-time connection.
- **Validation and database constraints:** inputs are validated by Pydantic, and uniqueness is enforced by the database, so two simultaneous sign-ups can never create the same account.

---

## Database Schema

### Diagram

### Tables and relationships

Currently implemented: **`users`**.

### Key fields and data types

**`users`**

| Field | Type | Constraints |
|---|---|---|
| `id` | integer | primary key, generated automatically |
| `email` | string (254) | unique, indexed, stored in lowercase |
| `display_name` | string (30) | unique |
| `password_hash` | string (255) | Argon2 hash, never the password |
| `avatar_path` | string (255) | nullable (default avatar when empty) |
| `created_at` | timestamp with time zone | UTC, set automatically |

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
| User profile | Display user information including email, display name, and avatar. Users can edit their profile details and upload a custom avatar image. A default avatar is provided if none is set. | mlorenzo |

---

## Modules

### Chosen modules and points

| # | Module | Type | Points | Team member(s) |
|---|---|---|---|---|
| 1 | Real-time sockets | Major | 2 | |
| 2 | Framework front + back | Major | 2 | |
| 3 | ORM | Minor | 1 | |
| 4 | Web-based game | Major | 2 | |
| 5 | Multiplayer 3+ | Major | 2 | |
| 6 | Remote players + reconnection | Major | 2 | |
| 7 | Game customization | Minor | 1 | |
| 8 | Spectator mode | Minor | 1 | |
| 9 | Game stats + match history | Minor | 1 | |
| 10 | Gamification | Minor | 1 | |
| 11 | Standard user management | Major | 2 | mlorenzo |
| 12 | User interaction (chat, profile, friends) | Major | 2 | |
| 13 | Advanced chat | Minor | 1 | |

**Total points:**

### Justification and implementation

#### 1. Real-time sockets

#### 2. Framework front + back

#### 3. ORM

#### 4. Web-based game

#### 5. Multiplayer 3+

#### 6. Remote players + reconnection

#### 7. Game customization

#### 8. Spectator mode

#### 9. Game stats + match history

#### 10. Gamification

#### 11. Standard user management

**Why:** every other feature depends on knowing who the player is (rooms, friends, chat, statistics), and the subject requires secure sign-up and login.

**Implemented so far:** registration, login, logout and current-user endpoints. Passwords are hashed with Argon2, the session is a signed token in an HttpOnly cookie, inputs are validated with Pydantic, and uniqueness is guaranteed by database constraints. User profile pages with display name and email. Avatar upload and storage with a default avatar fallback. A shared `get_current_user` dependency protects routes for the whole team. The behavior is covered by 6 automated tests.

**Member:** mlorenzo

#### 12. User interaction (chat, profile, friends)

#### 13. Advanced chat

---

## Individual Contributions

### zakburak

### avauclai

### elsahin

### mlorenzo

- Authentication backend: registration, login, logout and current-user endpoints.
- Password hashing with Argon2 and session management with a signed token in an HttpOnly cookie.
- A reusable `get_current_user` dependency for the team, plus a helper that the WebSocket layer can reuse.
- Request validation and a common error format for the API.
- 6 automated tests.
- Makefile (`build`, `run`, `test`, `test_<name>`, `clean`), `.gitignore` and `requirements.txt`.

**Challenges and how they were solved:**
- *Tests could not import the application:* the Makefile sits at the repository root while the code lives in `backend/`, so Python could not find the `app` package. Solved by adding `backend/` to `PYTHONPATH` in the Makefile.
- *A deprecation warning in the test suite:* the installed Starlette version expects the `httpx2` package for its test client. Solved by replacing `httpx` with `httpx2` in the requirements.

---

## Additional Information

### Usage documentation

Authentication endpoints (the full interactive documentation is available on `/docs`):

| Method | Path | Success | Errors |
|---|---|---|---|
| POST | `/api/auth/register` | 201, returns the created user | 409 user already exists, 422 invalid input |
| POST | `/api/auth/login` | 200, sets the session cookie | 401 invalid credentials, 422 invalid input |
| POST | `/api/auth/logout` | 204, deletes the cookie | |
| GET | `/api/auth/me` | 200, returns the current user | 401 not authenticated |

All errors use the same format: `{ "error": { "code": "...", "message": "..." } }`.

### Known limitations

- Logging out removes the cookie from the browser, but the signed token itself stays valid until it expires (7 days). Server-side session revocation is not implemented.
- The session cookie is not marked `Secure` in the current local setup, since it runs over plain HTTP. It must be enabled behind HTTPS.
- Login attempts are not rate limited yet.
- The authentication backend currently creates its tables automatically with SQLAlchemy. Database migrations will replace this.

### Privacy Policy and Terms of Service

### License

### Credits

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
```