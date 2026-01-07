package posts

import (
	"encoding/json"
	"fmt"
	"forum/internal/auth"
	"forum/internal/database/queries"
	"forum/internal/models"
	"net/http"
)

// CommentsHandler handles GET (list) and POST (create) comments
func CommentsHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	userID, err := auth.GetUserIDFromSession(r)
	if err != nil {
		w.WriteHeader(http.StatusUnauthorized)
		json.NewEncoder(w).Encode(map[string]string{"error": "Unauthorized"})
		return
	}

	switch r.Method {
	case http.MethodGet:
		postIDParam := r.URL.Query().Get("post_id")
		if postIDParam == "" {
			w.WriteHeader(http.StatusBadRequest)
			json.NewEncoder(w).Encode(map[string]string{"error": "Missing post_id"})
			return
		}
		var postID int
		if _, err := fmt.Sscanf(postIDParam, "%d", &postID); err != nil || postID <= 0 {
			w.WriteHeader(http.StatusBadRequest)
			json.NewEncoder(w).Encode(map[string]string{"error": "Invalid post_id"})
			return
		}
		comments, err := queries.GetCommentsForPost(userID, postID)
		if err != nil {
			w.WriteHeader(http.StatusInternalServerError)
			json.NewEncoder(w).Encode(map[string]string{"error": "Failed to fetch comments"})
			return
		}
		json.NewEncoder(w).Encode(comments)
	case http.MethodPost:
		var req models.CreateCommentRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			w.WriteHeader(http.StatusBadRequest)
			json.NewEncoder(w).Encode(map[string]string{"error": "Invalid request body"})
			return
		}
		if req.PostID <= 0 || len(req.Content) == 0 || len(req.Content) > 300 {
			w.WriteHeader(http.StatusBadRequest)
			json.NewEncoder(w).Encode(map[string]string{"error": "Invalid comment payload"})
			return
		}
		id, err := queries.CreateComment(userID, req.PostID, req.Content)
		if err != nil {
			w.WriteHeader(http.StatusInternalServerError)
			json.NewEncoder(w).Encode(map[string]string{"error": "Failed to create comment"})
			return
		}
		json.NewEncoder(w).Encode(map[string]interface{}{"id": id})
	default:
		w.WriteHeader(http.StatusMethodNotAllowed)
		json.NewEncoder(w).Encode(map[string]string{"error": "Method not allowed"})
	}
}

// CommentLikeHandler toggles like/dislike for a comment
func CommentLikeHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	if r.Method != http.MethodPost {
		w.WriteHeader(http.StatusMethodNotAllowed)
		json.NewEncoder(w).Encode(map[string]string{"error": "Method not allowed"})
		return
	}
	userID, err := auth.GetUserIDFromSession(r)
	if err != nil {
		w.WriteHeader(http.StatusUnauthorized)
		json.NewEncoder(w).Encode(map[string]string{"error": "Unauthorized"})
		return
	}
	var req models.CommentLikeRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "Invalid request body"})
		return
	}
	if req.CommentID <= 0 || (req.Vote != 1 && req.Vote != -1 && req.Vote != 0) {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "Invalid vote payload"})
		return
	}
	likes, dislikes, userLiked, userDisliked, err := queries.ToggleCommentVote(userID, req.CommentID, req.Vote)
	if err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "Failed to update vote"})
		return
	}
	json.NewEncoder(w).Encode(map[string]interface{}{
		"likes":        likes,
		"dislikes":     dislikes,
		"userLiked":    userLiked,
		"userDisliked": userDisliked,
	})
}
