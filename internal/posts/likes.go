package posts

import (
	"encoding/json"
	"forum/internal/auth"
	"forum/internal/database/queries"
	"forum/internal/models"
	"net/http"
)

// PostLikeHandler toggles like/dislike on a post
func PostLikeHandler(w http.ResponseWriter, r *http.Request) {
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

	var req models.LikeRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "Invalid request body"})
		return
	}
	if req.PostID <= 0 || (req.Vote != 1 && req.Vote != -1 && req.Vote != 0) {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "Invalid vote payload"})
		return
	}

	likes, dislikes, userLiked, userDisliked, err := queries.TogglePostVote(userID, req.PostID, req.Vote)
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
