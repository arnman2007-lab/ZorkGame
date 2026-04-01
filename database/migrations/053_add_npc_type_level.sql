-- Migration 053: Add npc_type and level to npcs; make location_id nullable for unplaced NPCs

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

CALL _add_col('npcs', 'npc_type', "VARCHAR(30) NOT NULL DEFAULT 'neutral' AFTER description");
CALL _add_col('npcs', 'level',    'INT UNSIGNED NOT NULL DEFAULT 1 AFTER npc_type');

DROP PROCEDURE IF EXISTS _add_col;

-- Make location_id nullable so NPCs can be created before being placed
ALTER TABLE npcs MODIFY COLUMN location_id INT UNSIGNED DEFAULT NULL;
