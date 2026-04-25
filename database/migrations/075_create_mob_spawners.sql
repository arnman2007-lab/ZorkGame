-- Migration 075: Mob Spawner system
-- Each spawner row references a mob template and manages one mob instance in the mobs table.
-- Spawners decouple "what a mob is" from "where it spawns and how it moves".

CREATE TABLE IF NOT EXISTS mob_spawners (
  id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  label            VARCHAR(100) NOT NULL                    COMMENT 'Display name / instance mob name',
  mob_id           INT UNSIGNED NOT NULL                    COMMENT 'Template mob (stats, loot, appearance)',
  map_id           INT UNSIGNED NOT NULL,
  location_id      INT UNSIGNED NOT NULL                    COMMENT 'Spawn point (home location)',
  wander_w         TINYINT UNSIGNED NOT NULL DEFAULT 0      COMMENT '0 = stationary',
  wander_h         TINYINT UNSIGNED NOT NULL DEFAULT 0,
  move_delay_ms    SMALLINT UNSIGNED NOT NULL DEFAULT 2500,
  respawn_delay_ms INT UNSIGNED NOT NULL DEFAULT 60000,
  is_active        TINYINT(1) NOT NULL DEFAULT 1,
  instance_mob_id  INT UNSIGNED DEFAULT NULL                COMMENT 'mobs row managed by this spawner',
  created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  CONSTRAINT fk_spawner_mob      FOREIGN KEY (mob_id)      REFERENCES mobs(id)      ON DELETE CASCADE,
  CONSTRAINT fk_spawner_location FOREIGN KEY (location_id) REFERENCES locations(id) ON DELETE CASCADE,
  INDEX idx_spawner_mob_id (mob_id),
  INDEX idx_spawner_location (location_id),
  INDEX idx_spawner_instance (instance_mob_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
