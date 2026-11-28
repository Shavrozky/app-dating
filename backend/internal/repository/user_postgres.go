package repository

import (
	"context"
	"dating-app/backend/internal/domain"
	"log"

	"github.com/jackc/pgx/v5/pgxpool"
)

type PostgresUserRepository struct {
	db *pgxpool.Pool
}

func NewPostgresUserRepository(db *pgxpool.Pool) *PostgresUserRepository {
	return &PostgresUserRepository{db: db}
}

func (r *PostgresUserRepository) CreateUser(u domain.User) error {
	_, err := r.db.Exec(context.Background(), `
		INSERT INTO users (id, email, password_hash, name, age, bio, location, photos)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
	`, u.ID, u.Email, u.PasswordHash, u.Name, u.Age, u.Bio, u.Location, u.Photos)
	return err
}

func (r *PostgresUserRepository) GetUserByEmail(email string) (*domain.User, error) {
	var u domain.User
	err := r.db.QueryRow(context.Background(), `
		SELECT id, email, password_hash, name, age, bio, location, photos
		FROM users WHERE email = $1
	`, email).Scan(&u.ID, &u.Email, &u.PasswordHash, &u.Name, &u.Age, &u.Bio, &u.Location, &u.Photos)
	if err != nil {
		return nil, err
	}
	return &u, nil
}

func (r *PostgresUserRepository) GetProfileByID(id string) (*domain.User, bool) {
	var u domain.User
	err := r.db.QueryRow(context.Background(), `
		SELECT id, email, name, age, bio, location, photos
		FROM users WHERE id = $1
	`, id).Scan(&u.ID, &u.Email, &u.Name, &u.Age, &u.Bio, &u.Location, &u.Photos)
	if err != nil {
		return nil, false
	}
	return &u, true
}

func (r *PostgresUserRepository) RecordLike(fromUserID, toUserID string) error {
	_, err := r.db.Exec(context.Background(), `
		INSERT INTO likes (from_user_id, to_user_id)
		VALUES ($1, $2)
		ON CONFLICT DO NOTHING
	`, fromUserID, toUserID)
	return err
}

func (r *PostgresUserRepository) HasLikedBack(targetUserID, currentUserID string) bool {
	var exists bool
	err := r.db.QueryRow(context.Background(), `
		SELECT EXISTS(SELECT 1 FROM likes WHERE from_user_id = $1 AND to_user_id = $2)
	`, targetUserID, currentUserID).Scan(&exists)
	return err == nil && exists
}

func (r *PostgresUserRepository) SaveMutualMatch(userA, userB string) {
	_, _ = r.db.Exec(context.Background(), `
		INSERT INTO matches (user_id, matched_user_id) VALUES ($1, $2), ($2, $1)
		ON CONFLICT DO NOTHING
	`, userA, userB)
}

func (r *PostgresUserRepository) GetMatches(currentUserID string) []domain.User {
	rows, err := r.db.Query(context.Background(), `
		SELECT u.id, u.email, u.name, u.age, u.bio, u.location, u.photos
		FROM matches m
		JOIN users u ON m.matched_user_id = u.id
		WHERE m.user_id = $1
		ORDER BY m.created_at DESC
	`, currentUserID)
	if err != nil {
		log.Println("Error GetMatches:", err)
		return []domain.User{}
	}
	defer rows.Close()

	var matches []domain.User
	for rows.Next() {
		var u domain.User
		if err := rows.Scan(&u.ID, &u.Email, &u.Name, &u.Age, &u.Bio, &u.Location, &u.Photos); err == nil {
			matches = append(matches, u)
		}
	}
	return matches
}

func (r *PostgresUserRepository) SaveMessage(msg domain.ChatMessage) error {
	_, err := r.db.Exec(context.Background(), `
		INSERT INTO messages (sender_id, receiver_id, text, sent_time)
		VALUES ($1, $2, $3, $4)
	`, msg.SenderID, msg.ReceiverID, msg.Text, msg.Time)
	return err
}

func (r *PostgresUserRepository) GetMessages(currentUserID, partnerID string) ([]domain.ChatMessage, error) {
	rows, err := r.db.Query(context.Background(), `
		SELECT sender_id, receiver_id, text, sent_time
		FROM messages
		WHERE (sender_id = $1 AND receiver_id = $2)
		   OR (sender_id = $2 AND receiver_id = $1)
		ORDER BY id ASC
	`, currentUserID, partnerID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var messages []domain.ChatMessage
	for rows.Next() {
		var m domain.ChatMessage
		if err := rows.Scan(&m.SenderID, &m.ReceiverID, &m.Text, &m.Time); err == nil {
			messages = append(messages, m)
		}
	}
	return messages, nil
}

func (r *PostgresUserRepository) UpdateUserProfile(userID string, req domain.UpdateProfileRequest) (*domain.User, error) {
	var u domain.User
	var err error

	if req.PhotoURL != "" {
		err = r.db.QueryRow(context.Background(), `
			UPDATE users
			SET name = $1, age = $2, bio = $3, location = $4, photos = ARRAY[$5]
			WHERE id = $6
			RETURNING id, email, name, age, bio, location, photos
		`, req.Name, req.Age, req.Bio, req.Location, req.PhotoURL, userID).
			Scan(&u.ID, &u.Email, &u.Name, &u.Age, &u.Bio, &u.Location, &u.Photos)
	} else {
		err = r.db.QueryRow(context.Background(), `
			UPDATE users
			SET name = $1, age = $2, bio = $3, location = $4
			WHERE id = $5
			RETURNING id, email, name, age, bio, location, photos
		`, req.Name, req.Age, req.Bio, req.Location, userID).
			Scan(&u.ID, &u.Email, &u.Name, &u.Age, &u.Bio, &u.Location, &u.Photos)
	}

	if err != nil {
		return nil, err
	}
	return &u, nil
}

func (r *PostgresUserRepository) GetDiscoverProfiles(currentUserID, city string, maxAge int) []domain.User {
	rows, err := r.db.Query(context.Background(), `
		SELECT id, email, name, age, bio, location, photos
		FROM users
		WHERE id != $1
		  AND id NOT IN (SELECT to_user_id FROM likes WHERE from_user_id = $1)
		  AND id NOT IN (SELECT to_user_id FROM passes WHERE from_user_id = $1)
		  AND ($2 = '' OR location ILIKE '%' || $2 || '%')
		  AND ($3 = 0 OR age <= $3)
		ORDER BY id ASC
	`, currentUserID, city, maxAge)
	if err != nil {
		log.Println("Error GetDiscoverProfiles:", err)
		return []domain.User{}
	}
	defer rows.Close()

	var profiles []domain.User
	for rows.Next() {
		var u domain.User
		if err := rows.Scan(&u.ID, &u.Email, &u.Name, &u.Age, &u.Bio, &u.Location, &u.Photos); err == nil {
			profiles = append(profiles, u)
		}
	}
	if profiles == nil {
		return []domain.User{}
	}
	return profiles
}

func (r *PostgresUserRepository) RecordPass(fromUserID, toUserID string) error {
	_, err := r.db.Exec(context.Background(), `
		INSERT INTO passes (from_user_id, to_user_id)
		VALUES ($1, $2)
		ON CONFLICT DO NOTHING
	`, fromUserID, toUserID)
	return err
}

func (r *PostgresUserRepository) ResetSwipes(currentUserID string) error {
	_, err := r.db.Exec(context.Background(), `DELETE FROM passes WHERE from_user_id = $1`, currentUserID)
	return err
}
