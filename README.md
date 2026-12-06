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
- Node.js 18 or newer, with `npm` (for the frontend)

### Configuration

`make build` creates a `.env` file automatically if it doesn't exist, with a freshly generated random secret. The variables are:

| Variable | Meaning | Default created by `make build` |
|---|---|---|
| `SECRET_KEY` | Secret used to sign session tokens. Never commit it. | random value |
| `COOKIE_SECURE` | `true` to send the session cookie only over HTTPS | `false` (local HTTP) |
| `DATABASE_URL` | Database address | `sqlite:///./spike.db` |
| `MEDIA_DIR` | Folder where uploaded avatars are stored | not written by `make build` (defaults to `./media`) |

`COOKIE_SECURE` must be `true` once the application is served over HTTPS.

The frontend optionally reads `VITE_API_URL`, the address of the backend (default `http://localhost:8000`).

### Run the project

Run these commands from the repository root. At the moment the project consists of the backend (authentication and profiles) and a basic frontend (login, registration and profile pages).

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

The frontend runs separately, with the backend started:

```bash
cd frontend
npm install           # first time only
npm run dev           # development server
```

### Access

- API (local): http://127.0.0.1:8000
- Interactive API documentation: http://127.0.0.1:8000/docs
- Frontend (local): http://localhost:5173
- Uploaded avatars are served by the backend under `/api/media/avatars/`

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

- **React 18** with **React Router 6** for the pages and client-side routing
- **Vite 5** as the development server and build tool
- Plain CSS for the moment (`styles.css`)
- The native `fetch` API for calls to the backend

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
- **SQLite** is used for local development and for the automated tests of the authentication backend. PostgreSQL is the target database of the project.

### Other technologies and libraries

- **pytest** and **httpx2** for automated tests
- **make** and a Python virtual environment for the local build, run and test commands

### Justification of major technical choices

- **FastAPI:** it is asynchronous, validates data automatically through type hints, and has native WebSocket support for the real-time features.
- **Argon2 for passwords:** it is the current first choice of OWASP for password storage, and the salt is stored inside the hash, so a single column is enough.
- **Session in an HttpOnly cookie:** JavaScript can't read the cookie, which protects the session from script injection. The browser also sends the same cookie on the WebSocket handshake, so one mechanism can authenticate both the REST API and the real-time connection.
- **Avatars re-encoded on the server:** an uploaded file is never trusted (name, declared type or content). It is opened with Pillow, checked, cropped to a square and saved as a new 256 × 256 PNG under a random name, so hidden data in the original file is discarded and path traversal is impossible. The database only stores the file name, and the URL is built by the backend.
- **React and Vite:** component-based pages with a shared authentication context, so one update (for example a new avatar) refreshes every part of the interface.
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
| `avatar_path` | string (255) | nullable (default avatar when empty), stores only the file name |
| `bio` | string (280) | nullable |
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
| Session check | `GET /api/auth/session` tells the frontend who is logged in when it starts. It always answers 200 (the user, or `null`), so visitors who are not logged in do not cause error lines in the browser console. | mlorenzo |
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

---

## Modules

### Chosen modules and points

| # | Module | Type | Points | Team member(s) |
|---|---|---|---|---|
| 1 | Real-time sockets | Major | 2 | |
| 2 | Framework front + back | Major | 2 | |
| 3 | ORM | Minor | 1 | |
| 4 | Web-based game | Major | 2 | avauclai |
| 5 | Multiplayer 3+ | Major | 2 | avauclai |
| 6 | Remote players + reconnection | Major | 2 | avauclai |
| 7 | Game customization | Minor | 1 | avauclai |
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

**Why:** the game is the heart of the project. It is a real-time word game: players take turns, and each one must type a word containing a given syllable before a hidden timer runs out.

**Implemented so far:** the game engine (`backend/app/game/`), written as plain Python with no network, database or clock access. The server is authoritative: clients only send intentions (submit a word, leave), and the engine decides and returns the events to broadcast, in the `{type, payload}` format of the WebSocket protocol. The current time is passed in by the caller, which makes the engine deterministic and easy to test. It covers word validation (syllable, dictionary, words already played), turn order, the hidden turn timer, lives, elimination, the winner and the final ranking. Words are checked against a list of 159,916 French word forms built from Lexique 4, and every syllable that can be drawn appears in at least 50 words, so there is always an answer. The behavior is covered by 77 automated tests (25 for words and syllables, 31 for the game rules, 21 on the real word list). The message format between the server and the browsers is documented in `docs/protocol.md`.

**Still to do for this module:** connect the engine to the WebSocket layer, and the game interface (with elsahin).

**Member:** avauclai

#### 5. Multiplayer 3+

**Implemented so far:** the engine accepts games of 2 to 16 players, with a fixed turn order that skips eliminated players. It is not thread-safe on purpose: each room will own one game and serialize every call to it with a lock, so simultaneous submissions cannot corrupt the state.

**Still to do for this module:** rooms on the WebSocket layer (create, join, start), and tests with several browsers.

**Member:** avauclai

#### 6. Remote players + reconnection

