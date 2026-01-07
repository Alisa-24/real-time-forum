# Real-Time Forum

Modern, real-time forum built with Go, SQLite, and vanilla JavaScript. It features live direct messaging via WebSockets, category-based posts with likes/dislikes, threaded comments, user profiles, session-based authentication, and a responsive single-page UI with dark mode.

## Overview

This project is a full-stack SPA that demonstrates how to build a performant, minimal-dependency social app:

- Go `net/http` backend with clean, feature-focused handlers
- WebSocket-driven direct messages with typing indicators and online user presence
- SQLite database with auto-migrations on startup
- Vanilla JS frontend (no frameworks) for posts, comments, messaging, and profiles
- Polished UI, toast notifications, and client-side route handling (404/403/500)

## Features

- Authentication: register, login, session validation, logout
- Posts: create, edit, delete, filter by categories, like/dislike
- Comments: create, list per post, like/dislike
- Messaging: real-time 1:1 chat, message history pagination, typing indicators
- Presence: online users list sorted by recent conversations
- Profiles: update nickname, name, age, gender with validation
- UI/UX: responsive layout, dark mode toggle, SPA navigation and error pages

## Screenshots

- Home and navigation

  ![Screenshot 1](web/static/images/screenshot1.png)

- Posts and comments

  ![Screenshot 2](web/static/images/screenshot2.png)

- Real-time chat with typing indicators

  ![Screenshot 3](web/static/images/screenshot3.png)

## Tech Stack

- Backend: Go 1.24 (`net/http`), Gorilla WebSocket, `golang.org/x/crypto` (bcrypt)
- Database: SQLite (`github.com/mattn/go-sqlite3`) with SQL migrations
- Frontend: Vanilla JavaScript, CSS, and a single HTML template
- Runtime: Single binary server serving API, WebSocket, and static assets

## Architecture

- Entry point: [cmd/main.go](cmd/main.go)

  - Registers REST endpoints under `/api/*`
  - Serves SPA at `/` and static assets from `/static/*`
  - Upgrades `/ws` to WebSocket for real-time messaging and presence

- Auth: [internal/auth](internal/auth)

  - `RegisterHandler`, `LoginHandler`, `LogoutHandler`, `CheckSessionHandler`
  - Session cookies with DB-backed tokens; bcrypt password hashing

- Posts & Comments: [internal/posts](internal/posts)

  - CRUD post endpoints, categories validation, user vote state
  - Comments list/create and like/dislike

- Profiles: [internal/profile](internal/profile)

  - Update nickname, first/last name, age, gender with validation

- WebSocket: [internal/ws](internal/ws)

  - `WSHandler` authenticates, tracks `OnlineUsers`, broadcasts presence
  - Message flow: send, load history with pagination, typing events

- Database: [internal/database](internal/database)

  - `InitDB()` opens `forum.db`, runs migrations from [schema.sql](internal/database/migrations/schema.sql)
  - Query helpers in [queries/\*](internal/database/queries)

- Frontend SPA: [web/templates/index.html](web/templates/index.html)
  - Modules in [web/static/js](web/static/js): `app.js`, `posts.js`, `messages.js`, `auth.js`, `profile.js`, `utils.js`
  - Styles: [web/static/css/styles.css](web/static/css/styles.css)

## REST API

Auth

- `POST /api/register` — Create account
- `POST /api/login` — Start session, sets `session_token` cookie
- `GET /api/check-session` — Validate active session and return user info
- `POST /api/logout` — Invalidate session

Profile

- `POST /api/profile/change` — Update profile fields

Posts

- `POST /api/create-post` — Create post (content + categories)
- `PUT /api/create-post` — Edit post content (owner-only)
- `DELETE /api/create-post` — Delete post (owner-only)
- `GET /api/posts` — List all posts with aggregate metadata and user vote state
- `GET /api/posts/my` — List posts created by current user
- `GET /api/posts/liked` — List posts liked by current user
- `POST /api/posts/like` — Toggle like/dislike on a post

Comments

- `GET /api/comments?post_id={id}` — List comments for a post
- `POST /api/comments` — Create comment for a post
- `POST /api/comments/like` — Toggle like/dislike on a comment

## WebSocket Protocol

Endpoint

- `GET /ws` — Requires a valid `session_token` cookie

Client → Server messages

- `send_message` `{ receiver_id, content }`
- `load_messages` `{ with_user, limit=10, offset=0 }`
- `typing_start` `{ receiver_id, sender_name }`
- `typing_stop` `{ receiver_id, sender_name }`

Server → Client messages

- `online_users` `{ users: [{ user_id, nickname, online }] }` — Presence list for the current user, sorted by recent conversations
- `new_message` `{ sender_id, receiver_id, content, sender_name, timestamp }`
- `loaded_messages` `{ messages: [...] }` — Paginated history (most recent first)
- `offline` `{ message }` — Inform sender when recipient is offline or message is too long

## Database Schema

Key tables: `users`, `sessions`, `chatMessages`, `posts`, `categories`, `post_categories`, `comments`, `post_likes`, `comment_likes`.
Migrations bootstrap default categories. See [schema.sql](internal/database/migrations/schema.sql).

## Getting Started

Prerequisites

- Go 1.24 or newer installed

Run locally (Windows)

```powershell
# From the project root
go run ./cmd
# Server runs at http://localhost:8080
```

Optional build

```powershell
go build -o forum.exe ./cmd
./forum.exe
```

Notes

- The SQLite database file `forum.db` is created in the project root on first run.
- Static assets are served from `/static/*`; the SPA is mounted at `/`.
- Error pages (403/404/500) are handled gracefully on both server and client.

## Project Structure

```
cmd/
	main.go
internal/
	auth/        # Auth + sessions
	database/    # DB init + queries + migrations
	posts/       # Posts, comments, likes
	profile/     # Profile updates
	ws/          # WebSocket messaging + presence
web/
	templates/   # SPA HTML
	static/      # JS, CSS, sounds
```

## Why This Project

This repository showcases a pragmatic approach to building a social app without heavy frameworks: a small Go server, a light database layer, and a handcrafted SPA that still delivers real-time interactions and a polished UX.
