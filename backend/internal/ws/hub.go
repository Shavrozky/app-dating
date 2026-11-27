package ws

import (
	"dating-app/backend/internal/auth"
	"dating-app/backend/internal/domain"
	"fmt"
	"log"
	"net/http"
	"strings"
	"time"

	"github.com/gorilla/websocket"
)

// Upgrader mengubah koneksi HTTP biasa menjadi koneksi WebSocket
var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool {
		return true // Izinkan koneksi dari port React (localhost:5173)
	},
}

// Client merepresentasikan satu pengguna yang sedang terhubung lewat WebSocket
type Client struct {
	UserID string
	Conn   *websocket.Conn
	Send   chan domain.ChatMessage // Channel khusus pesan keluar ke klien ini
}

// Hub mengatur seluruh koneksi aktif menggunakan Channel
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

// Run berjalan terus di background Goroutine untuk memantau aktivitas Channel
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
			// Kirim pesan ke penerima jika sedang online
			if receiver, ok := h.clients[msg.ReceiverID]; ok {
				receiver.Send <- msg
			}
		}
	}
}

// ServeWS menangani HTTP request masuk dan meng-upgrade-nya ke WebSocket setelah verifikasi token JWT
func (h *Hub) ServeWS(w http.ResponseWriter, r *http.Request) {
	token := r.URL.Query().Get("token")
	if token == "" {
		authHeader := r.Header.Get("Authorization")
		token = strings.TrimPrefix(authHeader, "Bearer ")
	}

	userID, err := auth.ValidateToken(strings.TrimSpace(token))
	if err != nil {
		http.Error(w, "Unauthorized: token WebSocket tidak valid", http.StatusUnauthorized)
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

	// Daftarkan klien lewat channel register
	h.register <- client

	// Jalankan 2 Goroutine terpisah untuk baca dan tulis secara bersamaan
	go h.writePump(client)
	go h.readPump(client)
}

// readPump terus membaca pesan JSON yang masuk dari browser klien
func (h *Hub) readPump(c *Client) {
	defer func() {
		h.unregister <- c
		c.Conn.Close()
	}()

	for {
		var msg domain.ChatMessage
		if err := c.Conn.ReadJSON(&msg); err != nil {
			break // Keluar loop jika browser ditutup atau koneksi putus
		}

		msg.SenderID = c.UserID
		msg.Time = time.Now().Format("15:04")

		_ = h.repo.SaveMessage(msg) // Simpan pesan pengirim ke PostgreSQL
		h.broadcast <- msg

		// Simulasi balasan otomatis hanya jika lawan bicara sedang offline (misal profil demo)
		if _, online := h.clients[msg.ReceiverID]; !online {
			go func(incoming domain.ChatMessage) {
				time.Sleep(1 * time.Second)
				reply := domain.ChatMessage{
					SenderID:   incoming.ReceiverID,
					ReceiverID: incoming.SenderID,
					Text:       fmt.Sprintf("Hai! Aku baru baca pesanmu: \"%s\" 😊", incoming.Text),
					Time:       time.Now().Format("15:04"),
				}
				_ = h.repo.SaveMessage(reply) // Simpan balasan ke PostgreSQL
				h.broadcast <- reply
			}(msg)
		}
	}
}

// writePump menunggu pesan dari channel c.Send lalu mengirimkannya ke browser klien
func (h *Hub) writePump(c *Client) {
	defer c.Conn.Close()

	for msg := range c.Send {
		if err := c.Conn.WriteJSON(msg); err != nil {
			break
		}
	}
}
