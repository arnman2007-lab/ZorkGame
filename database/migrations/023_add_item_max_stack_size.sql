-- Migration: Add max_stack_size column to items table
-- Description: Enables item stacking logic by defining how many of each item can stack in one inventory slot
-- Items with max_stack_size = 1 cannot stack (weapons, armor, unique items)
-- Items with max_stack_size > 1 can stack up to that limit (potions, materials, etc.)
-- Default of 1 means items are not stackable by default (must explicitly set stackable items)

ALTER TABLE items
ADD COLUMN max_stack_size INT UNSIGNED NOT NULL DEFAULT 1 AFTER stats_json;

-- Add an index for fast lookups of stackable items
CREATE INDEX idx_max_stack_size ON items (max_stack_size);
