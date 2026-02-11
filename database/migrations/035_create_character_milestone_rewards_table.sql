-- Migration: Create character milestone rewards table
-- Description: Tracks which milestone rewards (abilities, bonuses) have been claimed by each character

CREATE TABLE IF NOT EXISTS character_milestone_rewards (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    character_id INT UNSIGNED NOT NULL,
    milestone_level INT UNSIGNED NOT NULL,
    reward_id VARCHAR(100) NOT NULL,
    reward_type ENUM('ability', 'passive_bonus', 'stat_boost', 'special_unlock') NOT NULL,
    claimed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    -- Ensure each character can only claim each reward once
    UNIQUE KEY uk_character_reward (character_id, reward_id),

    -- Index for quick lookups
    INDEX idx_character_id (character_id),
    INDEX idx_milestone_level (milestone_level),

    CONSTRAINT fk_milestone_rewards_character FOREIGN KEY (character_id)
        REFERENCES characters(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
