-- Migration: Add last_used column to skills table
-- Description: Tracks when a skill was last used for decay system

ALTER TABLE skills
    ADD COLUMN last_used TIMESTAMP NULL DEFAULT NULL AFTER experience;

-- Add index for efficient queries on last used time
ALTER TABLE skills
    ADD INDEX idx_last_used (last_used);
