-- Migration 066: Create mobs table
-- Mobs are hostile creatures (animals, monsters, undead, etc.) that players can fight.
-- Distinct from NPCs which are interactive characters.

CREATE TABLE IF NOT EXISTS mobs (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name         VARCHAR(100) NOT NULL UNIQUE,
  description  TEXT,
  mob_type     VARCHAR(30)  NOT NULL DEFAULT 'monster'
                 COMMENT 'animal | monster | undead | elemental | humanoid | demon | construct | boss',
  level        INT UNSIGNED NOT NULL DEFAULT 1,
  max_health   INT UNSIGNED NOT NULL DEFAULT 100,
  behavior     VARCHAR(30)  NOT NULL DEFAULT 'aggressive'
                 COMMENT 'passive | aggressive | defensive',
  stats_json   JSON         DEFAULT NULL
                 COMMENT 'Damage resistances 0-100%: { blunt, slash, pierce, fire, cold, lightning, poison, magic, holy, shadow }',
  loot_json    JSON         DEFAULT NULL
                 COMMENT 'Loot table: { gold:{min,max}, xp:n, items:[{itemId,name,chance,quantityMin,quantityMax}] }',
  location_id  INT UNSIGNED DEFAULT NULL,
  created_at   TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (location_id) REFERENCES locations(id) ON DELETE SET NULL
);
