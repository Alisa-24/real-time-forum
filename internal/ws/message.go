package ws

import (
	"encoding/json"
	"forum/internal/database/queries"

	"github.com/gorilla/websocket"
)

func HandleSendMessage(senderID int, msg map[string]interface{}) {
	receiverID := int(msg["receiver_id"].(float64))
	content := msg["content"].(string)
	if len(content) > 500 {
		//Message too long
		if _, ok := OnlineUsers[receiverID]; !ok {
			//User offline send a error message
			res := map[string]interface{}{
				"type":    "offline",
				"message": "Too long message. max 500 characters",
			}
			jsonData, _ := json.Marshal(res)
			if senderConn, ok := OnlineUsers[senderID]; ok {
				senderConn.WriteMessage(websocket.TextMessage, jsonData)
			}
			BroadcastOnlineUsers()
			return
		}
		return
	}
	if _, ok := OnlineUsers[receiverID]; !ok {
		//User oofline send a error message
		res := map[string]interface{}{
			"type":    "offline",
			"message": "User is offline. Message them once they are online.",
		}
		jsonData, _ := json.Marshal(res)
		if senderConn, ok := OnlineUsers[senderID]; ok {
			senderConn.WriteMessage(websocket.TextMessage, jsonData)
		}
		BroadcastOnlineUsers()
		return
	}

	// Save to database and get timestamp
	timestamp, err := queries.SaveMessage(senderID, receiverID, content)
	if err != nil {
		return
	}

	senderName, _ := queries.GetNicknameByUserID(senderID)

	response := map[string]interface{}{
		"type":        "new_message",
		"sender_id":   senderID,
		"receiver_id": receiverID,
		"content":     content,
		"sender_name": senderName,
		"timestamp":   timestamp,
	}
	jsonData, _ := json.Marshal(response)

	mu.Lock()
	// Send to receiver if online
	if receiverConn, ok := OnlineUsers[receiverID]; ok {
		receiverConn.WriteMessage(websocket.TextMessage, jsonData)
	}
	// Send to sender (confirmation)
	if senderConn, ok := OnlineUsers[senderID]; ok {
		senderConn.WriteMessage(websocket.TextMessage, jsonData)
	}
	mu.Unlock()

	// Broadcast updated user lists to reflect new message order
	BroadcastOnlineUsers()
}

func HandleLoadMessages(userID int, msg map[string]interface{}, conn *websocket.Conn) {
	otherID := int(msg["with_user"].(float64))

	limit := 10
	offset := 0

	if l, ok := msg["limit"].(float64); ok {
		limit = int(l)
	}
	if o, ok := msg["offset"].(float64); ok {
		offset = int(o)
	}

	history, _ := queries.GetMessagesBetweenUsersLimit(userID, otherID, limit, offset)

	for i := range history {
		nickname, _ := queries.GetNicknameByUserID(history[i].SenderID)
		history[i].SenderName = nickname
	}

	response := map[string]interface{}{
		"type":     "loaded_messages",
		"messages": history,
	}

	jsonData, _ := json.Marshal(response)
	conn.WriteMessage(websocket.TextMessage, jsonData)
}

func sendToUser(userID int, payload interface{}) {
	mu.Lock()
	conn, ok := OnlineUsers[userID]
	mu.Unlock()

	if !ok {
		return
	}

	data, err := json.Marshal(payload)
	if err != nil {
		return
	}

	conn.WriteMessage(websocket.TextMessage, data)
}

func HandleTypingEvent(senderID int, msg map[string]interface{}) {
	receiverIDFloat, ok := msg["receiver_id"].(float64)
	if !ok {
		return
	}
	receiverID := int(receiverIDFloat)
	
	senderName, ok := msg["sender_name"].(string)
	if !ok {
		return
	}

	payload := map[string]interface{}{
		"type":        msg["type"],
		"sender_id":   senderID,
		"sender_name": senderName,
	}

	sendToUser(receiverID, payload)
}
