package queries

import (
	"database/sql"
	"forum/internal/database"
	"forum/internal/models"
)

func CreateComment(userID, postID int, content string) (int64, error) {
	res, err := database.DB.Exec(`INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)`, postID, userID, content)
	if err != nil {
		return 0, err
	}
	return res.LastInsertId()
}

func GetCommentsForPost(userID, postID int) ([]models.CommentResponse, error) {
	rows, err := database.DB.Query(`
        SELECT c.id, u.nickname, c.content, c.created_at
        FROM comments c
        JOIN users u ON u.id = c.user_id
        WHERE c.post_id = ?
        ORDER BY c.created_at ASC
    `, postID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var result []models.CommentResponse
	for rows.Next() {
		var id int
		var nickname, content, createdAt string
		if err := rows.Scan(&id, &nickname, &content, &createdAt); err != nil {
			return nil, err
		}

		var likes, dislikes sql.NullInt64
		err = database.DB.QueryRow(`
            SELECT
                IFNULL(SUM(CASE WHEN vote = 1 THEN 1 END), 0) AS likes,
                IFNULL(SUM(CASE WHEN vote = -1 THEN 1 END), 0) AS dislikes
            FROM comment_likes WHERE comment_id = ?
        `, id).Scan(&likes, &dislikes)
		if err != nil {
			return nil, err
		}

		var vote sql.NullInt64
		err = database.DB.QueryRow(`SELECT vote FROM comment_likes WHERE comment_id = ? AND user_id = ?`, id, userID).Scan(&vote)
		if err != nil && err != sql.ErrNoRows {
			return nil, err
		}

		result = append(result, models.CommentResponse{
			ID:           id,
			Nickname:     nickname,
			Content:      content,
			Timestamp:    createdAt,
			Likes:        int(likes.Int64),
			Dislikes:     int(dislikes.Int64),
			UserLiked:    vote.Valid && vote.Int64 == 1,
			UserDisliked: vote.Valid && vote.Int64 == -1,
		})
	}
	return result, nil
}

func ToggleCommentVote(userID, commentID, newVote int) (likes int, dislikes int, userLiked bool, userDisliked bool, err error) {
	// If vote is 0, delete the row
	if newVote == 0 {
		_, err = database.DB.Exec(`DELETE FROM comment_likes WHERE user_id = ? AND comment_id = ?`, userID, commentID)
		if err != nil {
			return
		}
	} else {
		var existing sql.NullInt64
		err = database.DB.QueryRow(`SELECT vote FROM comment_likes WHERE user_id = ? AND comment_id = ?`, userID, commentID).Scan(&existing)
		if err != nil && err != sql.ErrNoRows {
			return
		}

		// Clear error if it was just ErrNoRows
		if err == sql.ErrNoRows {
			err = nil
		}

		if existing.Valid {
			if int(existing.Int64) == newVote {
				_, err = database.DB.Exec(`DELETE FROM comment_likes WHERE user_id = ? AND comment_id = ?`, userID, commentID)
				if err != nil {
					return
				}
			} else {
				_, err = database.DB.Exec(`UPDATE comment_likes SET vote = ? WHERE user_id = ? AND comment_id = ?`, newVote, userID, commentID)
				if err != nil {
					return
				}
			}
		} else {
			_, err = database.DB.Exec(`INSERT INTO comment_likes (user_id, comment_id, vote) VALUES (?, ?, ?)`, userID, commentID, newVote)
			if err != nil {
				return
			}
		}
	}

	var l, d sql.NullInt64
	err = database.DB.QueryRow(`
        SELECT
            IFNULL(SUM(CASE WHEN vote = 1 THEN 1 END), 0) AS likes,
            IFNULL(SUM(CASE WHEN vote = -1 THEN 1 END), 0) AS dislikes
        FROM comment_likes WHERE comment_id = ?
    `, commentID).Scan(&l, &d)
	if err != nil {
		return
	}

	var v sql.NullInt64
	err = database.DB.QueryRow(`SELECT vote FROM comment_likes WHERE comment_id = ? AND user_id = ?`, commentID, userID).Scan(&v)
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
