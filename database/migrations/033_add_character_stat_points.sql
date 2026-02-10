-- Migration: Add stat points to characters table
-- Description: Adds columns for tracking unallocated and allocated stat points for level-up system

-- Add unallocated stat points column (points available for distribution)
ALTER TABLE characters ADD COLUMN stat_points INT UNSIGNED NOT NULL DEFAULT 0 AFTER exp;

-- Add allocated stats columns (bonus stats from leveling up, stored as JSON)
-- These are on top of base class/race stats
ALTER TABLE characters ADD COLUMN allocated_stats_json JSON DEFAULT NULL AFTER stat_points;

-- Add max_health and max_mana columns to track the character's maximum values
-- (current health/mana already exist, these track the maximums)
ALTER TABLE characters ADD COLUMN max_health INT UNSIGNED NOT NULL DEFAULT 100 AFTER allocated_stats_json;
ALTER TABLE characters ADD COLUMN max_mana INT UNSIGNED NOT NULL DEFAULT 50 AFTER max_health;

-- Add index for stat_points to help find characters with unspent points
CREATE INDEX idx_stat_points ON characters(stat_points);
