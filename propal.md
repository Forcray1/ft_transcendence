Backend			Python + FastAPI, native WebSockets, one uvicorn worker
Frontend		React with Vite + Tailwind
Database		PostgreSQL + SQLAlchemy + Alembic
Infra			Docker Compose, one command, Nginx with HTTPS on a single origin


Auth: HttpOnly cookie session with Argon2 hashing. The WebSocket reuses the same cookie.

Game: server-authoritative. Clients send intentions and the server decides. Rooms live in memory and only finished matches are saved.

Real-time: one JSON message format ({type, payload, id}) for all WebSocket events, documented in docs/protocol.md.