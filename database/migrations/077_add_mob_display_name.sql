-- Migration 077: Add display_name to mobs
-- Spawner instances use `name` for DB uniqueness but show `display_name` to players.
-- Template mobs leave display_name NULL (falls back to name).
ALTER TABLE mobs ADD COLUMN display_name VARCHAR(100) DEFAULT NULL
  COMMENT 'Player-visible name. If NULL, falls back to name column.';

-- Populate display_name for existing spawner instances from their template mob
UPDATE mobs inst
  JOIN mob_spawners s ON s.instance_mob_id = inst.id
  JOIN mobs tmpl ON tmpl.id = s.mob_id
  SET inst.display_name = tmpl.name
  WHERE inst.spawner_id IS NOT NULL;
