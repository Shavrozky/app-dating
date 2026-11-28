CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(50) PRIMARY KEY,
    email VARCHAR(120) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    name VARCHAR(100) NOT NULL,
    age INT NOT NULL,
    bio TEXT NOT NULL,
    location VARCHAR(100) NOT NULL,
    photos TEXT[] NOT NULL
);

CREATE TABLE IF NOT EXISTS likes (
    from_user_id VARCHAR(50) NOT NULL,
    to_user_id VARCHAR(50) NOT NULL,
    PRIMARY KEY (from_user_id, to_user_id)
);

CREATE TABLE IF NOT EXISTS matches (
    user_id VARCHAR(50) NOT NULL,
    matched_user_id VARCHAR(50) NOT NULL REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, matched_user_id)
);

CREATE TABLE IF NOT EXISTS messages (
    id SERIAL PRIMARY KEY,
    sender_id VARCHAR(50) NOT NULL,
    receiver_id VARCHAR(50) NOT NULL,
    text TEXT NOT NULL,
    sent_time VARCHAR(10) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS passes (
    from_user_id VARCHAR(50) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    to_user_id VARCHAR(50) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (from_user_id, to_user_id)
);

-- Data profil awal (password default: "password123")
INSERT INTO users (id, email, password_hash, name, age, bio, location, photos) VALUES
('usr-1', 'alya@sparkgo.id', '$2a$10$IhPNFSxoquGvLvDCZjLrUuMXSnVxhA5DjfMJLrHka9Z11r0D3ybSS', 'Alya', 24, 'Suka kopi susu, lari pagi, dan film sci-fi.', 'Jakarta', ARRAY['https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=600']),
('usr-2', 'nadia@sparkgo.id', '$2a$10$IhPNFSxoquGvLvDCZjLrUuMXSnVxhA5DjfMJLrHka9Z11r0D3ybSS', 'Nadia', 25, 'Desainer grafis yang hobi hunting kuliner malam.', 'Bandung', ARRAY['https://images.unsplash.com/photo-1517841905240-472988babdf9?w=600']),
('usr-3', 'clara@sparkgo.id', '$2a$10$IhPNFSxoquGvLvDCZjLrUuMXSnVxhA5DjfMJLrHka9Z11r0D3ybSS', 'Clara', 23, 'Pecinta kucing, buku misteri, dan matcha latte.', 'Surabaya', ARRAY['https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=600'])
ON CONFLICT (id) DO NOTHING;