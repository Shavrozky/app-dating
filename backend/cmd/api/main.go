package main

import (
	"context"
	"dating-app/backend/internal/domain"
	"dating-app/backend/internal/handler"
	"dating-app/backend/internal/middleware"
	"dating-app/backend/internal/repository"
	"dating-app/backend/internal/service"
	"dating-app/backend/internal/ws"
	"fmt"
	"log"
	"net/http"
	"os"

	"github.com/jackc/pgx/v5/pgxpool"
)

func main() {
	// 1. Inisialisasi Repository (PostgreSQL jika DATABASE_URL tersedia, selain itu In-Memory)
	var userRepo domain.UserRepository
	if dsn := os.Getenv("DATABASE_URL"); dsn != "" {
		pool, err := pgxpool.New(context.Background(), dsn)
		if err != nil {
			log.Fatalf("Gagal membuka koneksi PostgreSQL: %v", err)
		}
		if err := pool.Ping(context.Background()); err != nil {
			log.Fatalf("Gagal ping PostgreSQL: %v", err)
		}
		defer pool.Close()
		log.Println("Terhubung ke PostgreSQL")
		userRepo = repository.NewPostgresUserRepository(pool)
	} else {
		log.Println("DATABASE_URL tidak diset, menggunakan In-Memory Repository")
		userRepo = repository.NewMemoryUserRepository()
	}

	matchService := service.NewMatchService(userRepo)
	userHandler := handler.NewUserHandler(matchService)

	// 2. Inisialisasi WebSocket Hub dan jalankan di background Goroutine
	hub := ws.NewHub(userRepo)
	go hub.Run()

	// 3. Daftarkan Routing HTTP (Publik & Terproteksi JWT) & WebSocket
	mux := http.NewServeMux()
	mux.HandleFunc("POST /api/register", userHandler.Register)
	mux.HandleFunc("OPTIONS /api/register", userHandler.Register)
	mux.HandleFunc("POST /api/login", userHandler.Login)
	mux.HandleFunc("OPTIONS /api/login", userHandler.Login)

	mux.HandleFunc("GET /api/profiles", middleware.AuthMiddleware(userHandler.GetProfiles))
	mux.HandleFunc("OPTIONS /api/profiles", middleware.AuthMiddleware(userHandler.GetProfiles))
	mux.HandleFunc("GET /api/matches", middleware.AuthMiddleware(userHandler.GetMatches))
	mux.HandleFunc("OPTIONS /api/matches", middleware.AuthMiddleware(userHandler.GetMatches))
	mux.HandleFunc("GET /api/messages", middleware.AuthMiddleware(userHandler.GetMessages))
	mux.HandleFunc("OPTIONS /api/messages", middleware.AuthMiddleware(userHandler.GetMessages))
	mux.HandleFunc("POST /api/swipe", middleware.AuthMiddleware(userHandler.HandleSwipe))
	mux.HandleFunc("OPTIONS /api/swipe", middleware.AuthMiddleware(userHandler.HandleSwipe))

	mux.HandleFunc("/ws", hub.ServeWS)

	fmt.Println("Server Go & WebSocket berjalan di http://localhost:8081")
	if err := http.ListenAndServe(":8081", mux); err != nil {
		log.Fatal(err)
	}
}
