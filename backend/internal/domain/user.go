package domain

type User struct {
	ID           string   `json:"id"`
	Name         string   `json:"name"`
	Email        string   `json:"email,omitempty"`
	PasswordHash string   `json:"-"`
	Age          int      `json:"age"`
	Bio          string   `json:"bio"`
	Location     string   `json:"location"`
	Photos       []string `json:"photos"`
}

type AuthRequest struct {
	Name     string   `json:"name,omitempty"`
	Email    string   `json:"email"`
	Password string   `json:"password"`
	Age      int      `json:"age,omitempty"`
	Bio      string   `json:"bio,omitempty"`
	Location string   `json:"location,omitempty"`
	Photos   []string `json:"photos,omitempty"`
}

type AuthResponse struct {
	Token string `json:"token"`
	User  User   `json:"user"`
}

type SwipeRequest struct {
	TargetUserID string `json:"target_user_id"`
	Action       string `json:"action"` // "like" atau "pass"
}

type SwipeResponse struct {
	Matched     bool   `json:"matched"`
	MatchedUser *User  `json:"matched_user,omitempty"`
	Message     string `json:"message"`
}

type ChatMessage struct {
	SenderID   string `json:"sender_id"`
	ReceiverID string `json:"receiver_id"`
	Text       string `json:"text"`
	Time       string `json:"time"`
}

type UserRepository interface {
	CreateUser(user User) error
	GetUserByEmail(email string) (*User, error)
	GetAllProfiles(currentUserID string) []User
	GetProfileByID(id string) (*User, bool)
	SaveLike(fromUserID, toUserID string) error
	HasLiked(fromUserID, toUserID string) bool
	SaveMatch(userID, matchedUserID string) error
	GetMatches(currentUserID string) []User
	SaveMessage(msg ChatMessage) error
	GetMessages(currentUserID, partnerID string) ([]ChatMessage, error)
}
