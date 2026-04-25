-- Migration 076: Mark spawner-managed mob instances
-- Spawner instances are hidden from the admin mob list (they are not templates).
ALTER TABLE mobs ADD COLUMN spawner_id INT UNSIGNED DEFAULT NULL COMMENT 'Set when this row is a spawner-managed instance, not a template';
