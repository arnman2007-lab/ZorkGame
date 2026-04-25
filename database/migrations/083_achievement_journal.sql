-- Migration 083: Achievement journal support
-- Adds min_level gating to achievements and tracking to character_achievements

-- Add min_level if not already present
SET @col_exists = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'achievements' AND COLUMN_NAME = 'min_level'
);
SET @sql = IF(@col_exists = 0,
  'ALTER TABLE achievements ADD COLUMN min_level TINYINT UNSIGNED NOT NULL DEFAULT 1 COMMENT ''Minimum character level required for this achievement to appear''',
  'SELECT 1'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Add tracked if not already present
SET @col_exists2 = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'character_achievements' AND COLUMN_NAME = 'tracked'
);
SET @sql2 = IF(@col_exists2 = 0,
  'ALTER TABLE character_achievements ADD COLUMN tracked TINYINT(1) NOT NULL DEFAULT 0 COMMENT ''1 = player is tracking this achievement in the journal''',
  'SELECT 1'
);
PREPARE stmt2 FROM @sql2; EXECUTE stmt2; DEALLOCATE PREPARE stmt2;
