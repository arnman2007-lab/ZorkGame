-- Migration: Bank system
-- Creates bank_settings (global config), bank_items (per-character storage),
-- and adds bank columns to characters.

-- Global bank configuration (single row, id=1)
CREATE TABLE IF NOT EXISTS bank_settings (
  id INT NOT NULL DEFAULT 1,
  copper_per_silver INT UNSIGNED NOT NULL DEFAULT 100,
  silver_per_gold INT UNSIGNED NOT NULL DEFAULT 100,
  default_slots INT UNSIGNED NOT NULL DEFAULT 20,
  upgrade_tiers_json TEXT NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT chk_bank_settings_single_row CHECK (id = 1)
);

-- Seed default row if not already present
INSERT IGNORE INTO bank_settings (id, copper_per_silver, silver_per_gold, default_slots, upgrade_tiers_json)
VALUES (1, 100, 100, 20, '[{"label":"Small Expansion","cost_copper":500,"slots_added":5},{"label":"Medium Expansion","cost_copper":2000,"slots_added":15},{"label":"Large Expansion","cost_copper":10000,"slots_added":40}]');

-- Per-character bank item storage
CREATE TABLE IF NOT EXISTS bank_items (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  character_id INT UNSIGNED NOT NULL,
  item_id INT UNSIGNED NOT NULL,
  quantity INT UNSIGNED NOT NULL DEFAULT 1,
  slot_position INT UNSIGNED NOT NULL,
  deposited_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_bank_slot (character_id, slot_position),
  INDEX idx_bank_char (character_id),
  CONSTRAINT fk_bank_items_char FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE CASCADE,
  CONSTRAINT fk_bank_items_item FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE
);

-- Add bank_currency_copper to characters (skip if already exists)
SET @col1 = (SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'characters' AND COLUMN_NAME = 'bank_currency_copper');
SET @sql1 = IF(@col1 = 0,
  'ALTER TABLE characters ADD COLUMN bank_currency_copper BIGINT UNSIGNED NOT NULL DEFAULT 0',
  'SELECT 1');
PREPARE stmt1 FROM @sql1; EXECUTE stmt1; DEALLOCATE PREPARE stmt1;

-- Add bank_slots_bonus to characters (skip if already exists)
SET @col2 = (SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'characters' AND COLUMN_NAME = 'bank_slots_bonus');
SET @sql2 = IF(@col2 = 0,
  'ALTER TABLE characters ADD COLUMN bank_slots_bonus INT UNSIGNED NOT NULL DEFAULT 0',
  'SELECT 1');
PREPARE stmt2 FROM @sql2; EXECUTE stmt2; DEALLOCATE PREPARE stmt2;
