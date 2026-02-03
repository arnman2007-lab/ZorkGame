-- Migration: 027_create_character_inns_table
-- Description: Create character_inns table for custom respawn point assignment
-- Characters can rent rooms at inns to set custom respawn locations

CREATE TABLE IF NOT EXISTS character_inns (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  character_id INT UNSIGNED NOT NULL,
  location_id INT UNSIGNED NOT NULL,
  is_active BOOLEAN DEFAULT TRUE,
  rent_expires_at TIMESTAMP NULL,
  assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE CASCADE,
  FOREIGN KEY (location_id) REFERENCES locations(id) ON DELETE CASCADE,
  INDEX idx_character_id (character_id),
  INDEX idx_location_id (location_id),
  INDEX idx_is_active (is_active),
  INDEX idx_character_active (character_id, is_active),
  UNIQUE KEY unique_character_active (character_id, is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Note: The UNIQUE KEY on (character_id, is_active) ensures only one active inn per character
-- When a character assigns a new inn, the old assignment should be deactivated first
