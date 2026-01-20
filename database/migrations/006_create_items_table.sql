-- Migration: Create items table
-- Description: Defines game items with properties for name, description, type, weight, value, and stats

CREATE TABLE IF NOT EXISTS items (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT NOT NULL,
    type VARCHAR(50) NOT NULL,
    weight DECIMAL(10, 2) UNSIGNED NOT NULL DEFAULT 0.00,
    value_copper INT UNSIGNED NOT NULL DEFAULT 0,
    stats_json JSON DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    INDEX idx_type (type),
    INDEX idx_value_copper (value_copper)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
