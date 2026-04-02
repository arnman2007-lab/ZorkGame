-- Migration 067: Add movement fields to mobs
-- home_location_id: spawn point (center of wander area)
-- current_location_id: where the mob actually is right now
-- wander_w / wander_h: width x height of movement area in tiles (0 = stationary)
-- move_delay_ms: milliseconds the mob stays on each tile before moving again

ALTER TABLE mobs
  ADD COLUMN home_location_id    INT UNSIGNED DEFAULT NULL AFTER location_id,
  ADD COLUMN current_location_id INT UNSIGNED DEFAULT NULL AFTER home_location_id,
  ADD COLUMN wander_w            TINYINT UNSIGNED NOT NULL DEFAULT 0
               COMMENT 'Wander area width in tiles (0=stationary). Mob stays within this many tiles east/west of home.',
  ADD COLUMN wander_h            TINYINT UNSIGNED NOT NULL DEFAULT 0
               COMMENT 'Wander area height in tiles (0=stationary). Mob stays within this many tiles north/south of home.',
  ADD COLUMN move_delay_ms       SMALLINT UNSIGNED NOT NULL DEFAULT 2500
               COMMENT 'Milliseconds between each move (2000–3000 typical).',
  ADD FOREIGN KEY fk_mob_home    (home_location_id)    REFERENCES locations(id) ON DELETE SET NULL,
  ADD FOREIGN KEY fk_mob_current (current_location_id) REFERENCES locations(id) ON DELETE SET NULL;

-- Backfill: mobs already placed get home + current set to their location
UPDATE mobs SET home_location_id = location_id, current_location_id = location_id
WHERE location_id IS NOT NULL;
