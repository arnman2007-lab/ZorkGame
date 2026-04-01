-- Migration: Create skill_categories table
-- Description: Stores skill category (tab) names for the skill tree editor.
--              is_system = 1 means it is a built-in category that cannot be deleted.
--              Custom categories created by admins have is_system = 0.

CREATE TABLE IF NOT EXISTS skill_categories (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(100) NOT NULL UNIQUE,
  is_system   TINYINT(1) NOT NULL DEFAULT 0,
  sort_order  INT UNSIGNED NOT NULL DEFAULT 100,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Seed built-in class categories
INSERT INTO skill_categories (name, is_system, sort_order) VALUES
  ('Warrior',   1, 1),
  ('Mage',      1, 2),
  ('Ranger',    1, 3),
  ('Rogue',     1, 4),
  ('Cleric',    1, 5),
  ('Paladin',   1, 6),
  ('Bard',      1, 7),
  ('Berserker', 1, 8),
  ('Shaman',    1, 9),
  ('Universal', 1, 10);
