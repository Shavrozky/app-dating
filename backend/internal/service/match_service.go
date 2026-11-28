package service

import (
	"dating-app/backend/internal/auth"
	"dating-app/backend/internal/domain"
	"errors"
	"fmt"
	"log"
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

func (s *MatchService) Register(req domain.RegisterRequest) (domain.AuthResponse, error) {
	if req.Email == "" || req.Password == "" || req.Name == "" {
		return domain.AuthResponse{}, errors.New("email, password, dan nama wajib diisi")
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		return domain.AuthResponse{}, errors.New("gagal mengenkripsi password")
	}

	photo := req.PhotoURL
	if photo == "" {
		photo = "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=600"
	}

	newUser := domain.User{
		ID:           fmt.Sprintf("usr-%d", time.Now().UnixNano()),
		Email:        req.Email,
		PasswordHash: string(hash),
		Name:         req.Name,
		Age:          req.Age,
		Bio:          req.Bio,
		Location:     req.Location,
		Photos:       []string{photo},
	}

	if err := s.repo.CreateUser(newUser); err != nil {
		log.Println("Error CreateUser:", err)
		if strings.Contains(err.Error(), "23505") || strings.Contains(strings.ToLower(err.Error()), "duplicate") {
			return domain.AuthResponse{}, errors.New("email sudah terdaftar")
		}
		return domain.AuthResponse{}, fmt.Errorf("gagal membuat akun: %w", err)
	}

	token, err := auth.GenerateToken(newUser.ID)
	if err != nil {
		return domain.AuthResponse{}, err
	}

	return domain.AuthResponse{Token: token, User: newUser}, nil
}

func (s *MatchService) Login(req domain.LoginRequest) (domain.AuthResponse, error) {
	user, err := s.repo.GetUserByEmail(req.Email)
	if err != nil {
		return domain.AuthResponse{}, errors.New("email atau password salah")
	}

	if err := bcrypt.CompareHashAndPassword([]byte(user.PasswordHash), []byte(req.Password)); err != nil {
		return domain.AuthResponse{}, errors.New("email atau password salah")
	}

	token, err := auth.GenerateToken(user.ID)
	if err != nil {
		return domain.AuthResponse{}, err
	}

	return domain.AuthResponse{Token: token, User: *user}, nil
}

func (s *MatchService) ListProfiles(currentUserID, city string, maxAge int) []domain.User {
	return s.repo.GetDiscoverProfiles(currentUserID, city, maxAge)
}

func (s *MatchService) ListMatches(currentUserID string) []domain.User {
	return s.repo.GetMatches(currentUserID)
}

func (s *MatchService) ProcessSwipe(currentUserID string, req domain.SwipeRequest) (domain.SwipeResponse, error) {
	if req.Action != "like" && req.Action != "pass" {
		return domain.SwipeResponse{}, errors.New("action harus 'like' atau 'pass'")
	}

	targetUser, exists := s.repo.GetProfileByID(req.TargetUserID)
	if !exists {
		return domain.SwipeResponse{}, errors.New("user tidak ditemukan")
	}

	if req.Action == "like" {
		_ = s.repo.RecordLike(currentUserID, req.TargetUserID)

		if s.repo.HasLikedBack(req.TargetUserID, currentUserID) {
			s.repo.SaveMutualMatch(currentUserID, req.TargetUserID)
			return domain.SwipeResponse{
				Matched:     true,
				MatchedUser: targetUser,
				Message:     "It's a match!",
			}, nil
		}
	}

	if req.Action == "pass" {
		_ = s.repo.RecordPass(currentUserID, req.TargetUserID)
		return domain.SwipeResponse{
			Matched: false,
			Message: "Profil dilewati",
		}, nil
	}

	return domain.SwipeResponse{
		Matched: false,
		Message: "Swipe berhasil dicatat",
	}, nil
}

func (s *MatchService) ResetSwipes(currentUserID string) error {
	return s.repo.ResetSwipes(currentUserID)
}

func (s *MatchService) GetChatHistory(currentUserID, partnerID string) ([]domain.ChatMessage, error) {
	return s.repo.GetMessages(currentUserID, partnerID)
}

func (s *MatchService) UpdateProfile(userID string, req domain.UpdateProfileRequest) (*domain.User, error) {
	if req.Name == "" {
		return nil, errors.New("nama tidak boleh kosong")
	}
	if req.Age < 18 {
		return nil, errors.New("umur minimal 18 tahun")
	}
	return s.repo.UpdateUserProfile(userID, req)
}
