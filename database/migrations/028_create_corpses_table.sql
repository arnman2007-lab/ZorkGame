-- Migration: 028_create_corpses_table
-- Description: Create corpses table for player looting system (future feature placeholder)
-- When a player dies, a corpse is created at the death location containing items
-- Other players can loot corpses in the future

CREATE TABLE IF NOT EXISTS corpses (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  character_id INT UNSIGNED NOT NULL,
  character_name VARCHAR(50) NOT NULL,
  location_id INT UNSIGNED NOT NULL,
  map_id INT UNSIGNED NOT NULL,
  x_coord INT NOT NULL,
  y_coord INT NOT NULL,
  death_cause VARCHAR(50) DEFAULT 'unknown',
  killer_name VARCHAR(100) NULL,
  killer_id INT UNSIGNED NULL,
  items_json JSON NULL,
  is_looted BOOLEAN DEFAULT FALSE,
  looted_by_character_id INT UNSIGNED NULL,
  looted_at TIMESTAMP NULL,
  expires_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE CASCADE,
  FOREIGN KEY (location_id) REFERENCES locations(id) ON DELETE CASCADE,
  INDEX idx_character_id (character_id),
  INDEX idx_location_id (location_id),
  INDEX idx_map_location (map_id, x_coord, y_coord),
  INDEX idx_is_looted (is_looted),
  INDEX idx_expires_at (expires_at),
  INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Note: items_json stores a snapshot of the items the corpse contains
-- is_looted tracks whether the corpse has been looted
-- expires_at determines when the corpse decays and is cleaned up
-- Future: looted_by_character_id tracks who looted the corpse
