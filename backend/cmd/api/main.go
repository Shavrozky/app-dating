package main

import (
	"context"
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
	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" {
		dsn = "postgres://sparkgo:sparkgopassword@localhost:5435/sparkgo_db?sslmode=disable"
	}

	dbPool, err := pgxpool.New(context.Background(), dsn)
	if err != nil {
		log.Fatalf("Gagal membuat pool database: %v", err)
	}
	defer dbPool.Close()

	if err := dbPool.Ping(context.Background()); err != nil {
		log.Fatalf("Database tidak merespons: %v", err)
	}
	fmt.Println("Berhasil terhubung ke PostgreSQL!")

	userRepo := repository.NewPostgresUserRepository(dbPool)
	matchService := service.NewMatchService(userRepo)
	userHandler := handler.NewUserHandler(matchService)

	hub := ws.NewHub(userRepo)
	go hub.Run()

	mux := http.NewServeMux()

	// Rute Publik
	mux.HandleFunc("POST /api/register", userHandler.Register)
	mux.HandleFunc("POST /api/login", userHandler.Login)

	// Rute Terproteksi (Wajib JWT Bearer Token)
	mux.HandleFunc("GET /api/profiles", middleware.RequireAuth(userHandler.GetProfiles))
	mux.HandleFunc("GET /api/matches", middleware.RequireAuth(userHandler.GetMatches))
	mux.HandleFunc("GET /api/messages", middleware.RequireAuth(userHandler.GetMessages))
	mux.HandleFunc("POST /api/swipe", middleware.RequireAuth(userHandler.HandleSwipe))
	mux.HandleFunc("POST /api/profile/photo", middleware.RequireAuth(userHandler.UploadPhoto))
	mux.HandleFunc("PUT /api/profile", middleware.RequireAuth(userHandler.UpdateProfile))

	mux.HandleFunc("POST /api/swipes/reset", middleware.RequireAuth(userHandler.ResetSwipes))

	// Static file foto profil
	mux.Handle("GET /uploads/", http.StripPrefix("/uploads/", http.FileServer(http.Dir("./uploads"))))

	// WebSocket
	mux.HandleFunc("/ws", hub.ServeWS)

	fmt.Println("Server Go berjalan di http://localhost:8081")
	if err := http.ListenAndServe(":8081", middleware.CORS(mux)); err != nil {
		log.Fatal(err)
	}
}
