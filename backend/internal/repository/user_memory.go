package repository

import (
	"dating-app/backend/internal/domain"
	"errors"
	"sync"
)

type MemoryUserRepository struct {
	mu       sync.RWMutex
	profiles []domain.User
	likes    map[string]map[string]bool
	matches  map[string][]domain.User
	messages []domain.ChatMessage
}

// Constructor function (pola standar di Go untuk membuat struct baru)
func NewMemoryUserRepository() *MemoryUserRepository {
	return &MemoryUserRepository{
		profiles: []domain.User{
			{
				ID:           "usr-1",
				Name:         "Alya",
				Email:        "alya@sparkgo.id",
				PasswordHash: "$2a$10$IhPNFSxoquGvLvDCZjLrUuMXSnVxhA5DjfMJLrHka9Z11r0D3ybSS",
				Age:          24,
				Bio:          "Suka kopi susu, lari pagi, dan film sci-fi.",
				Location:     "Jakarta",
				Photos:       []string{"https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=600"},
			},
			{
				ID:           "usr-2",
				Name:         "Nadia",
				Email:        "nadia@sparkgo.id",
				PasswordHash: "$2a$10$IhPNFSxoquGvLvDCZjLrUuMXSnVxhA5DjfMJLrHka9Z11r0D3ybSS",
				Age:          25,
				Bio:          "Desainer grafis yang hobi hunting kuliner malam.",
				Location:     "Bandung",
				Photos:       []string{"https://images.unsplash.com/photo-1517841905240-472988babdf9?w=600"},
			},
			{
				ID:           "usr-3",
				Name:         "Clara",
				Email:        "clara@sparkgo.id",
				PasswordHash: "$2a$10$IhPNFSxoquGvLvDCZjLrUuMXSnVxhA5DjfMJLrHka9Z11r0D3ybSS",
				Age:          23,
				Bio:          "Pecinta kucing, buku misteri, dan matcha latte.",
				Location:     "Surabaya",
				Photos:       []string{"https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=600"},
			},
		},
		likes: map[string]map[string]bool{
			"usr-1": {"me": true},
			"usr-3": {"me": true},
		},
		matches:  make(map[string][]domain.User),
		messages: []domain.ChatMessage{},
	}
}

func (r *MemoryUserRepository) CreateUser(user domain.User) error {
	r.mu.Lock()
	defer r.mu.Unlock()

	for _, u := range r.profiles {
		if u.Email == user.Email {
			return errors.New("email sudah terdaftar")
		}
	}
	r.profiles = append(r.profiles, user)
	return nil
}

func (r *MemoryUserRepository) GetUserByEmail(email string) (*domain.User, error) {
	r.mu.RLock()
	defer r.mu.RUnlock()

	for _, u := range r.profiles {
		if u.Email == email {
			userCopy := u
			return &userCopy, nil
		}
	}
	return nil, errors.New("user tidak ditemukan")
}

func (r *MemoryUserRepository) GetAllProfiles(currentUserID string) []domain.User {
	r.mu.RLock()
	defer r.mu.RUnlock()

	var result []domain.User
	for _, u := range r.profiles {
		if u.ID != currentUserID {
			result = append(result, u)
		}
	}
	if result == nil {
		return []domain.User{}
	}
	return result
}

func (r *MemoryUserRepository) GetProfileByID(id string) (*domain.User, bool) {
	r.mu.RLock()
	defer r.mu.RUnlock()

	for _, u := range r.profiles {
		if u.ID == id {
			userCopy := u
			return &userCopy, true
		}
	}
	return nil, false
}

func (r *MemoryUserRepository) SaveLike(fromUserID, toUserID string) error {
	r.mu.Lock()
	defer r.mu.Unlock()

	if r.likes[fromUserID] == nil {
		r.likes[fromUserID] = make(map[string]bool)
	}
	r.likes[fromUserID][toUserID] = true
	return nil
}

func (r *MemoryUserRepository) HasLiked(fromUserID, toUserID string) bool {
	r.mu.RLock()
	defer r.mu.RUnlock()

	return r.likes[fromUserID][toUserID]
}

func (r *MemoryUserRepository) SaveMatch(userID, matchedUserID string) error {
	r.mu.Lock()
	defer r.mu.Unlock()

	var userObj, matchedObj *domain.User
	for i := range r.profiles {
		if r.profiles[i].ID == userID {
			u := r.profiles[i]
			userObj = &u
		}
		if r.profiles[i].ID == matchedUserID {
			u := r.profiles[i]
			matchedObj = &u
		}
	}

	if matchedObj != nil {
		exists := false
		for _, m := range r.matches[userID] {
			if m.ID == matchedUserID {
				exists = true
				break
			}
		}
		if !exists {
			r.matches[userID] = append(r.matches[userID], *matchedObj)
		}
	}

	if userObj != nil {
		exists := false
		for _, m := range r.matches[matchedUserID] {
			if m.ID == userID {
				exists = true
				break
			}
		}
		if !exists {
			r.matches[matchedUserID] = append(r.matches[matchedUserID], *userObj)
		}
	}
	return nil
}

func (r *MemoryUserRepository) GetMatches(currentUserID string) []domain.User {
	r.mu.RLock()
	defer r.mu.RUnlock()

	list := r.matches[currentUserID]
	result := make([]domain.User, len(list))
	copy(result, list)
	return result
}

func (r *MemoryUserRepository) SaveMessage(msg domain.ChatMessage) error {
	r.mu.Lock()
	defer r.mu.Unlock()

	r.messages = append(r.messages, msg)
	return nil
}

func (r *MemoryUserRepository) GetMessages(currentUserID, partnerID string) ([]domain.ChatMessage, error) {
	r.mu.RLock()
	defer r.mu.RUnlock()

	var result []domain.ChatMessage
	for _, m := range r.messages {
		if (m.SenderID == currentUserID && m.ReceiverID == partnerID) ||
			(m.SenderID == partnerID && m.ReceiverID == currentUserID) {
			result = append(result, m)
		}
	}
	if result == nil {
		result = []domain.ChatMessage{}
	}
	return result, nil
}
