-- Migration: 021_create_location_items_table.sql
-- Description: Create location_items table for items on the ground at locations
-- Created: 2026-01-23

CREATE TABLE IF NOT EXISTS location_items (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    location_id BIGINT UNSIGNED NOT NULL,
    item_id BIGINT UNSIGNED NOT NULL,
    quantity INT UNSIGNED NOT NULL DEFAULT 1,
    dropped_by_character_id BIGINT UNSIGNED DEFAULT NULL,
    dropped_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP DEFAULT NULL,

    -- Foreign key constraints
    CONSTRAINT fk_location_items_location_id
        FOREIGN KEY (location_id)
        REFERENCES locations(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_location_items_item_id
        FOREIGN KEY (item_id)
        REFERENCES items(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_location_items_dropped_by
        FOREIGN KEY (dropped_by_character_id)
        REFERENCES characters(id)
        ON DELETE SET NULL,

    -- Indexes for common queries
    INDEX idx_location_id (location_id),
    INDEX idx_item_id (item_id),
    INDEX idx_dropped_by (dropped_by_character_id),
    INDEX idx_dropped_at (dropped_at),
    INDEX idx_expires_at (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
