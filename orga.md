JKLM like timebomb et maybe guesser

major: (+14)
	- Web based game
	- Remote player + connection
	- Multiplayer (+3 joueur)
	- Real time socket
	- Framework front + back
	- Standart user managment
	- User interaction (chat, profile, friends)

minor: (+6)
	- ORM
	- Game stats and match history
	- Spectator mode
	- Game customization
	- Advanced chat (block, invite to game, typing)
	- Gamification (XP, achievements, leaderboard)

maybe:
	- AI opponent (dictionary bot) +2
	- 2FA +1

Juste avec les major et minor on a 125 avec un mineur de marge si yen a un qui merde

(propal vous modifiez si vous etes pas content)

PM - Developer : mlorenzo

Tech lead - Developper : zakburak

Product owner - Developper : avauclai

Developper : elsahin


num	Module										Support			Depends on			Demo proof
1.	Real-time sockets							B				none				Several browsers get live updates; a kill-connection test shows graceful handling; broadcast demo
2.	Framework front + back						C (frontend)	none				Show the framework structure in the code
3.	ORM											all				DB schema			Models, migrations and a relation query
4.	Web-based game								C (UI)			sockets				Full BombParty match with clear rules and win/loss
5.	Multiplayer 3+								C				Game				3-4 players in one room, synchronized
6.	Remote players + reconnection				A				Game, sockets		Two machines; refresh/kill a tab and rejoin the same game
7.	Game customization							C				Game				Lives/timer/difficulty settings, with defaults
8.	Spectator mode								B				Game, sockets		A third user watches live and can't play
9.	Game stats + match history					A				Game, ORM			Profile shows stats, history, ranking
10.	Gamification								D				Stats				3+ systems among XP/levels, achievements, leaderboard, with a progress UI
11.	Standard user management					A				ORM					Edit profile, avatar with default, friends, online status
12.	User interaction (chat, profile, friends)	A				Sockets, user mgmt	Chat between users, view profiles, add/remove friends
13.	Advanced chat								B (game invite)	Chat, Game			Block user, invite to game from chat, typing indicator

A = TL/Dev : 1, 2, 3
B = PO/Dev : 4, 5, 6, 7
C = Dev : 8, 9, 10
D = PM/Dev : 11, 12, 13

Task																	Owner				Reviewer
Docker Compose single command, Nginx/Caddy HTTPS, .env.example			A					D
DB schema + ER diagram													A (avec D et C)		B
Secure auth (hashing, session/JWT) + validation (front and back)		D					A
Frontend shell, CSS framework, responsive, no console errors			C					B
Privacy Policy + Terms of Service (real content, footer links)			D					C
Concurrency safety (one authoritative state per room, DB constraints)	B					A

Order:

1-7: Foundations and vertical slice

	All 4 (days 1-2): agree on the DB schema, WebSocket message format ({type, payload}), API conventions, folder structure and Git workflow.

	A:
		- Docker Compose single command, Nginx/Caddy HTTPS, .env and .env.example
		- DB schema + ER diagram (with D and C)
		- #3 ORM: models and migrations
		- #2 backend framework setup (routes, config, error handling)
		- #1 minimal socket layer: connection manager, rooms, broadcast. Deliver by day 3-4, since B and D depend on it.

	B:
		- Game engine with no UI, testable on its own: dictionary loading, syllable generator, turn order, timers, lives, win condition
		- #4 connect the engine to the socket layer once A delivers it
		- Define the game message protocol with C (state updates, word submission, turn change)

	C:
		- Frontend shell: routing, layout, CSS framework, responsive base, footer with Privacy/ToS links V (ToS link when the page exists)
		- #2 frontend framework setup V
		- Lobby and game UI built with fake data V
		- #4 wire the UI to real sockets with B (day 4-5)

	D:
		- Secure auth: signup/login, password hashing, session/JWT, validation on frontend and backend
		- #11 profile page, edit profile, avatar upload with default avatar
		- Draft Privacy Policy and Terms of Service
		- Set up the task board and README skeleton V

8: recheck des mandatory de la semaine

9-14: Majors and the dependent minors

	A:
		- #6 reconnection support with B: session tokens, grace period, rejoin logic
		- #11 support: online status through socket presence
		- #12 support: chat channels on the socket layer
		- #9 support: stats queries and indexes
		- Concurrency review of B's engine (one authoritative state per room)

	B:
		- #5 Multiplayer 3+: rooms with 3-16 players, turn rotation, fair sync
		- #6 Remote players + reconnection: test on two machines, kill and rejoin a tab
		- Fix race conditions and edge cases (disconnect mid-turn, simultaneous submissions)

	C:
		- #8 Spectator mode: join as read-only, live updates, can't send moves
		- #9 Game stats + match history: save match results, profile stats, history list, ranking
		- UI polish for multiplayer rooms

	D:
		- #11 friends system: add/remove, friends list, online status display
		- #12 chat: global, room and DM channels, message storage, other users' profile pages
		- Finalize Privacy Policy and ToS with real content

15: recheck des mandatory de la semaine

16-22: Last minors, polish and evaluation prep

	A:
		- Hardening: test with many simultaneous tabs, rate limits, input validation review
		- Deployment check from a clean clone (single command, .env.example complete)
		- Final review of all merges and architecture notes for the README

	B:
		- #7 Game customization: lives, timer, difficulty, defaults available
		- #13 support: game invite from chat (rooms joinable by link/ID)
		- Prepare to explain the engine and concurrency choices during evaluation

	C:
		- #10 Gamification: XP/levels, achievements and leaderboard (3 systems), persistent in DB, with a progress UI
		- Responsive polish and a console-error sweep across every page

	D:
		- #13 Advanced chat: block users, typing indicator, game invite, access to profiles from chat
		- README completion: team, roles, stack, schema, features, modules, individual contributions, AI usage
		- Git hygiene check: commits from everyone, clear messages

23-rendu: debugg et check via feuille d'eval

Objectif rendre pour le 28 décembre

Mettez vos avis sur l'orga ici:

