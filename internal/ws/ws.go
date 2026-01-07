package ws

import (
	"encoding/json"
	"fmt"
	"forum/internal/database/queries"
	"net/http"
	"sync"

	"github.com/gorilla/websocket"
)

var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool { return true },
}

var (
	OnlineUsers = make(map[int]*websocket.Conn)
	mu          sync.Mutex
)

func WSHandler(w http.ResponseWriter, r *http.Request) {
	cookie, err := r.Cookie("session_token")
	if err != nil || cookie.Value == "" {
		w.WriteHeader(http.StatusUnauthorized)
		json.NewEncoder(w).Encode(map[string]string{"error": "Unauthorized"})
		return
	}

	userID, err := queries.GetUserIDBySession(cookie.Value)
	if err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "Internal Server Error"})
		return
	}

	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "Could not open websocket connection. Reload the page."})
		return
	}

	mu.Lock()
	OnlineUsers[userID] = conn
	mu.Unlock()

	BroadcastOnlineUsers()
	defer func() {
		mu.Lock()
		delete(OnlineUsers, userID)
		mu.Unlock()
		conn.Close()
		//update online users for all clients
		BroadcastOnlineUsers()
	}()

	for {
		_, data, err := conn.ReadMessage()
		if err != nil {
			break
		}

		var msg map[string]interface{}
		json.Unmarshal(data, &msg)

		switch msg["type"] {
		case "send_message":
			HandleSendMessage(userID, msg)

		case "load_messages":
			HandleLoadMessages(userID, msg, conn)

		case "typing_start", "typing_stop":
			HandleTypingEvent(userID, msg)

		default:
			fmt.Println("Unknown WS message:", msg)
		}

	}
}
