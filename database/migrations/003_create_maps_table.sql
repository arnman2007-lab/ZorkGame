-- Migration: Create maps table
-- Description: Stores map definitions including the main world and instanced areas

CREATE TABLE IF NOT EXISTS maps (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    width INT UNSIGNED NOT NULL DEFAULT 100,
    height INT UNSIGNED NOT NULL DEFAULT 100,
    is_instance BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    INDEX idx_name (name),
    INDEX idx_is_instance (is_instance)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
