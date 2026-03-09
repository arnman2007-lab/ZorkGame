-- Migration: 044_create_achievements_table.sql
-- Description: Create achievements table for the achievement system.
--              Tracks all available achievements and their metadata,
--              plus character_achievements junction table to record unlocks.
-- Created: 2026-03-09

-- Achievements definition table
CREATE TABLE IF NOT EXISTS achievements (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    description TEXT NOT NULL,
    category VARCHAR(50) NOT NULL DEFAULT 'general',
    points INT UNSIGNED NOT NULL DEFAULT 10,
    icon VARCHAR(100) NULL,
    requirements_json JSON NULL COMMENT 'Conditions required to unlock (e.g. kill count, level reached)',
    rewards_json JSON NULL COMMENT 'Rewards granted on unlock (titles, items, currency)',
    is_hidden BOOLEAN NOT NULL DEFAULT FALSE COMMENT 'Hidden achievements not shown until unlocked',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    UNIQUE KEY uq_achievement_name (name),
    INDEX idx_achievement_category (category),
    INDEX idx_achievement_points (points),
    INDEX idx_achievement_hidden (is_hidden)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
COMMENT='All available achievements and their unlock requirements';

-- Character achievements junction table (records which characters have unlocked which achievements)
CREATE TABLE IF NOT EXISTS character_achievements (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    character_id INT UNSIGNED NOT NULL,
    achievement_id INT UNSIGNED NOT NULL,
    progress_json JSON NULL COMMENT 'Current progress toward achievement (e.g. kills so far)',
    unlocked_at TIMESTAMP NULL COMMENT 'NULL if not yet unlocked',

    PRIMARY KEY (id),
    UNIQUE KEY uq_character_achievement (character_id, achievement_id),
    FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE CASCADE,
    FOREIGN KEY (achievement_id) REFERENCES achievements(id) ON DELETE CASCADE,
    INDEX idx_char_achievement_character (character_id),
    INDEX idx_char_achievement_unlocked (unlocked_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
COMMENT='Tracks achievement unlock status and progress per character';
