package models

type UserData struct {
	Nickname     string `json:"nickname"`
	FirstName    string `json:"first_name"`
	LastName     string `json:"last_name"`
	Age          int    `json:"age"`
	Gender       string `json:"gender"`
	Email        string `json:"email"`
	PasswordHash string `json:"password"`
}

type Session struct {
	UserID       int    `json:"user_id"`
	SessionToken string `json:"session_token"`
	CreatedAt    string `json:"created_at"`
	Expired      bool   `json:"expired"`
}

type ChatMessage struct {
	SenderID   int    `json:"sender_id"`
	ReceiverID int    `json:"receiver_id"`
	Content    string `json:"content"`
	SenderName string `json:"sender_name,omitempty"`
	Timestamp  string `json:"timestamp"`
}

type OnlineUser struct {
	UserID   int    `json:"user_id"`
	Nickname string `json:"nickname"`
	Online   bool   `json:"online"`
}

type UserWithSortMeta struct {
	UserID      int
	Nickname    string
	Online      bool
	LastMessage int64
}

type ProfileChangeRequest struct {
	Nickname  string `json:"nickname"`
	FirstName string `json:"first_name"`
	LastName  string `json:"last_name"`
	Age       int    `json:"age"`
	Gender    string `json:"gender"`
}

type Post struct {
	Content    string   `json:"content"`
	Categories []string `json:"categories"`
}

// API response models
type PostResponse struct {
	ID           int      `json:"id"`
	Nickname     string   `json:"nickname"`
	Content      string   `json:"content"`
	Categories   []string `json:"categories"`
	Timestamp    string   `json:"timestamp"`
	Likes        int      `json:"likes"`
	Dislikes     int      `json:"dislikes"`
	Comments     int      `json:"comments"`
	UserLiked    bool     `json:"userLiked"`
	UserDisliked bool     `json:"userDisliked"`
}

type CommentResponse struct {
	ID           int    `json:"id"`
	Nickname     string `json:"nickname"`
	Content      string `json:"content"`
	Timestamp    string `json:"timestamp"`
	Likes        int    `json:"likes"`
	Dislikes     int    `json:"dislikes"`
	UserLiked    bool   `json:"userLiked"`
	UserDisliked bool   `json:"userDisliked"`
}

// API request models
type LikeRequest struct {
	PostID int `json:"post_id"`
	Vote   int `json:"vote"` // 1 for like, -1 for dislike
}

type CommentLikeRequest struct {
	CommentID int `json:"comment_id"`
	Vote      int `json:"vote"` // 1 for like, -1 for dislike
}

type CreateCommentRequest struct {
	PostID  int    `json:"post_id"`
	Content string `json:"content"`
}

type EditPost struct {
	PostID     int      `json:"post_id"`
	NewContent string   `json:"new_content"`
}

type DeletePostRequest struct {
	PostID int `json:"post_id"`
}