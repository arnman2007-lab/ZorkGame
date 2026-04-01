-- Migration 056: Create character_skill_points table
-- Tracks each character's Skill Point (SP) wallet.

CREATE TABLE IF NOT EXISTS character_skill_points (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  character_id    INT UNSIGNED NOT NULL,
  sp_total_earned INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Lifetime SP earned (quests, levels, milestones)',
  sp_spent        INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Total SP spent on skills',

  UNIQUE KEY uq_csp_character (character_id),
  INDEX idx_csp_character_id (character_id),

  CONSTRAINT fk_csp_character
    FOREIGN KEY (character_id) REFERENCES characters (id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
