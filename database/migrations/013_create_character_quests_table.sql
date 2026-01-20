-- Migration: 013_create_character_quests_table.sql
-- Description: Create character_quests table for tracking quest progress per character
-- Created: 2026-01-19

CREATE TABLE IF NOT EXISTS character_quests (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    character_id INT UNSIGNED NOT NULL,
    quest_id INT UNSIGNED NOT NULL,
    status ENUM('not_started', 'in_progress', 'completed', 'failed', 'abandoned') NOT NULL DEFAULT 'not_started',
    progress_json JSON DEFAULT NULL,
    completed_at TIMESTAMP NULL DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    -- Foreign key constraints
    CONSTRAINT fk_character_quests_character_id
        FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE CASCADE,
    CONSTRAINT fk_character_quests_quest_id
        FOREIGN KEY (quest_id) REFERENCES quests(id) ON DELETE CASCADE,

    -- Unique constraint: one quest entry per character (unless repeatable - handled at app level)
    CONSTRAINT uq_character_quest UNIQUE (character_id, quest_id),

    -- Indexes for common queries
    INDEX idx_character_quests_character_id (character_id),
    INDEX idx_character_quests_quest_id (quest_id),
    INDEX idx_character_quests_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
