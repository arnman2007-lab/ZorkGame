-- Migration 055: Create skill_catalog table
-- Stores the template for every learnable skill in the skill tree system.

CREATE TABLE IF NOT EXISTS skill_catalog (
  id                    INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name                  VARCHAR(100) NOT NULL,
  description           TEXT NOT NULL,
  class_name            VARCHAR(50) NULL,
  branch                VARCHAR(50) NULL,
  tier                  TINYINT UNSIGNED NOT NULL DEFAULT 1,
  prerequisite_skill_id INT UNSIGNED NULL,
  max_rank              TINYINT UNSIGNED NOT NULL DEFAULT 1,
  sp_cost               TINYINT UNSIGNED NOT NULL DEFAULT 1,
  required_level        TINYINT UNSIGNED NOT NULL DEFAULT 10,
  mastery_sp_milestone  TINYINT UNSIGNED NULL,
  effects_json          JSON NULL,
  created_at            TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

  UNIQUE KEY uq_skill_catalog_name (name),
  INDEX idx_skill_catalog_class_name (class_name),
  INDEX idx_skill_catalog_branch (branch),
  INDEX idx_skill_catalog_tier (tier),
  INDEX idx_skill_catalog_prereq (prerequisite_skill_id),

  CONSTRAINT fk_skill_catalog_prereq
    FOREIGN KEY (prerequisite_skill_id) REFERENCES skill_catalog (id)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
