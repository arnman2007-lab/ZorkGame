-- Migration 069: Add respawn_delay_ms to mobs; fix health > max_health on characters

ALTER TABLE mobs
  ADD COLUMN respawn_delay_ms INT UNSIGNED NOT NULL DEFAULT 0
    COMMENT '0 = no respawn; milliseconds until mob re-spawns at home_location after death'
  AFTER move_delay_ms;

-- Fix any characters whose current health somehow exceeds their max_health
UPDATE characters SET health = max_health WHERE health > max_health;
