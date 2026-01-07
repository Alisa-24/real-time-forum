package ws

import (
	"encoding/json"
	"forum/internal/database/queries"
	"forum/internal/models"
	"sort"

	"github.com/gorilla/websocket"
)

func BroadcastOnlineUsers() {
	mu.Lock()
	defer mu.Unlock()

	// Fetch all users from DB
	allUsers, err := queries.GetAllUsers()
	if err != nil {
		allUsers = []map[string]interface{}{}
	}

	// Broadcast to each connected user
	for currentUserID, conn := range OnlineUsers {

		// Build combined sorted list (online + offline)
		combined := []UserWithSortMeta{}

		for _, u := range allUsers {
			uid := u["user_id"].(int)
			nickname := u["nickname"].(string)

			if uid == currentUserID {
				// skip yourself
				continue
			}

			// Check online
			_, isOnline := OnlineUsers[uid]
			if isOnline {
				// user is online
			}

			// Get last message timestamp
			last, _ := queries.GetLastMessageTimestamp(currentUserID, uid)

			combined = append(combined, UserWithSortMeta{
				UserID:      uid,
				Nickname:    nickname,
				Online:      isOnline,
				LastMessage: last,
			})
		}

		// Sort online + offline together
		sortUsers(combined)

		// Build unified list with online status
		userList := []models.OnlineUser{}

		for _, m := range combined {
			userList = append(userList, models.OnlineUser{
				UserID:   m.UserID,
				Nickname: m.Nickname,
				Online:   m.Online,
			})
		}

		// Send final sorted payload
		msg := map[string]interface{}{
			"type":  "online_users",
			"users": userList,
		}

		data, _ := json.Marshal(msg)
		conn.WriteMessage(websocket.TextMessage, data)
	}
}

type UserWithSortMeta struct {
	UserID      int
	Nickname    string
	Online      bool
	LastMessage int64
}

func sortUsers(list []UserWithSortMeta) {
	sort.Slice(list, func(i, j int) bool {

		// If neither has messages then sort alphabetically
		if list[i].LastMessage == 0 && list[j].LastMessage == 0 {
			return list[i].Nickname < list[j].Nickname
		}

		// If only one has messages then the one with messages first
		if list[i].LastMessage == 0 {
			return false
		}
		if list[j].LastMessage == 0 {
			return true
		}

		// If both have messages then larger timestamp first
		return list[i].LastMessage > list[j].LastMessage
	})
}
