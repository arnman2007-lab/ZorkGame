-- Migration: Add last_saved_at column to characters table
-- Description: Tracks when the character was last auto-saved

ALTER TABLE characters
    ADD COLUMN last_saved_at TIMESTAMP NULL DEFAULT NULL AFTER charisma;

-- Add index for efficient queries on save time
ALTER TABLE characters
    ADD INDEX idx_last_saved_at (last_saved_at);
