-- Migration: 026_add_item_durability.sql
-- Description: Add durability support to items and inventory
-- Created: 2026-01-28

-- Add max_durability to items table (defines item template durability)
-- NULL means item is indestructible
ALTER TABLE items
    ADD COLUMN max_durability INT UNSIGNED DEFAULT NULL AFTER stats_json,
    ADD COLUMN durability_loss_rate DECIMAL(5, 2) UNSIGNED DEFAULT 1.00 AFTER max_durability;

-- Add current_durability to inventory table (tracks individual item durability)
-- NULL means item uses max_durability from items table (new item)
ALTER TABLE inventory
    ADD COLUMN current_durability INT UNSIGNED DEFAULT NULL AFTER equipment_slot,
    ADD COLUMN durability_initialized BOOLEAN NOT NULL DEFAULT FALSE AFTER current_durability;

-- Add index for finding items that need repair
ALTER TABLE inventory
    ADD INDEX idx_durability (current_durability);
