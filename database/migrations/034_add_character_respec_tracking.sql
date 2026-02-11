-- Migration: Add respec tracking to characters table
-- Description: Adds columns for tracking stat point respec count and cooldown

-- Add respec count column (number of times character has reset stats)
ALTER TABLE characters ADD COLUMN respec_count INT UNSIGNED NOT NULL DEFAULT 0 AFTER allocated_stats_json;

-- Add last respec timestamp (for cooldown tracking)
ALTER TABLE characters ADD COLUMN last_respec_at TIMESTAMP NULL DEFAULT NULL AFTER respec_count;

-- Add index for finding characters on cooldown
CREATE INDEX idx_last_respec ON characters(last_respec_at);
