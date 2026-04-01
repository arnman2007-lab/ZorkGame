-- Migration: 049_add_item_rarity_icon_unique.sql
-- Description: Add rarity, icon, and max_instances to items table
-- Uses stored procedure pattern for MySQL versions that don't support ADD COLUMN IF NOT EXISTS

DROP PROCEDURE IF EXISTS _add_col;

CREATE PROCEDURE _add_col(IN tbl VARCHAR(64), IN col VARCHAR(64), IN col_def TEXT)
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = tbl AND COLUMN_NAME = col
  ) THEN
    SET @_sql = CONCAT('ALTER TABLE `', tbl, '` ADD COLUMN `', col, '` ', col_def);
    PREPARE _stmt FROM @_sql;
    EXECUTE _stmt;
    DEALLOCATE PREPARE _stmt;
  END IF;
END;

CALL _add_col('items', 'rarity',       "ENUM('common','uncommon','rare','epic','legendary','artifact') NOT NULL DEFAULT 'common' AFTER name");
CALL _add_col('items', 'icon',         'VARCHAR(10) DEFAULT NULL AFTER rarity');
CALL _add_col('items', 'max_instances','INT UNSIGNED DEFAULT NULL AFTER requirements_json');

DROP PROCEDURE IF EXISTS _add_col;

-- Add index only if not already present
DROP PROCEDURE IF EXISTS _add_idx;

CREATE PROCEDURE _add_idx()
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'items' AND INDEX_NAME = 'idx_rarity'
  ) THEN
    ALTER TABLE items ADD INDEX idx_rarity (rarity);
  END IF;
END;

CALL _add_idx();
DROP PROCEDURE IF EXISTS _add_idx;
