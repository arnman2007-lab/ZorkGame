-- Create recipes table for crafting system
-- Recipes define what can be crafted, required materials, and output items

CREATE TABLE IF NOT EXISTS recipes (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    skill_required VARCHAR(100) NOT NULL,
    materials_json JSON NOT NULL,
    output_item_id INT UNSIGNED NOT NULL,
    output_quantity INT UNSIGNED NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    -- Ensure unique recipe names
    UNIQUE KEY unique_recipe_name (name),

    -- Foreign key to items table for output
    CONSTRAINT fk_recipes_output_item FOREIGN KEY (output_item_id)
        REFERENCES items(id) ON DELETE CASCADE,

    -- Indexes for common queries
    INDEX idx_recipes_skill (skill_required),
    INDEX idx_recipes_output_item (output_item_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
