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
	SenderID   string `json:"sender_id"`
	ReceiverID string `json:"receiver_id"`
	Text       string `json:"text"`
	Time       string `json:"time"`
}

type UserRepository interface {
	CreateUser(user User) error
	GetUserByEmail(email string) (*User, error)
	UpdateUserProfile(userID string, req UpdateProfileRequest) (*User, error)
	GetDiscoverProfiles(currentUserID string) []User
	GetProfileByID(id string) (*User, bool)
	RecordLike(fromUserID, toUserID string) error
	HasLikedBack(targetUserID, currentUserID string) bool
	SaveMutualMatch(userA, userB string)
	GetMatches(currentUserID string) []User
	SaveMessage(msg ChatMessage) error
	GetMessages(currentUserID, partnerID string) ([]ChatMessage, error)
}
