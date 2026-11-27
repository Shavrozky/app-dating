package service

import (
	"dating-app/backend/internal/auth"
	"dating-app/backend/internal/domain"
	"errors"
	"fmt"
	"strings"
	"time"

	"golang.org/x/crypto/bcrypt"
)

type MatchService struct {
	repo domain.UserRepository
}

func NewMatchService(repo domain.UserRepository) *MatchService {
	return &MatchService{repo: repo}
}

func (s *MatchService) Register(req domain.AuthRequest) (domain.AuthResponse, error) {
	email := strings.TrimSpace(strings.ToLower(req.Email))
	if email == "" || req.Password == "" || strings.TrimSpace(req.Name) == "" {
		return domain.AuthResponse{}, errors.New("nama, email, dan password wajib diisi")
	}

	if _, err := s.repo.GetUserByEmail(email); err == nil {
		return domain.AuthResponse{}, errors.New("email sudah terdaftar")
	}

	hashed, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		return domain.AuthResponse{}, errors.New("gagal memproses password")
	}

	age := req.Age
	if age <= 0 {
		age = 22
	}
	photos := req.Photos
	if len(photos) == 0 {
		photos = []string{"https://placehold.co/600x800?text=" + strings.ReplaceAll(strings.TrimSpace(req.Name), " ", "+")}
	}

	user := domain.User{
		ID:           fmt.Sprintf("usr-%d", time.Now().UnixNano()),
		Name:         strings.TrimSpace(req.Name),
		Email:        email,
		PasswordHash: string(hashed),
		Age:          age,
		Bio:          req.Bio,
		Location:     req.Location,
		Photos:       photos,
	}

	if err := s.repo.CreateUser(user); err != nil {
		return domain.AuthResponse{}, err
	}

	token, err := auth.GenerateToken(user.ID)
	if err != nil {
		return domain.AuthResponse{}, errors.New("gagal membuat token")
	}

	return domain.AuthResponse{
		Token: token,
		User:  user,
	}, nil
}

func (s *MatchService) Login(req domain.AuthRequest) (domain.AuthResponse, error) {
	email := strings.TrimSpace(strings.ToLower(req.Email))
	if email == "" || req.Password == "" {
		return domain.AuthResponse{}, errors.New("email dan password wajib diisi")
	}

	user, err := s.repo.GetUserByEmail(email)
	if err != nil {
		return domain.AuthResponse{}, errors.New("email atau password salah")
	}

	if err := bcrypt.CompareHashAndPassword([]byte(user.PasswordHash), []byte(req.Password)); err != nil {
		return domain.AuthResponse{}, errors.New("email atau password salah")
	}

	token, err := auth.GenerateToken(user.ID)
	if err != nil {
		return domain.AuthResponse{}, errors.New("gagal membuat token")
	}

	return domain.AuthResponse{
		Token: token,
		User:  *user,
	}, nil
}

func (s *MatchService) ListProfiles(currentUserID string) []domain.User {
	return s.repo.GetAllProfiles(currentUserID)
}

func (s *MatchService) ListMatches(currentUserID string) []domain.User {
	return s.repo.GetMatches(currentUserID)
}

func (s *MatchService) ProcessSwipe(currentUserID string, req domain.SwipeRequest) (domain.SwipeResponse, error) {
	if req.Action != "like" && req.Action != "pass" {
		return domain.SwipeResponse{}, errors.New("action harus bernilai 'like' atau 'pass'")
	}

	if req.TargetUserID == currentUserID {
		return domain.SwipeResponse{}, errors.New("tidak dapat melakukan swipe ke diri sendiri")
	}

	targetUser, exists := s.repo.GetProfileByID(req.TargetUserID)
	if !exists {
		return domain.SwipeResponse{}, errors.New("user tidak ditemukan")
	}

	if req.Action == "like" {
		if err := s.repo.SaveLike(currentUserID, req.TargetUserID); err != nil {
			return domain.SwipeResponse{}, errors.New("gagal menyimpan like")
		}

		if s.repo.HasLiked(req.TargetUserID, currentUserID) {
			if err := s.repo.SaveMatch(currentUserID, req.TargetUserID); err != nil {
				return domain.SwipeResponse{}, errors.New("gagal menyimpan match")
			}
			return domain.SwipeResponse{
				Matched:     true,
				MatchedUser: targetUser,
				Message:     "It's a match!",
			}, nil
		}
	}

	return domain.SwipeResponse{
		Matched: false,
		Message: "Swipe berhasil dicatat",
	}, nil
}

func (s *MatchService) GetChatHistory(currentUserID, partnerID string) ([]domain.ChatMessage, error) {
	return s.repo.GetMessages(currentUserID, partnerID)
}
