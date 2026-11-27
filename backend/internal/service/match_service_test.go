package service

import (
	"dating-app/backend/internal/domain"
	"errors"
	"testing"
)

// mockUserRepo adalah implementasi palsu dari domain.UserRepository untuk kebutuhan unit test
type mockUserRepo struct {
	users   map[string]domain.User
	likes   map[string]bool // format key: "fromID->toID"
	matches map[string]bool // format key: "userA->userB"
}

func newMockUserRepo() *mockUserRepo {
	return &mockUserRepo{
		users:   make(map[string]domain.User),
		likes:   make(map[string]bool),
		matches: make(map[string]bool),
	}
}

func (m *mockUserRepo) CreateUser(u domain.User) error {
	for _, existing := range m.users {
		if existing.Email == u.Email {
			return errors.New("duplicate email")
		}
	}
	m.users[u.ID] = u
	return nil
}

func (m *mockUserRepo) GetUserByEmail(email string) (*domain.User, error) {
	for _, u := range m.users {
		if u.Email == email {
			copyUser := u
			return &copyUser, nil
		}
	}
	return nil, errors.New("not found")
}

func (m *mockUserRepo) UpdateUserProfile(userID string, req domain.UpdateProfileRequest) (*domain.User, error) {
	u, exists := m.users[userID]
	if !exists {
		return nil, errors.New("user not found")
	}
	u.Name = req.Name
	u.Age = req.Age
	u.Bio = req.Bio
	u.Location = req.Location
	if req.PhotoURL != "" {
		u.Photos = []string{req.PhotoURL}
	}
	m.users[userID] = u
	return &u, nil
}

func (m *mockUserRepo) GetDiscoverProfiles(currentUserID string) []domain.User {
	var res []domain.User
	for _, u := range m.users {
		if u.ID != currentUserID {
			res = append(res, u)
		}
	}
	return res
}

func (m *mockUserRepo) GetProfileByID(id string) (*domain.User, bool) {
	u, ok := m.users[id]
	if !ok {
		return nil, false
	}
	return &u, true
}

func (m *mockUserRepo) RecordLike(fromUserID, toUserID string) error {
	m.likes[fromUserID+"->"+toUserID] = true
	return nil
}

func (m *mockUserRepo) HasLikedBack(targetUserID, currentUserID string) bool {
	return m.likes[targetUserID+"->"+currentUserID]
}

func (m *mockUserRepo) SaveMutualMatch(userA, userB string) {
	m.matches[userA+"->"+userB] = true
	m.matches[userB+"->"+userA] = true
}

func (m *mockUserRepo) GetMatches(currentUserID string) []domain.User {
	return nil
}

func (m *mockUserRepo) SaveMessage(msg domain.ChatMessage) error {
	return nil
}

func (m *mockUserRepo) GetMessages(currentUserID, partnerID string) ([]domain.ChatMessage, error) {
	return nil, nil
}

// --- PENGUJIAN REGISTER & LOGIN ---

func TestRegisterAndLogin(t *testing.T) {
	repo := newMockUserRepo()
	svc := NewMatchService(repo)

	// 1. Uji Register Sukses
	regResp, err := svc.Register(domain.RegisterRequest{
		Email:    "rizky@test.com",
		Password: "secretpassword",
		Name:     "Rizky",
		Age:      26,
		Location: "Balikpapan",
	})
	if err != nil {
		t.Fatalf("Register seharusnya berhasil, tapi dapat error: %v", err)
	}
	if regResp.Token == "" {
		t.Error("Token JWT tidak boleh kosong setelah register")
	}
	if regResp.User.Name != "Rizky" {
		t.Errorf("Nama user diharapkan 'Rizky', didapat '%s'", regResp.User.Name)
	}

	// 2. Uji Register Email Duplikat
	_, err = svc.Register(domain.RegisterRequest{
		Email:    "rizky@test.com",
		Password: "passwordlain",
		Name:     "Rizky Dua",
		Age:      25,
	})
	if err == nil {
		t.Error("Register dengan email duplikat seharusnya menghasilkan error")
	}

	// 3. Uji Login dengan Password Benar
	loginResp, err := svc.Login(domain.LoginRequest{
		Email:    "rizky@test.com",
		Password: "secretpassword",
	})
	if err != nil {
		t.Fatalf("Login valid seharusnya berhasil, tapi dapat error: %v", err)
	}
	if loginResp.Token == "" {
		t.Error("Token JWT tidak boleh kosong setelah login")
	}

	// 4. Uji Login dengan Password Salah
	_, err = svc.Login(domain.LoginRequest{
		Email:    "rizky@test.com",
		Password: "passwordsalah",
	})
	if err == nil {
		t.Error("Login dengan password salah seharusnya menghasilkan error")
	}
}