**Designed so far (not implemented yet):** the reconnection rules are specified in `docs/protocol.md` (30-second grace period, full room state sent on reconnection, a second tab replaces the first one). The engine already provides the two functions this logic will use: `remove_player`, to eliminate a player once the grace period is over, and `snapshot`, the full public state to send to a player who comes back.

**Still to do for this module:** all the reconnection logic on the WebSocket layer, with zakburak (tracking disconnected players, the 30-second grace period, rejoining the game), and a test on two machines.

**Member:** avauclai

#### 7. Game customization

**Implemented so far:** the settings exist in the engine (`GameSettings`) with defaults and validated ranges: lives (default 2, from 1 to 10), minimum and maximum turn duration (default 10 to 20 seconds, from 3 to 120), and number of players (2 to 16). The syllable difficulty (easy, medium, hard) is chosen with the syllable generator.

**Still to do for this module:** the settings form in the room interface, sent with `room.settings`.

**Member:** avauclai

#### 8. Spectator mode

#### 9. Game stats + match history

#### 10. Gamification

#### 11. Standard user management

**Why:** every other feature depends on knowing who the player is (rooms, friends, chat, statistics), and the subject requires secure sign-up and login.

**Implemented so far:** registration, login, logout and current-user endpoints (see the Features List). Passwords are hashed with Argon2, the session is a signed token in an HttpOnly cookie, inputs are validated with Pydantic, and uniqueness is guaranteed by database constraints. Users have a profile page, can edit their display name and bio, and can upload an avatar, which the server validates and re-encodes, with a default avatar when they have none. A shared `get_current_user` dependency protects routes for the whole team. The behavior is covered by 26 automated tests (8 for authentication, 10 for profiles, 8 for avatars).

**Still to do for this module:** friends and their online status.

**Member:** mlorenzo

#### 12. User interaction (chat, profile, friends)

#### 13. Advanced chat

---

## Individual Contributions

### zakburak

### avauclai

- Game engine (`backend/app/game/engine.py`): game states, turn order, hidden turn timer, lives, elimination, winner and ranking, as events ready to be sent over the WebSocket.
- Dictionary (`dictionary.py`): word normalization (lowercase, no accents, ligatures expanded) and a read-only word set shared by every room.
- Syllable generator (`syllables.py`): syllables ranked by frequency, three difficulty levels.
- French word list built from Lexique 4 (`scripts/build_wordlist.py`, `backend/app/game/data/words.txt`), and shared loading of the game data (`resources.py`).
- Game settings with validation, for game customization.
- 77 automated tests for the game (words, syllables, game rules and the real word list).
- WebSocket protocol for rooms and games (`docs/protocol.md`).

### elsahin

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

**Challenges and how they were solved:**
- *Tests could not import the application:* the Makefile sits at the repository root while the code lives in `backend/`, so Python could not find the `app` package. Solved by adding `backend/` to `PYTHONPATH` in the Makefile.
- *The server did not start after the avatar feature was added:* the `PIL` module was missing because the new packages were not installed in the virtual environment. Solved by adding `pillow` and `python-multipart` to `requirements.txt` and rebuilding.
- *The frontend did not start:* the frontend project had no `package.json`. Solved by creating it and installing the dependencies.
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

Session and profile endpoints:

| Method | Path | Description | Errors |
|---|---|---|---|
| GET | `/api/auth/session` | The current user, or `null` (always 200) | |
| GET | `/api/users/me` | Your own profile, including your email | 401 |
| PATCH | `/api/users/me` | Update the display name and/or the bio | 401, 409 display name taken, 422 invalid input |
| PUT | `/api/users/me/avatar` | Upload an avatar (`multipart/form-data`, field `file`) | 401, 413 file too large, 415 not a valid image, 422 too many pixels or empty file |
| DELETE | `/api/users/me/avatar` | Remove your avatar (back to the default) | 401 |
| GET | `/api/users/{id}` | The public profile of another user (no email) | 401, 404 user not found |
| GET | `/api/media/avatars/<file>.png` | A stored avatar | 404 |
| GET | `/api/media/defaults/default_avatar.svg` | The default avatar | |

Real-time messages (rooms and games) go through a WebSocket. Their format, every message type and the error codes are documented in [`docs/protocol.md`](docs/protocol.md).

### Known limitations

- Logging out removes the cookie from the browser, but the signed token itself stays valid until it expires (7 days). Server-side session revocation is not implemented.
- The session cookie is not marked `Secure` in the current local setup, since it runs over plain HTTP. It must be enabled behind HTTPS.
- Login attempts are not rate limited yet.
- The authentication backend currently creates its tables automatically with SQLAlchemy. Database migrations will replace this. Until then, adding a column (such as `bio`) to an existing local database requires deleting it (`make clean`).
- Avatars are stored on the server's disk (`MEDIA_DIR`), so this folder must be a persistent volume once the application runs in Docker. Animated GIFs keep only their first frame.
- Uploads are not rate limited yet.
- The game engine is not connected to the WebSocket layer yet, and the game has no interface yet.
- In development, the frontend calls the backend directly (`http://localhost:8000`, with CORS enabled for the local frontend). Behind the reverse proxy, the application will use a single origin.

### Privacy Policy and Terms of Service

### License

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
```