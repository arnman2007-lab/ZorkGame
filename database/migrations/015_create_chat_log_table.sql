-- Migration: 015_create_chat_log_table.sql
-- Description: Create chat_log table for storing chat messages
-- Created: 2026-01-20

CREATE TABLE IF NOT EXISTS chat_log (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    location_id INT UNSIGNED NULL,
    character_id INT UNSIGNED NOT NULL,
    message TEXT NOT NULL,
    message_type VARCHAR(20) NOT NULL DEFAULT 'say',
    timestamp TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    -- Foreign key constraints
    CONSTRAINT fk_chat_log_location
        FOREIGN KEY (location_id) REFERENCES locations(id)
        ON DELETE SET NULL,
    CONSTRAINT fk_chat_log_character
        FOREIGN KEY (character_id) REFERENCES characters(id)
        ON DELETE CASCADE,

    -- Indexes for common queries
    INDEX idx_chat_log_location (location_id),
    INDEX idx_chat_log_character (character_id),
    INDEX idx_chat_log_timestamp (timestamp),
    INDEX idx_chat_log_message_type (message_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
