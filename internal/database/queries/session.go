package queries

import (
	"forum/internal/database"

	_ "github.com/mattn/go-sqlite3"
)

func ValidateSessionToken(token string) (bool, error) {
	var exists bool
	err := database.DB.QueryRow("SELECT EXISTS(SELECT 1 FROM sessions WHERE session_token = ? AND expires_at > CURRENT_TIMESTAMP)", token).Scan(&exists)
	return exists, err
}

func NewSession(token string, userID int, expiresAt interface{}) error {
	_, err := database.DB.Exec("INSERT INTO sessions (session_token, user_id, expires_at) VALUES (?, ?, ?)", token, userID, expiresAt)
	return err
}

func DeleteSession(token string) error {
	_, err := database.DB.Exec("DELETE FROM sessions WHERE session_token = ?", token)
	return err
}

func DeleteSessionByUserId(userID int) error {
	_, err := database.DB.Exec("DELETE FROM sessions WHERE user_id = ?", userID)
	return err
}

func GetNicknameBySessionToken(token string) (string, error) {
	var nickname string
	err := database.DB.QueryRow("SELECT u.nickname FROM users u JOIN sessions s ON u.id = s.user_id WHERE s.session_token = ? AND s.expires_at > CURRENT_TIMESTAMP", token).Scan(&nickname)
	return nickname, err
}

func TokenExists(token string) (bool, error) {
	var exists bool
	err := database.DB.QueryRow("SELECT EXISTS(SELECT 1 FROM sessions WHERE session_token = ?)", token).Scan(&exists)
	return exists, err
}

func GetSession(token string) (int, error) {
	var userID int
	err := database.DB.QueryRow("SELECT user_id FROM sessions WHERE session_token = ? AND expires_at > CURRENT_TIMESTAMP", token).Scan(&userID)
	return userID, err
}

func GetUserIDBySession(token string) (int, error) {
	var userID int
	err := database.DB.QueryRow("SELECT user_id FROM sessions WHERE session_token = ? AND expires_at > CURRENT_TIMESTAMP", token).Scan(&userID)
	return userID, err
}