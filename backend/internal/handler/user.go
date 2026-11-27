package handler

import (
	"dating-app/backend/internal/domain"
	"dating-app/backend/internal/middleware"
	"dating-app/backend/internal/service"
	"encoding/json"
	"net/http"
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

	profiles := h.matchService.ListProfiles(userID)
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
