-- Migration: Create locations table
-- Description: Stores individual location tiles within maps, each with title, description, and properties

CREATE TABLE IF NOT EXISTS locations (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    map_id INT UNSIGNED NOT NULL,
    x_coord INT NOT NULL,
    y_coord INT NOT NULL,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    is_safe_zone BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (map_id) REFERENCES maps(id) ON DELETE CASCADE,
    UNIQUE KEY unique_map_coords (map_id, x_coord, y_coord),
    INDEX idx_map_id (map_id),
    INDEX idx_is_safe_zone (is_safe_zone)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
