package domain

type User struct {
	ID           string   `json:"id"`
	Email        string   `json:"email"`
	PasswordHash string   `json:"-"`
	Name         string   `json:"name"`
	Age          int      `json:"age"`
	Bio          string   `json:"bio"`
	Location     string   `json:"location"`
	Photos       []string `json:"photos"`
}

type RegisterRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
	Name     string `json:"name"`
	Age      int    `json:"age"`
	Bio      string `json:"bio"`
	Location string `json:"location"`
	PhotoURL string `json:"photo_url"`
}

type LoginRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

type AuthResponse struct {
	Token string `json:"token"`
	User  User   `json:"user"`
}

type UpdateProfileRequest struct {
	Name     string `json:"name"`
	Age      int    `json:"age"`
	Bio      string `json:"bio"`
	Location string `json:"location"`
	PhotoURL string `json:"photo_url"`
}

type SwipeRequest struct {
	TargetUserID string `json:"target_user_id"`
	Action       string `json:"action"`
}

type SwipeResponse struct {
	Matched     bool   `json:"matched"`
	MatchedUser *User  `json:"matched_user,omitempty"`
	Message     string `json:"message"`
}

type ChatMessage struct {
	Type       string `json:"type"` // "chat" atau "typing"
	SenderID   string `json:"sender_id"`
	ReceiverID string `json:"receiver_id"`
	Text       string `json:"text,omitempty"`
	Time       string `json:"time,omitempty"`
	IsTyping   bool   `json:"is_typing,omitempty"`
}

type UserRepository interface {
	CreateUser(user User) error
	GetUserByEmail(email string) (*User, error)
	UpdateUserProfile(userID string, req UpdateProfileRequest) (*User, error)
	GetDiscoverProfiles(currentUserID, city string, maxAge int) []User
	GetProfileByID(id string) (*User, bool)
	RecordLike(fromUserID, toUserID string) error
	RecordPass(fromUserID, toUserID string) error
	ResetSwipes(currentUserID string) error
	HasLikedBack(targetUserID, currentUserID string) bool
	SaveMutualMatch(userA, userB string)
	GetMatches(currentUserID string) []User
	SaveMessage(msg ChatMessage) error
	GetMessages(currentUserID, partnerID string) ([]ChatMessage, error)
}
