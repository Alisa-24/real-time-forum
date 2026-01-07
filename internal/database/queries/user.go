package queries

import (
	"forum/internal/database"
	"forum/internal/models"

	_ "github.com/mattn/go-sqlite3"
)

// user queries
func GetUserByIdentifier(identifier string) (int, string, error) {
	var userID int
	var hashedPassword string
	err := database.DB.QueryRow(
		"SELECT id, password FROM users WHERE LOWER(nickname) = LOWER(?) OR LOWER(email) = LOWER(?)",
		identifier, identifier,
	).Scan(&userID, &hashedPassword)
	if err != nil {
		return 0, "", err
	}
	return userID, hashedPassword, nil
}

func CreateUser(nickname, firstName, lastName string, age int, gender, email, passwordHash string) (int64, error) {
	result, err := database.DB.Exec("INSERT INTO users (nickname, first_name, last_name, age, gender, email, password) VALUES (?, ?, ?, ?, ?, ?, ?)", nickname, firstName, lastName, age, gender, email, passwordHash)
	if err != nil {
		return 0, err
	}

	id, err := result.LastInsertId()
	if err != nil {
		return 0, err
	}

	return id, nil
}

func IsNicknameTaken(nickname string) (bool, error) {
	var exists bool
	err := database.DB.QueryRow("SELECT EXISTS(SELECT 1 FROM users WHERE LOWER(nickname) = LOWER(?))", nickname).Scan(&exists)
	return exists, err
}

func IsEmailTaken(email string) (bool, error) {
	var exists bool
	err := database.DB.QueryRow("SELECT EXISTS(SELECT 1 FROM users WHERE LOWER(email) = LOWER(?))", email).Scan(&exists)
	return exists, err
}

func GetFullNameByNickname(nickname string) (string, error) {
	var fullName string
	err := database.DB.QueryRow("SELECT first_name || ' ' || last_name FROM users WHERE LOWER(nickname) = LOWER(?)", nickname).Scan(&fullName)
	return fullName, err
}

func GetNicknameByUserID(userID int) (string, error) {
	var nickname string
	err := database.DB.QueryRow("SELECT nickname FROM users WHERE id = ?", userID).Scan(&nickname)
	return nickname, err
}

func GetUserIDByNickname(nickname string) (int, error) {
	var userID int
	err := database.DB.QueryRow("SELECT id FROM users WHERE LOWER(nickname) = LOWER(?)", nickname).Scan(&userID)
	return userID, err
}

func GetAllUsers() ([]map[string]interface{}, error) {
	rows, err := database.DB.Query("SELECT id, nickname FROM users")
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var users []map[string]interface{}
	for rows.Next() {
		var id int
		var nickname string
		if err := rows.Scan(&id, &nickname); err != nil {
			continue
		}
		users = append(users, map[string]interface{}{
			"user_id":  id,
			"nickname": nickname,
		})
	}
	return users, nil
}

func UpdateProfileInDB(userID int, req models.ProfileChangeRequest) bool {
	_, err := database.DB.Exec("UPDATE users SET nickname = ?, first_name = ?, last_name = ?, age = ?, gender = ? WHERE id = ?", req.Nickname, req.FirstName, req.LastName, req.Age, req.Gender, userID)
	if err != nil {
		return false
	}
	return true
}

func GetUserDataLogin(userID int) (models.ProfileChangeRequest, error) {
	var userData models.ProfileChangeRequest
	err := database.DB.QueryRow("SELECT nickname, first_name, last_name, age, gender FROM users WHERE id = ?", userID).Scan(&userData.Nickname, &userData.FirstName, &userData.LastName, &userData.Age, &userData.Gender)
	if err != nil {
		return models.ProfileChangeRequest{}, err
	}
	return userData, nil
}
