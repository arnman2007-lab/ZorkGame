-- Migration: 017_create_character_recipes_table
-- Description: Create character_recipes table for tracking recipes learned by characters
-- Created: 2026-01-20

CREATE TABLE IF NOT EXISTS character_recipes (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    character_id INT UNSIGNED NOT NULL,
    recipe_id INT UNSIGNED NOT NULL,
    learned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    -- Foreign key constraints
    CONSTRAINT fk_character_recipes_character
        FOREIGN KEY (character_id) REFERENCES characters(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_character_recipes_recipe
        FOREIGN KEY (recipe_id) REFERENCES recipes(id)
        ON DELETE CASCADE,

    -- Unique constraint to prevent duplicate recipe entries per character
    CONSTRAINT uq_character_recipe UNIQUE (character_id, recipe_id),

    -- Indexes for faster lookups
    INDEX idx_character_recipes_character_id (character_id),
    INDEX idx_character_recipes_recipe_id (recipe_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
