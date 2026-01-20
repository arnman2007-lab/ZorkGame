-- Migration: 012_create_quests_table
-- Description: Create quests table for storing quest definitions
-- Created: 2026-01-19

CREATE TABLE IF NOT EXISTS quests (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(200) NOT NULL UNIQUE,
    description TEXT NOT NULL,
    requirements_json JSON,
    rewards_json JSON,
    repeatable BOOLEAN NOT NULL DEFAULT FALSE,

    -- Indexes for common queries
    INDEX idx_name (name),
    INDEX idx_repeatable (repeatable)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
