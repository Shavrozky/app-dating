# Stage 1: Build binary Go
FROM golang:1.26-alpine AS builder

WORKDIR /app

# Unduh dependensi terlebih dahulu agar ter-cache oleh Docker
COPY go.mod go.sum ./
RUN go mod download

# Salin seluruh kode sumber dan kompilasi binary statis
COPY . .
RUN go mod tidy && CGO_ENABLED=0 GOOS=linux go build -o /app/server ./cmd/api

# Stage 2: Runtime image minimal
FROM alpine:3.20

WORKDIR /app

# Pasang sertifikat CA & zona waktu standar
RUN apk --no-cache add ca-certificates tzdata

# Salin binary dari stage builder dan siapkan folder uploads
COPY --from=builder /app/server .
RUN mkdir -p /app/uploads

EXPOSE 8081

CMD ["./server"]