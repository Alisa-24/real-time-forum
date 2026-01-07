package queries

import (
	"database/sql"
	"forum/internal/database"
	"forum/internal/models"
)

func CreatePost(userID int, content string, categories []string) error {
	// Start transaction
	tx, err := database.DB.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()

	// Insert post and get the ID
	result, err := tx.Exec("INSERT INTO posts (user_id, content) VALUES (?, ?)", userID, content)
	if err != nil {
		return err
	}

	postID, err := result.LastInsertId()
	if err != nil {
		return err
	}

	// Insert categories
	for _, categoryName := range categories {
		// Get category ID from categories table
		var categoryID int
		err = tx.QueryRow("SELECT id FROM categories WHERE name = ?", categoryName).Scan(&categoryID)
		if err != nil {
			return err // Category doesn't exist
		}

		// Insert into post_categories
		_, err = tx.Exec("INSERT INTO post_categories (post_id, category_id) VALUES (?, ?)", postID, categoryID)
		if err != nil {
			return err
		}
	}

	return tx.Commit()
}

// GetPostsForUser returns posts with aggregated metadata and user vote state
// GetUserPosts returns posts created by a specific user
func GetUserPosts(userID int) ([]models.PostResponse, error) {
	rows, err := database.DB.Query(`
		SELECT p.id, u.nickname, p.content, p.created_at
		FROM posts p
		JOIN users u ON u.id = p.user_id
		WHERE p.user_id = ?
		ORDER BY p.created_at DESC
	`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	return buildPostResponses(rows, userID)
}

// GetLikedPosts returns posts that a user has liked
func GetLikedPosts(userID int) ([]models.PostResponse, error) {
	rows, err := database.DB.Query(`
		SELECT p.id, u.nickname, p.content, p.created_at
		FROM posts p
		JOIN users u ON u.id = p.user_id
		JOIN post_likes pl ON pl.post_id = p.id
		WHERE pl.user_id = ? AND pl.vote = 1
		ORDER BY pl.created_at DESC
	`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	return buildPostResponses(rows, userID)
}

func GetPostsForUser(userID int) ([]models.PostResponse, error) {
	rows, err := database.DB.Query(`
		SELECT p.id, u.nickname, p.content, p.created_at
		FROM posts p
		JOIN users u ON u.id = p.user_id
		ORDER BY p.created_at DESC
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var result []models.PostResponse
	for rows.Next() {
		var id int
		var nickname, content, createdAt string
		if err := rows.Scan(&id, &nickname, &content, &createdAt); err != nil {
			return nil, err
		}

		// categories
		catRows, err := database.DB.Query(`
			SELECT c.name FROM categories c
			JOIN post_categories pc ON pc.category_id = c.id
			WHERE pc.post_id = ?
		`, id)
		if err != nil {
			return nil, err
		}
		var cats []string
		for catRows.Next() {
			var name string
			if err := catRows.Scan(&name); err == nil {
				cats = append(cats, name)
			}
		}
		catRows.Close()

		// likes/dislikes
		var likes, dislikes sql.NullInt64
		err = database.DB.QueryRow(`
			SELECT
				IFNULL(SUM(CASE WHEN vote = 1 THEN 1 END), 0) AS likes,
				IFNULL(SUM(CASE WHEN vote = -1 THEN 1 END), 0) AS dislikes
			FROM post_likes WHERE post_id = ?
		`, id).Scan(&likes, &dislikes)
		if err != nil {
			return nil, err
		}

		// comments count
		var commentsCount int
		err = database.DB.QueryRow(`SELECT COUNT(*) FROM comments WHERE post_id = ?`, id).Scan(&commentsCount)
		if err != nil {
			return nil, err
		}

		// user vote
		var vote sql.NullInt64
		err = database.DB.QueryRow(`SELECT vote FROM post_likes WHERE post_id = ? AND user_id = ?`, id, userID).Scan(&vote)
		if err != nil && err != sql.ErrNoRows {
			return nil, err
		}

		pr := models.PostResponse{
			ID:           id,
			Nickname:     nickname,
			Content:      content,
			Categories:   cats,
			Timestamp:    createdAt,
			Likes:        int(likes.Int64),
			Dislikes:     int(dislikes.Int64),
			Comments:     commentsCount,
			UserLiked:    vote.Valid && vote.Int64 == 1,
			UserDisliked: vote.Valid && vote.Int64 == -1,
		}
		result = append(result, pr)
	}
	return result, nil
}

// buildPostResponses is a helper to build post responses from query rows
func buildPostResponses(rows *sql.Rows, userID int) ([]models.PostResponse, error) {
	var result []models.PostResponse
	for rows.Next() {
		var id int
		var nickname, content, createdAt string
		if err := rows.Scan(&id, &nickname, &content, &createdAt); err != nil {
			return nil, err
		}

		// categories
		catRows, err := database.DB.Query(`
			SELECT c.name FROM categories c
			JOIN post_categories pc ON pc.category_id = c.id
			WHERE pc.post_id = ?
		`, id)
		if err != nil {
			return nil, err
		}
		var cats []string
		for catRows.Next() {
			var name string
			if err := catRows.Scan(&name); err == nil {
				cats = append(cats, name)
			}
		}
		catRows.Close()

		// likes/dislikes
		var likes, dislikes sql.NullInt64
		err = database.DB.QueryRow(`
			SELECT
				IFNULL(SUM(CASE WHEN vote = 1 THEN 1 END), 0) AS likes,
				IFNULL(SUM(CASE WHEN vote = -1 THEN 1 END), 0) AS dislikes
			FROM post_likes WHERE post_id = ?
		`, id).Scan(&likes, &dislikes)
		if err != nil {
			return nil, err
		}

		// comments count
		var commentsCount int
		err = database.DB.QueryRow(`SELECT COUNT(*) FROM comments WHERE post_id = ?`, id).Scan(&commentsCount)
		if err != nil {
			return nil, err
		}

		// user vote
		var vote sql.NullInt64
		err = database.DB.QueryRow(`SELECT vote FROM post_likes WHERE post_id = ? AND user_id = ?`, id, userID).Scan(&vote)
		if err != nil && err != sql.ErrNoRows {
			return nil, err
		}

		pr := models.PostResponse{
			ID:           id,
			Nickname:     nickname,
			Content:      content,
			Categories:   cats,
			Timestamp:    createdAt,
			Likes:        int(likes.Int64),
			Dislikes:     int(dislikes.Int64),
			Comments:     commentsCount,
			UserLiked:    vote.Valid && vote.Int64 == 1,
			UserDisliked: vote.Valid && vote.Int64 == -1,
		}
		result = append(result, pr)
	}
	return result, nil
}

// TogglePostVote toggles or sets a like/dislike and returns updated counts/state
func TogglePostVote(userID, postID, newVote int) (likes int, dislikes int, userLiked bool, userDisliked bool, err error) {
	// If vote is 0, delete the row
	if newVote == 0 {
		_, err = database.DB.Exec(`DELETE FROM post_likes WHERE user_id = ? AND post_id = ?`, userID, postID)
		if err != nil {
			return
		}
	} else {
		// Check existing
		var existing sql.NullInt64
		err = database.DB.QueryRow(`SELECT vote FROM post_likes WHERE user_id = ? AND post_id = ?`, userID, postID).Scan(&existing)
		if err != nil && err != sql.ErrNoRows {
			return
		}

		// Clear error if it was just ErrNoRows
		if err == sql.ErrNoRows {
			err = nil
		}

		if existing.Valid {
			if int(existing.Int64) == newVote {
				// toggle off
				_, err = database.DB.Exec(`DELETE FROM post_likes WHERE user_id = ? AND post_id = ?`, userID, postID)
				if err != nil {
					return
				}
			} else {
				// update to new vote
				_, err = database.DB.Exec(`UPDATE post_likes SET vote = ? WHERE user_id = ? AND post_id = ?`, newVote, userID, postID)
				if err != nil {
					return
				}
			}
		} else {
			// insert new vote
			_, err = database.DB.Exec(`INSERT INTO post_likes (user_id, post_id, vote) VALUES (?, ?, ?)`, userID, postID, newVote)
			if err != nil {
				return
			}
		}
	}

	// recompute counts and state
	var l, d sql.NullInt64
	err = database.DB.QueryRow(`
		SELECT
			IFNULL(SUM(CASE WHEN vote = 1 THEN 1 END), 0) AS likes,
			IFNULL(SUM(CASE WHEN vote = -1 THEN 1 END), 0) AS dislikes
		FROM post_likes WHERE post_id = ?
	`, postID).Scan(&l, &d)
	if err != nil {
		return
	}

	var v sql.NullInt64
	err = database.DB.QueryRow(`SELECT vote FROM post_likes WHERE post_id = ? AND user_id = ?`, postID, userID).Scan(&v)
	if err != nil && err != sql.ErrNoRows {
		return
	}
	// Clear error if it was just ErrNoRows
	err = nil

	likes = int(l.Int64)
	dislikes = int(d.Int64)
	userLiked = v.Valid && v.Int64 == 1
	userDisliked = v.Valid && v.Int64 == -1
	return
}

func GetUserIdByPostID(postID int) (int, error) {
	var userID int
	err := database.DB.QueryRow(`SELECT user_id FROM posts WHERE id = ?`, postID).Scan(&userID)
	if err != nil {
		return 0, err
	}
	return userID, nil
}

func PostExists(postID int) (bool, error) {
	var exists bool
	err := database.DB.QueryRow(`SELECT EXISTS(SELECT 1 FROM posts WHERE id = ?)`, postID).Scan(&exists)
	if err != nil {
		return false, err
	}
	return exists, nil
}

func EditPostContent(postID int, newContent string) error {
	_, err := database.DB.Exec(`UPDATE posts SET content = ? WHERE id = ?`, newContent, postID)
	return err
}

func DeletePost(postID int) error {
	_, err := database.DB.Exec(`DELETE FROM posts WHERE id = ?`, postID)
	return err
}
