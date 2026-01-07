package posts

import (
	"encoding/json"
	"forum/internal/auth"
	"forum/internal/database/queries"
	"forum/internal/models"
	"net/http"
	"strings"
)

var categories = []string{
	"General",
	"IT",
	"Sports",
	"Movies",
	"Music",
	"Science",
	"Food",
	"Other",
}

func PostHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")

	userID, err := auth.GetUserIDFromSession(r)
	if err != nil {
		w.WriteHeader(http.StatusUnauthorized)
		json.NewEncoder(w).Encode(map[string]string{"error": "Unauthorized"})
		return
	}

	switch r.Method {

	case http.MethodPut:
		EditPostHandler(w, r, userID)

	case http.MethodDelete:
		DeletePostHandler(w, r, userID)

	case http.MethodPost:
		CreatePostHandler(w, r, userID)

	default:
		w.WriteHeader(http.StatusMethodNotAllowed)
		json.NewEncoder(w).Encode(map[string]string{
			"error": "Method not allowed",
		})
	}
}

func CreatePostHandler(w http.ResponseWriter, r *http.Request, userID int) {
	// Parse body
	var postData models.Post
	if err := json.NewDecoder(r.Body).Decode(&postData); err != nil {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "Invalid request body"})
		return
	}

	if len(postData.Content) == 0 || len(postData.Content) > 500 {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{
			"error": "Post content must be between 1 and 500 characters",
		})
		return
	}

	// Validate categories
	if len(postData.Categories) == 0 {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{
			"error": "At least one category is required",
		})
		return
	}

	// Normalize categories (case-insensitive input, exact DB values)
	normalizedCategories := make([]string, 0, len(postData.Categories))
	for _, cat := range postData.Categories {
		found := false
		for _, validCat := range categories {
			if strings.EqualFold(cat, validCat) {
				normalizedCategories = append(normalizedCategories, validCat)
				found = true
				break
			}
		}
		if !found {
			w.WriteHeader(http.StatusBadRequest)
			json.NewEncoder(w).Encode(map[string]string{
				"error": "Invalid category: " + cat,
			})
			return
		}
	}

	if err := queries.CreatePost(userID, postData.Content, normalizedCategories); err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{
			"error": "Failed to create post",
		})
		return
	}

	json.NewEncoder(w).Encode(map[string]string{"message": "Post created"})
}

func EditPostHandler(w http.ResponseWriter, r *http.Request, userID int) {
	var EditPostData models.EditPost
	err := json.NewDecoder(r.Body).Decode(&EditPostData)
	if err != nil {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "Invalid request body"})
		return
	}

	exists, err := queries.PostExists(EditPostData.PostID)
	if err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "Failed to check post existence"})
		return
	}
	if !exists {
		w.WriteHeader(http.StatusNotFound)
		json.NewEncoder(w).Encode(map[string]string{"error": "Post not found"})
		return
	}
	ownerID, err := queries.GetUserIdByPostID(EditPostData.PostID)
	if err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "Failed to get post owner"})
		return
	}
	if ownerID != userID {
		w.WriteHeader(http.StatusForbidden)
		json.NewEncoder(w).Encode(map[string]string{"error": "You do not have permission to edit this post"})
		return
	}
	if len(EditPostData.NewContent) == 0 || len(EditPostData.NewContent) > 500 {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "Post content must be between 1 and 500 characters"})
		return
	}
	err = queries.EditPostContent(EditPostData.PostID, EditPostData.NewContent)
	if err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "Failed to edit post"})
		return
	}
	json.NewEncoder(w).Encode(map[string]string{"message": "Post edited successfully"})
}

func DeletePostHandler(w http.ResponseWriter, r *http.Request, userID int) {
	var req models.DeletePostRequest
	err := json.NewDecoder(r.Body).Decode(&req)
	if err != nil {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "Invalid request body"})
		return
	}
	exists, err := queries.PostExists(req.PostID)
	if err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "Failed to check post existence"})
		return
	}
	if !exists {
		w.WriteHeader(http.StatusNotFound)
		json.NewEncoder(w).Encode(map[string]string{"error": "Post not found"})
		return
	}
	ownerID, err := queries.GetUserIdByPostID(req.PostID)
	if err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "Failed to get post owner"})
		return
	}
	if ownerID != userID {
		w.WriteHeader(http.StatusForbidden)
		json.NewEncoder(w).Encode(map[string]string{"error": "You do not have permission to edit this post"})
		return
	}
	err = queries.DeletePost(req.PostID)
	if err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "Failed to delete post"})
		return
	}
	json.NewEncoder(w).Encode(map[string]string{"message": "Post deleted successfully"})
}
