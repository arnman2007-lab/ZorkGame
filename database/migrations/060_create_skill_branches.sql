-- Migration: Create skill_branches table
-- Description: Stores sub-categories (branches) per skill category.
--              Custom branches can be added/deleted by admins.
--              Skills reference branches by name via skill_catalog.branch.

CREATE TABLE IF NOT EXISTS skill_branches (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  category_name VARCHAR(100) NOT NULL,
  name          VARCHAR(100) NOT NULL,
  sort_order    INT UNSIGNED NOT NULL DEFAULT 100,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_cat_branch (category_name, name),
  INDEX idx_category_name (category_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