// --- PENGUJIAN SWIPE & MATCHING (TABLE-DRIVEN TEST) ---

func TestProcessSwipe(t *testing.T) {
	repo := newMockUserRepo()
	svc := NewMatchService(repo)

	// Siapkan 2 user di mock repo
	repo.users["usr-a"] = domain.User{ID: "usr-a", Name: "Budi"}
	repo.users["usr-b"] = domain.User{ID: "usr-b", Name: "Alya"}

	// Alya sudah menyukai Budi lebih dulu
	_ = repo.RecordLike("usr-b", "usr-a")

	tests := []struct {
		name          string
		currentUserID string
		req           domain.SwipeRequest
		wantMatch     bool
		wantErr       bool
	}{
		{
			name:          "Swipe action tidak valid",
			currentUserID: "usr-a",
			req:           domain.SwipeRequest{TargetUserID: "usr-b", Action: "superlike"},
			wantMatch:     false,
			wantErr:       true,
		},
		{
			name:          "Target user tidak ditemukan",
			currentUserID: "usr-a",
			req:           domain.SwipeRequest{TargetUserID: "usr-ghost", Action: "like"},
			wantMatch:     false,
			wantErr:       true,
		},
		{
			name:          "Pass pada user yang menyukai kita (tidak match)",
			currentUserID: "usr-a",
			req:           domain.SwipeRequest{TargetUserID: "usr-b", Action: "pass"},
			wantMatch:     false,
			wantErr:       false,
		},
		{
			name:          "Mutual Like menghasilkan Match",
			currentUserID: "usr-a",
			req:           domain.SwipeRequest{TargetUserID: "usr-b", Action: "like"},
			wantMatch:     true,
			wantErr:       false,
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			resp, err := svc.ProcessSwipe(tc.currentUserID, tc.req)
			if (err != nil) != tc.wantErr {
				t.Fatalf("error = %v, wantErr = %v", err, tc.wantErr)
			}
			if resp.Matched != tc.wantMatch {
				t.Errorf("Matched = %v, diharapkan %v", resp.Matched, tc.wantMatch)
			}
		})
	}
}

// --- PENGUJIAN UPDATE PROFILE ---

func TestUpdateProfile(t *testing.T) {
	repo := newMockUserRepo()
	svc := NewMatchService(repo)

	repo.users["usr-1"] = domain.User{
		ID:       "usr-1",
		Name:     "Nama Lama",
		Age:      22,
		Location: "Jakarta",
		Bio:      "Bio lama",
		Photos:   []string{"https://example.com/old.jpg"},
	}

	// 1. Uji validasi umur di bawah 18 tahun
	_, err := svc.UpdateProfile("usr-1", domain.UpdateProfileRequest{
		Name:     "Nama Baru",
		Age:      17,
		Location: "Balikpapan",
	})
	if err == nil {
		t.Error("UpdateProfile dengan umur < 18 seharusnya ditolak")
	}

	// 2. Uji update profil dan foto berhasil
	updated, err := svc.UpdateProfile("usr-1", domain.UpdateProfileRequest{
		Name:     "Nama Baru",
		Age:      25,
		Location: "Balikpapan",
		Bio:      "Bio baru yang lebih menarik",
		PhotoURL: "http://localhost:8081/uploads/new.jpg",
	})
	if err != nil {
		t.Fatalf("UpdateProfile valid seharusnya berhasil: %v", err)
	}
	if updated.Name != "Nama Baru" || updated.Location != "Balikpapan" {
		t.Errorf("Data profil tidak terbarui sesuai input: %+v", updated)
	}
	if len(updated.Photos) == 0 || updated.Photos[0] != "http://localhost:8081/uploads/new.jpg" {
		t.Errorf("Foto profil tidak terbarui: %+v", updated.Photos)
	}
}
