-- Migration: 045_create_leaderboards_table.sql
-- Description: Create leaderboards table schema for tracking top player rankings.
--              Supports multiple leaderboard categories: level, wealth, crafting, quests.
-- Created: 2026-03-09

-- Leaderboard entries table (cached rankings for performance)
CREATE TABLE IF NOT EXISTS leaderboards (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    leaderboard_type VARCHAR(50) NOT NULL COMMENT 'Type: level, wealth, crafting, quests, pvp',
    character_id INT UNSIGNED NOT NULL,
    character_name VARCHAR(100) NOT NULL COMMENT 'Denormalized for fast reads',
    score BIGINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'The ranking metric (level, copper, craft count, etc.)',
    `rank` INT UNSIGNED NULL COMMENT 'Cached rank position (1-100)',
    season VARCHAR(20) NOT NULL DEFAULT 'all-time' COMMENT 'Season identifier or all-time',
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    UNIQUE KEY uq_leaderboard_char_type_season (leaderboard_type, character_id, season),
    FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE CASCADE,
    INDEX idx_leaderboard_type_score (leaderboard_type, score DESC),
    INDEX idx_leaderboard_type_rank (leaderboard_type, `rank`),
    INDEX idx_leaderboard_season (season),
    INDEX idx_leaderboard_updated (updated_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
COMMENT='Cached leaderboard rankings by category and season';
