-- Migration: Create characters table
-- Description: Stores player character data including stats and location

CREATE TABLE IF NOT EXISTS characters (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNSIGNED NOT NULL,
    name VARCHAR(50) NOT NULL UNIQUE,
    race VARCHAR(50) NOT NULL,
    class VARCHAR(50) NOT NULL,
    level INT UNSIGNED NOT NULL DEFAULT 1,
    exp INT UNSIGNED NOT NULL DEFAULT 0,
    health INT UNSIGNED NOT NULL DEFAULT 100,
    mana INT UNSIGNED NOT NULL DEFAULT 50,
    current_map INT UNSIGNED DEFAULT NULL,
    x_coord INT NOT NULL DEFAULT 0,
    y_coord INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    INDEX idx_user_id (user_id),
    INDEX idx_name (name),
    INDEX idx_current_map (current_map),
    INDEX idx_location (current_map, x_coord, y_coord),

    CONSTRAINT fk_characters_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
