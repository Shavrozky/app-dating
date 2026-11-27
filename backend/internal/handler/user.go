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

func (h *UserHandler) enableCORS(w http.ResponseWriter) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
}

func (h *UserHandler) Register(w http.ResponseWriter, r *http.Request) {
	h.enableCORS(w)
	if r.Method == http.MethodOptions {
		w.WriteHeader(http.StatusOK)
		return
	}

	w.Header().Set("Content-Type", "application/json")

	var req domain.AuthRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Format JSON tidak valid", http.StatusBadRequest)
		return
	}

	resp, err := h.matchService.Register(req)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}

	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(resp)
}

func (h *UserHandler) Login(w http.ResponseWriter, r *http.Request) {
	h.enableCORS(w)
	if r.Method == http.MethodOptions {
		w.WriteHeader(http.StatusOK)
		return
	}

	w.Header().Set("Content-Type", "application/json")

	var req domain.AuthRequest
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
	h.enableCORS(w)
	w.Header().Set("Content-Type", "application/json")

	currentUserID := middleware.GetUserID(r)
	profiles := h.matchService.ListProfiles(currentUserID)
	json.NewEncoder(w).Encode(profiles)
}

func (h *UserHandler) GetMatches(w http.ResponseWriter, r *http.Request) {
	h.enableCORS(w)
	w.Header().Set("Content-Type", "application/json")

	currentUserID := middleware.GetUserID(r)
	matches := h.matchService.ListMatches(currentUserID)
	json.NewEncoder(w).Encode(matches)
}

func (h *UserHandler) HandleSwipe(w http.ResponseWriter, r *http.Request) {
	h.enableCORS(w)

	if r.Method == http.MethodOptions {
		w.WriteHeader(http.StatusOK)
		return
	}

	w.Header().Set("Content-Type", "application/json")

	var req domain.SwipeRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Format JSON tidak valid", http.StatusBadRequest)
		return
	}

	currentUserID := middleware.GetUserID(r)
	resp, err := h.matchService.ProcessSwipe(currentUserID, req)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}

	json.NewEncoder(w).Encode(resp)
}

func (h *UserHandler) GetMessages(w http.ResponseWriter, r *http.Request) {
	h.enableCORS(w)
	w.Header().Set("Content-Type", "application/json")

	partnerID := r.URL.Query().Get("partner_id")
	if partnerID == "" {
		http.Error(w, "partner_id wajib diisi", http.StatusBadRequest)
		return
	}

	currentUserID := middleware.GetUserID(r)
	messages, err := h.matchService.GetChatHistory(currentUserID, partnerID)
	if err != nil {
		http.Error(w, "Gagal mengambil riwayat pesan", http.StatusInternalServerError)
		return
	}

	if messages == nil {
		messages = []domain.ChatMessage{}
	}
	json.NewEncoder(w).Encode(messages)
}
