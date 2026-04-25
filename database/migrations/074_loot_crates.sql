-- Migration 074: Loot Crates System
-- Creates the loot_crates table for mob drop containers that expire after a configurable time.

CREATE TABLE IF NOT EXISTS loot_crates (
  id INT AUTO_INCREMENT PRIMARY KEY,
  location_id INT NOT NULL,
  items_json JSON,
  currency_copper INT DEFAULT 0,
  mob_name VARCHAR(100),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMP NOT NULL,
  INDEX idx_location (location_id),
  INDEX idx_expires (expires_at)
);

-- Add default despawn setting so the server can read it without a hardcoded fallback.
INSERT INTO server_settings (setting_key, setting_value)
VALUES ('loot_crate_despawn_minutes', '5')
ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value);
