package handler

import (
	"dating-app/backend/internal/domain"
	"dating-app/backend/internal/middleware"
	"dating-app/backend/internal/service"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"time"
)

type UserHandler struct {
	matchService *service.MatchService
}

func NewUserHandler(ms *service.MatchService) *UserHandler {
	return &UserHandler{matchService: ms}
}

func (h *UserHandler) Register(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	var req domain.RegisterRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Format JSON tidak valid", http.StatusBadRequest)
		return
	}

	resp, err := h.matchService.Register(req)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	json.NewEncoder(w).Encode(resp)
}

func (h *UserHandler) Login(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	var req domain.LoginRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Format JSON tidak valid", http.StatusBadRequest)
		return
	}

	resp, err := h.matchService.Login(req)
	if err != nil {
		http.Error(w, err.Error(), http.StatusUnauthorized)
		return
	}
	json.NewEncoder(w).Encode(resp)
}

func (h *UserHandler) GetProfiles(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	userID := r.Context().Value(middleware.UserIDKey).(string)

	city := r.URL.Query().Get("city")
	maxAge, _ := strconv.Atoi(r.URL.Query().Get("max_age"))

	profiles := h.matchService.ListProfiles(userID, city, maxAge)
	json.NewEncoder(w).Encode(profiles)
}

func (h *UserHandler) GetMatches(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	userID := r.Context().Value(middleware.UserIDKey).(string)

	matches := h.matchService.ListMatches(userID)
	json.NewEncoder(w).Encode(matches)
}

func (h *UserHandler) HandleSwipe(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	userID := r.Context().Value(middleware.UserIDKey).(string)

	var req domain.SwipeRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Format JSON tidak valid", http.StatusBadRequest)
		return
	}

	resp, err := h.matchService.ProcessSwipe(userID, req)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	json.NewEncoder(w).Encode(resp)
}

func (h *UserHandler) GetMessages(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	userID := r.Context().Value(middleware.UserIDKey).(string)

	partnerID := r.URL.Query().Get("partner_id")
	if partnerID == "" {
		http.Error(w, "partner_id wajib diisi", http.StatusBadRequest)
		return
	}

	messages, err := h.matchService.GetChatHistory(userID, partnerID)
	if err != nil {
		http.Error(w, "Gagal mengambil riwayat pesan", http.StatusInternalServerError)
		return
	}
	if messages == nil {
		messages = []domain.ChatMessage{}
	}
	json.NewEncoder(w).Encode(messages)
}

func (h *UserHandler) UploadPhoto(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	userID := r.Context().Value(middleware.UserIDKey).(string)

	// Batasi ukuran upload maksimal 5 MB
	r.Body = http.MaxBytesReader(w, r.Body, 5<<20)
	if err := r.ParseMultipartForm(5 << 20); err != nil {
		http.Error(w, "Ukuran file maksimal 5MB", http.StatusBadRequest)
		return
	}

	file, header, err := r.FormFile("photo")
	if err != nil {
		http.Error(w, "Field 'photo' wajib dikirim", http.StatusBadRequest)
		return
	}
	defer file.Close()

	// Baca 512 byte pertama untuk mendeteksi MIME type asli file
	buf := make([]byte, 512)
	n, err := file.Read(buf)
	if err != nil && err != io.EOF {
		http.Error(w, "Gagal membaca file", http.StatusInternalServerError)
		return
	}
	contentType := http.DetectContentType(buf[:n])
	if contentType != "image/jpeg" && contentType != "image/png" && contentType != "image/webp" {
		http.Error(w, "Format gambar harus JPG, PNG, atau WEBP", http.StatusBadRequest)
		return
	}

	// Kembalikan pointer baca file ke posisi awal (offset 0)
	if _, err := file.Seek(0, io.SeekStart); err != nil {
		http.Error(w, "Gagal memproses file", http.StatusInternalServerError)
		return
	}

	if err := os.MkdirAll("./uploads", os.ModePerm); err != nil {
		http.Error(w, "Gagal menyiapkan folder upload", http.StatusInternalServerError)
		return
	}

	ext := filepath.Ext(header.Filename)
	if ext == "" {
		ext = ".jpg"
	}
	filename := fmt.Sprintf("%s_%d%s", userID, time.Now().UnixNano(), ext)
	savePath := filepath.Join("./uploads", filename)

	dst, err := os.Create(savePath)
	if err != nil {
		http.Error(w, "Gagal menyimpan file ke server", http.StatusInternalServerError)
		return
	}
	defer dst.Close()

	if _, err := io.Copy(dst, file); err != nil {
		http.Error(w, "Gagal menulis isi file", http.StatusInternalServerError)
		return
	}

	photoURL := fmt.Sprintf("http://localhost:8081/uploads/%s", filename)
	json.NewEncoder(w).Encode(map[string]string{
		"photo_url": photoURL,
	})
}

func (h *UserHandler) UpdateProfile(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	userID := r.Context().Value(middleware.UserIDKey).(string)

	var req domain.UpdateProfileRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Format JSON tidak valid", http.StatusBadRequest)
		return
	}

	updatedUser, err := h.matchService.UpdateProfile(userID, req)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}

	json.NewEncoder(w).Encode(updatedUser)
}

func (h *UserHandler) ResetSwipes(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	userID := r.Context().Value(middleware.UserIDKey).(string)

	if err := h.matchService.ResetSwipes(userID); err != nil {
		http.Error(w, "Gagal mereset riwayat swipe", http.StatusInternalServerError)
		return
	}
	json.NewEncoder(w).Encode(map[string]string{"message": "Riwayat pass berhasil direset"})
}
