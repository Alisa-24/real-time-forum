package main

import (
	"fmt"
	"forum/internal/auth"
	"forum/internal/database"
	"forum/internal/posts"
	"forum/internal/profile"
	"forum/internal/ws"
	"log"
	"net/http"
	"os"
)

func main() {
	database.DB = database.InitDB()
	defer database.DB.Close()

	// API
	http.HandleFunc("/api/register", auth.RegisterHandler)
	http.HandleFunc("/api/login", auth.LoginHandler)
	http.HandleFunc("/api/check-session", auth.CheckSessionHandler)
	http.HandleFunc("/api/logout", auth.LogoutHandler)
	http.HandleFunc("/api/profile/change", profile.ChangeProfileHandler)
	http.HandleFunc("/api/create-post", posts.PostHandler)
	http.HandleFunc("/api/posts", posts.ListHandler)
	http.HandleFunc("/api/posts/my", posts.MyPostsHandler)
	http.HandleFunc("/api/posts/liked", posts.LikedPostsHandler)
	http.HandleFunc("/api/posts/like", posts.PostLikeHandler)
	http.HandleFunc("/api/comments", posts.CommentsHandler)
	http.HandleFunc("/api/comments/like", posts.CommentLikeHandler)

	// WebSocket
	http.HandleFunc("/ws", ws.WSHandler)

	// Static files
	http.Handle(
		"/static/",
		http.StripPrefix(
			"/static/",
			http.FileServer(http.Dir("web/static")),
		),
	)

	// SPA routes
	http.HandleFunc("/", spaHandler)

	log.Println("Server running on http://localhost:8080")
	log.Fatal(http.ListenAndServe(":8080", nil))
}

func spaHandler(w http.ResponseWriter, r *http.Request) {
	// Check if index.html exists
	if _, err := os.Stat("web/templates/index.html"); os.IsNotExist(err) {
		// File doesn't exist - serve 500 error
		w.WriteHeader(http.StatusInternalServerError)
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		fmt.Fprint(w, getErrorPage(500, "500 - Internal Server Error", "Something went wrong on our end. Please try again later."))
		return
	}

	// Serve index.html for all non-API routes
	// JavaScript will handle 404 errors for invalid routes
	http.ServeFile(w, r, "web/templates/index.html")
}

func getErrorPage(code int, title, message string) string {
	var icon string
	switch code {
	case 404:
		icon = `<svg width="120" height="120" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
			<circle cx="12" cy="12" r="10"></circle>
			<line x1="12" y1="8" x2="12" y2="12"></line>
			<line x1="12" y1="16" x2="12.01" y2="16"></line>
		</svg>`
	case 403:
		icon = `<svg width="120" height="120" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
			<rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
			<path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
		</svg>`
	case 500:
		icon = `<svg width="120" height="120" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
			<polygon points="7.86 2 16.14 2 22 7.86 22 16.14 16.14 22 7.86 22 2 16.14 2 7.86 7.86 2"></polygon>
			<line x1="12" y1="8" x2="12" y2="12"></line>
			<line x1="12" y1="16" x2="12.01" y2="16"></line>
		</svg>`
	default:
		icon = `<svg width="120" height="120" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
			<circle cx="12" cy="12" r="10"></circle>
			<line x1="15" y1="9" x2="9" y2="15"></line>
			<line x1="9" y1="9" x2="15" y2="15"></line>
		</svg>`
	}

	buttonHTML := ""
	if code != 500 {
		buttonHTML = `<a href="/" class="btn">
			<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
				<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
			</svg>
			Go to Homepage
		</a>`
	}

	return fmt.Sprintf(`<!DOCTYPE html>
<html lang="en">
<head>
	<meta charset="UTF-8">
	<meta name="viewport" content="width=device-width, initial-scale=1.0">
	<title>%s</title>
	<style>
		* {
			margin: 0;
			padding: 0;
			box-sizing: border-box;
		}
		body {
			font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
			background: linear-gradient(135deg, #667eea 0%%, #764ba2 100%%);
			min-height: 100vh;
			display: flex;
			align-items: center;
			justify-content: center;
			color: #fff;
		}
		.error-container {
			text-align: center;
			padding: 2rem;
			max-width: 600px;
		}
		.error-icon {
			margin-bottom: 2rem;
			opacity: 0.9;
		}
		.error-icon svg {
			filter: drop-shadow(0 10px 20px rgba(0, 0, 0, 0.2));
		}
		h1 {
			font-size: 2.5rem;
			margin-bottom: 1rem;
			font-weight: 700;
			text-shadow: 0 2px 10px rgba(0, 0, 0, 0.2);
		}
		p {
			font-size: 1.1rem;
			margin-bottom: 2rem;
			opacity: 0.95;
			line-height: 1.6;
		}
		.btn {
			display: inline-flex;
			align-items: center;
			gap: 0.5rem;
			padding: 0.75rem 2rem;
			font-size: 1rem;
			font-weight: 600;
			color: #667eea;
			background: white;
			border: none;
			border-radius: 8px;
			cursor: pointer;
			text-decoration: none;
			transition: all 0.3s ease;
			box-shadow: 0 4px 15px rgba(0, 0, 0, 0.2);
		}
		.btn:hover {
			transform: translateY(-2px);
			box-shadow: 0 6px 20px rgba(0, 0, 0, 0.3);
		}
	</style>
</head>
<body>
	<div class="error-container">
		<div class="error-icon">%s</div>
		<h1>%s</h1>
		<p>%s</p>
		%s
	</div>
</body>
</html>`, title, icon, title, message, buttonHTML)
}
