-- Migration 078: Character base stats snapshot
-- Stores a character's original stats at the time of their first stat point allocation.
-- Used to restore stats on respec so players can redistribute freely.
CREATE TABLE IF NOT EXISTS character_base_stats (
  character_id  INT UNSIGNED NOT NULL PRIMARY KEY,
  strength      INT UNSIGNED NOT NULL DEFAULT 10,
  agility       INT UNSIGNED NOT NULL DEFAULT 10,
  intelligence  INT UNSIGNED NOT NULL DEFAULT 10,
  wisdom        INT UNSIGNED NOT NULL DEFAULT 10,
  constitution  INT UNSIGNED NOT NULL DEFAULT 10,
  charisma      INT UNSIGNED NOT NULL DEFAULT 10,
  snapshot_at   DATETIME NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_cbs_character FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE CASCADE
);
