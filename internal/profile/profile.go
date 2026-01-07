package profile

import (
	"encoding/json"
	"forum/internal/auth"
	"forum/internal/database/queries"
	"forum/internal/models"
	"net/http"
	"strings"
)

func ChangeProfileHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")

	if r.Method != http.MethodPost {
		w.WriteHeader(http.StatusMethodNotAllowed)
		json.NewEncoder(w).Encode(map[string]string{"error": "Only POST method is allowed"})
		return
	}

	// Get user ID from session
	userID, err := auth.GetUserIDFromSession(r)
	if err != nil {
		w.WriteHeader(http.StatusUnauthorized)
		json.NewEncoder(w).Encode(map[string]string{"error": "Unauthorized"})
		return
	}

	var req models.ProfileChangeRequest
	err = json.NewDecoder(r.Body).Decode(&req)
	if err != nil {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "Invalid request payload"})
		return
	}

	// Validate input
	if req.Nickname == "" || req.FirstName == "" || req.LastName == "" || req.Age <= 0 || req.Gender == "" {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "All fields are required"})
		return
	}

	// Check if nickname is taken by another user
	existingUserID, err := queries.GetUserIDByNickname(req.Nickname)
	if err == nil && existingUserID != userID {
		w.WriteHeader(http.StatusConflict)
		json.NewEncoder(w).Encode(map[string]string{"error": "Nickname is already taken"})
		return
	}

	if req.Age < 13 || req.Age > 120 {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "Age must be between 13 and 120"})
		return
	}
	if req.Gender != "male" && req.Gender != "female" && req.Gender != "other" {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "Gender must be 'male' or 'female'"})
		return
	}
	if !auth.ValidateUsername(req.Nickname) {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "Invalid nickname"})
		return
	}
	if len(strings.Split(req.FirstName, " ")) > 1 || len(strings.Split(req.LastName, " ")) > 1 {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "First name and last name must be a single word"})
		return
	}

	// Update profile
	success := queries.UpdateProfileInDB(userID, req)
	if !success {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "Failed to update profile"})
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]string{"message": "Profile updated successfully"})
}
