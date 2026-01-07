package auth

import (
	"encoding/json"
	"fmt"
	"forum/internal/database/queries"
	"forum/internal/models"
	"net/http"
	"regexp"
	"strings"

	"golang.org/x/crypto/bcrypt"
)

func RegisterHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")

	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}
	var userData models.UserData
	if err := json.NewDecoder(r.Body).Decode(&userData); err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "missing fields"})
		return
	}

	nickname := strings.TrimSpace(userData.Nickname)
	email := strings.TrimSpace(userData.Email)
	password := userData.PasswordHash
	age := userData.Age
	gender := strings.TrimSpace(userData.Gender)
	firstName := strings.TrimSpace(userData.FirstName)
	lastName := strings.TrimSpace(userData.LastName)
	if nickname == "" || email == "" || password == "" || firstName == "" || lastName == "" || age <= 0 || gender == "" {
		http.Error(w, "Missing required fields", http.StatusBadRequest)
		return
	}
	if len(firstName) > 10 || len(lastName) > 10 {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "First name or last name too long"})
		return
	}
	nameRegex := regexp.MustCompile(`^[A-Za-z]+$`)
	if !nameRegex.MatchString(firstName) || !nameRegex.MatchString(lastName) {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{
			"error": "First and last name must contain letters only",
		})
		return
	}
	if !ValidateUsername(nickname) {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "Invalid nickname"})
		return
	}
	if !ValidateEmail(email) {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "Invalid email"})
		return
	}
	if len(password) < 8 {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "Password too short"})
		return
	}
	if age < 13 || age > 120 {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "Age must be between 13 and 120"})
		return
	}
	if strings.ToLower(gender) != "male" && strings.ToLower(gender) != "female" {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "Invalid gender"})
		return
	}
	exists, err := queries.IsNicknameTaken(nickname)
	if err != nil {
		fmt.Println("Error checking nickname:", err)
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "Server error"})
		return
	}
	if exists {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "Nickname already taken"})
		return
	}
	exists, err = queries.IsEmailTaken(email)
	if err != nil {
		fmt.Println("Error checking email:", err)
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "Server error"})
		return
	}
	if exists {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "Email already taken"})
		return
	}

	if len(strings.Split(firstName, " ")) > 1 || len(strings.Split(lastName, " ")) > 1 {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "First name and last name only one word allowed"})
		return
	}
	hashPassword, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		fmt.Println("Error hashing password:", err)
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "Server error"})
		return
	}
	_, err = queries.CreateUser(nickname, firstName, lastName, age, gender, email, string(hashPassword))
	if err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "Failed to create user"})
		return
	}

	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(map[string]string{"message": "User registered successfully"})
}
