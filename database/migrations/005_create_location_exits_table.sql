-- Migration: Create location_exits table
-- Description: Defines connections between locations with direction and optional key requirement

CREATE TABLE IF NOT EXISTS location_exits (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    location_id INT UNSIGNED NOT NULL,
    direction VARCHAR(10) NOT NULL,
    target_location_id INT UNSIGNED NOT NULL,
    requires_key INT UNSIGNED DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (location_id) REFERENCES locations(id) ON DELETE CASCADE,
    FOREIGN KEY (target_location_id) REFERENCES locations(id) ON DELETE CASCADE,
    UNIQUE KEY unique_location_direction (location_id, direction),
    INDEX idx_location_id (location_id),
    INDEX idx_target_location_id (target_location_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
