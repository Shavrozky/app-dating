package ws

import (
	"dating-app/backend/internal/auth"
	"dating-app/backend/internal/domain"
	"log"
	"net/http"
	"time"

	"github.com/gorilla/websocket"
)

var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool {
		return true
	},
}

type Client struct {
	UserID string
	Conn   *websocket.Conn
	Send   chan domain.ChatMessage
}

type Hub struct {
	repo       domain.UserRepository
	clients    map[string]*Client
	register   chan *Client
	unregister chan *Client
	broadcast  chan domain.ChatMessage
}

func NewHub(repo domain.UserRepository) *Hub {
	return &Hub{
		repo:       repo,
		clients:    make(map[string]*Client),
		register:   make(chan *Client),
		unregister: make(chan *Client),
		broadcast:  make(chan domain.ChatMessage),
	}
}

func (h *Hub) Run() {
	for {
		select {
		case client := <-h.register:
			h.clients[client.UserID] = client
			log.Printf("WS Terhubung: %s", client.UserID)

		case client := <-h.unregister:
			if _, ok := h.clients[client.UserID]; ok {
				delete(h.clients, client.UserID)
				close(client.Send)
				log.Printf("WS Terputus: %s", client.UserID)
			}

		case msg := <-h.broadcast:
			if receiver, ok := h.clients[msg.ReceiverID]; ok {
				receiver.Send <- msg
			}
		}
	}
}

func (h *Hub) ServeWS(w http.ResponseWriter, r *http.Request) {
	tokenStr := r.URL.Query().Get("token")
	userID, err := auth.ParseToken(tokenStr)
	if err != nil {
		http.Error(w, "Unauthorized WebSocket", http.StatusUnauthorized)
		return
	}

	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		log.Println("Gagal upgrade WebSocket:", err)
		return
	}

	client := &Client{
		UserID: userID,
		Conn:   conn,
		Send:   make(chan domain.ChatMessage, 16),
	}

	h.register <- client
	go h.writePump(client)
	go h.readPump(client)
}

func (h *Hub) readPump(c *Client) {
	defer func() {
		h.unregister <- c
		c.Conn.Close()
	}()

	for {
		var msg domain.ChatMessage
		if err := c.Conn.ReadJSON(&msg); err != nil {
			break
		}

		msg.SenderID = c.UserID

		// Jika event indikator mengetik, langsung teruskan tanpa simpan ke database
		if msg.Type == "typing" {
			h.broadcast <- msg
			continue
		}

		// Default: pesan chat biasa
		msg.Type = "chat"
		msg.Time = time.Now().Format("15:04")

		_ = h.repo.SaveMessage(msg)
		h.broadcast <- msg
	}
}

func (h *Hub) writePump(c *Client) {
	defer c.Conn.Close()
	for msg := range c.Send {
		if err := c.Conn.WriteJSON(msg); err != nil {
			break
		}
	}
}
