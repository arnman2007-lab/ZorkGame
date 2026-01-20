-- Migration: 010_create_skills_table
-- Description: Create skills table for tracking character skill progression
-- Created: 2026-01-19

CREATE TABLE IF NOT EXISTS skills (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    character_id BIGINT UNSIGNED NOT NULL,
    skill_name VARCHAR(100) NOT NULL,
    skill_level INT UNSIGNED NOT NULL DEFAULT 1,
    experience BIGINT UNSIGNED NOT NULL DEFAULT 0,

    -- Foreign key constraint
    CONSTRAINT fk_skills_character_id
        FOREIGN KEY (character_id)
        REFERENCES characters(id)
        ON DELETE CASCADE,

    -- Unique constraint: one skill per character
    CONSTRAINT uq_character_skill UNIQUE (character_id, skill_name),

    -- Indexes for common queries
    INDEX idx_character_id (character_id),
    INDEX idx_skill_name (skill_name),
    INDEX idx_skill_level (skill_level)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
