-- Migration 072: Seed additional admin-configurable game settings
INSERT INTO server_settings (setting_key, setting_value) VALUES
  ('time_real_seconds_per_game_hour', '60'),
  ('time_start_hour', '8'),
  ('hp_regen_interval_seconds', '30'),
  ('hp_regen_base_amount', '1')
ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value);
