package auth

import (
	"encoding/json"
	"forum/internal/database/queries"
	"net/http"

	"github.com/google/uuid"
)

func GenerateSessionToken() string {
	return uuid.New().String()
}

func GetUserIDFromSession(r *http.Request) (int, error) {
	cookie, err := r.Cookie("session_token")
	if err != nil || cookie.Value == "" {
		return 0, err
	}

	valid, err := queries.ValidateSessionToken(cookie.Value)
	if err != nil || !valid {
		return 0, err
	}

	nickname, err := queries.GetNicknameBySessionToken(cookie.Value)
	if err != nil {
		return 0, err
	}

	userID, err := queries.GetUserIDByNickname(nickname)
	if err != nil {
		return 0, err
	}

	return userID, nil
}

func CheckSessionHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	if r.Method != http.MethodGet {
		w.WriteHeader(http.StatusMethodNotAllowed)
		w.Write([]byte(`{"error": "Method not allowed"}`))
		return
	}
	cookie, err := r.Cookie("session_token")
	if err != nil || cookie.Value == "" {
		w.WriteHeader(http.StatusUnauthorized)
		w.Write([]byte(`{"error": "No active session"}`))
		return
	}
	valid, err := queries.ValidateSessionToken(cookie.Value)
	if err != nil || !valid {
		w.WriteHeader(http.StatusUnauthorized)
		w.Write([]byte(`{"error": "No active session"}`))
		return
	}

	nickname, err := queries.GetNicknameBySessionToken(cookie.Value)
	if err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		w.Write([]byte(`{"error": "Failed to get user info"}`))
		return
	}

	fullName, err := queries.GetFullNameByNickname(nickname)
	if err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "Failed to retrieve user info"})
		return
	}

	w.WriteHeader(http.StatusOK)
	w.Write([]byte(`{"message": "Session active", "nickname": "` + nickname + `", "fullname": "` + fullName + `"}`))
}
