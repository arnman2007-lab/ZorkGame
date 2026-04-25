-- Migration 071: Character death respawn system
-- Add bind_location_id to characters for inn bind points
ALTER TABLE characters
  ADD COLUMN bind_location_id INT NULL DEFAULT NULL
  AFTER y_coord;

-- Create server_settings table for admin-configurable game settings
CREATE TABLE IF NOT EXISTS server_settings (
  setting_key   VARCHAR(100) PRIMARY KEY,
  setting_value TEXT NOT NULL,
  updated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Seed defaults
INSERT INTO server_settings (setting_key, setting_value) VALUES
  ('death_mode', 'testing'),
  ('death_respawn_location_id', '1'),
  ('death_xp_penalty_percent', '5'),
  ('death_hp_restore_percent', '25')
ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value);
