# SparkGo — Real-Time Full-Stack Dating Web Application

SparkGo adalah aplikasi web *dating* full-screen yang dibangun menggunakan **Go (Golang)** sebagai backend REST API & WebSocket server, **PostgreSQL** untuk penyimpanan data persisten, dan **React + Tailwind CSS** pada sisi antarmuka pengguna.

## Arsitektur & Teknologi

* **Backend (Go):**
  * **Routing & HTTP Server:** Go Standard Library (`net/http` dengan method-based routing).
  * **Clean Architecture:** Pemisahan lapisan `Handler -> Service -> Repository` berbasis interface untuk kemudahan pengujian (*unit testing*) dan skalabilitas.
  * **Real-Time Messaging:** WebSocket Hub (`gorilla/websocket`) berbasis **Goroutine** dan **Channel** (`readPump`, `writePump`, dan *broadcast hub* terpusat).
  * **Autentikasi & Keamanan:** JWT (`golang-jwt/jwt/v5`), hashing password `bcrypt`, HTTP Auth Middleware berbasis `context.Context`, serta validasi MIME type & ukuran file saat *upload* foto profil.
  * **Database:** PostgreSQL 16 dengan *connection pooling* (`jackc/pgx/v5/pgxpool`).
* **Frontend (React):**
  * Tata letak desktop *split-screen* responsif menggunakan **Tailwind CSS** dan **Lucide Icons**.
  * Integrasi WebSocket dua arah dengan sinkronisasi riwayat pesan dari PostgreSQL.
* **Infrastructure & Testing:**
  * Multi-stage `Dockerfile` & `docker-compose.yml` untuk orkestrasi layanan backend dan database.
  * *Table-driven unit tests* menggunakan paket bawaan `testing` dengan *mock repository*.

## Fitur Utama

1. **Autentikasi Multi-User:** Registrasi akun baru dan login berbasis JWT.
2. **Discover & Mutual Matching:** Sistem *swipe* (`like`/`pass`) dengan deteksi *mutual match* otomatis secara real-time.
3. **Real-Time Chat & Riwayat Pesan:** Obrolan langsung antar pasangan yang sudah *match* melalui WebSocket dan tersimpan permanen di PostgreSQL.
4. **Manajemen Profil & Upload Foto:** Pembaruan biodata dan unggah foto profil (`JPG`, `PNG`, `WEBP` maks. 5 MB).

## Struktur Direktori

```text
dating-app/
├── backend/
│   ├── cmd/api/main.go             # Entry point server (port 8081)
│   ├── internal/
│   │   ├── auth/                   # Pembuatan & verifikasi JWT
│   │   ├── domain/                 # Model data & kontrak Repository
│   │   ├── handler/                # HTTP & Multipart Upload handler
│   │   ├── middleware/             # CORS & JWT Auth middleware
│   │   ├── repository/             # Implementasi PostgreSQL (pgxpool)
│   │   ├── service/                # Logika bisnis & unit tests
│   │   └── ws/                     # WebSocket Hub (Goroutine & Channel)
│   ├── migrations/init.sql         # Skema tabel & data awal
│   └── Dockerfile                  # Multi-stage build container
├── frontend/
│   └── src/App.jsx                 # Aplikasi React Split-Screen UI
└── docker-compose.yml