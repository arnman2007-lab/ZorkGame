-- Migration: 011_create_npcs_table
-- Description: Create npcs table for non-player characters in the game
-- Created: 2026-01-19

CREATE TABLE IF NOT EXISTS npcs (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    location_id BIGINT UNSIGNED NOT NULL,
    name VARCHAR(100) NOT NULL,
    description TEXT NOT NULL,
    dialogue_json JSON,
    shop_inventory_json JSON,
    is_hostile BOOLEAN NOT NULL DEFAULT FALSE,

    -- Foreign key constraint
    CONSTRAINT fk_npcs_location_id
        FOREIGN KEY (location_id)
        REFERENCES locations(id)
        ON DELETE CASCADE,

    -- Indexes for common queries
    INDEX idx_location_id (location_id),
    INDEX idx_name (name),
    INDEX idx_is_hostile (is_hostile)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
