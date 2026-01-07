package queries

import (
	"forum/internal/database"
	"forum/internal/models"
)

func SaveMessage(senderID, receiverID int, content string) (string, error) {
	_, err := database.DB.Exec("INSERT INTO chatMessages (sender_id, receiver_id, message) VALUES (?, ?, ?)", senderID, receiverID, content)
	if err != nil {
		return "", err
	}

	// Get the timestamp of the just-inserted message (most recent between these two users)
	var timestamp string
	err = database.DB.QueryRow(`
		SELECT timestamp 
		FROM chatMessages 
		WHERE sender_id = ? AND receiver_id = ? 
		ORDER BY timestamp DESC 
		LIMIT 1
	`, senderID, receiverID).Scan(&timestamp)

	return timestamp, err
}

func GetMessagesBetweenUsers(userID1, userID2 int) ([]models.ChatMessage, error) {
	rows, err := database.DB.Query("SELECT sender_id, receiver_id, message, timestamp FROM chatMessages WHERE (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?) ORDER BY timestamp ASC", userID1, userID2, userID2, userID1)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	messages := []models.ChatMessage{}
	for rows.Next() {
		var msg models.ChatMessage
		err := rows.Scan(&msg.SenderID, &msg.ReceiverID, &msg.Content, &msg.Timestamp)
		if err != nil {
			return nil, err
		}
		messages = append(messages, msg)
	}
	return messages, nil
}

func GetMessagesBetweenUsersLimit(userID1, userID2, limit, offset int) ([]models.ChatMessage, error) {
	rows, err := database.DB.Query("SELECT sender_id, receiver_id, message, timestamp FROM chatMessages WHERE (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?) ORDER BY timestamp DESC LIMIT ? OFFSET ?", userID1, userID2, userID2, userID1, limit, offset)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	messages := []models.ChatMessage{}
	for rows.Next() {
		var msg models.ChatMessage
		err := rows.Scan(&msg.SenderID, &msg.ReceiverID, &msg.Content, &msg.Timestamp)
		if err != nil {
			return nil, err
		}
		messages = append(messages, msg)
	}
	messagesReversed := make([]models.ChatMessage, len(messages))
	for i, msg := range messages {
		messagesReversed[len(messages)-1-i] = msg
	}

	return messagesReversed, nil
}

func GetLastMessageTimestamp(currentUserID, otherUserID int) (int64, error) {
	var ts int64
	err := database.DB.QueryRow(`
        SELECT CAST(strftime('%s', timestamp) AS INTEGER) 
        FROM chatMessages 
        WHERE (sender_id = ? AND receiver_id = ?) 
           OR (sender_id = ? AND receiver_id = ?) 
        ORDER BY timestamp DESC 
        LIMIT 1
    `, currentUserID, otherUserID, otherUserID, currentUserID).Scan(&ts)

	if err != nil {
		// No messages found, return 0 without error
		return 0, nil
	}

	return ts, nil
}
