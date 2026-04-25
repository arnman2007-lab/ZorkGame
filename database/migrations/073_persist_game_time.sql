-- Migration 073: Persist game time across server restarts
INSERT INTO server_settings (setting_key, setting_value) VALUES
  ('time_current_day', '1'),
  ('time_current_hour', '8'),
  ('time_current_minute', '0')
ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value);
