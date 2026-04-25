-- Migration 080: Add columns that were in the in-memory quest service but missing from the DB
-- min_level, is_unique, completed_by_user_id, completed_by_username, completed_at

DROP PROCEDURE IF EXISTS _qcol;
CREATE PROCEDURE _qcol(IN col VARCHAR(64), IN col_def TEXT)
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'quests' AND COLUMN_NAME = col
  ) THEN
    SET @_sql = CONCAT('ALTER TABLE `quests` ADD COLUMN `', col, '` ', col_def);
    PREPARE _stmt FROM @_sql;
    EXECUTE _stmt;
    DEALLOCATE PREPARE _stmt;
  END IF;
END;

CALL _qcol('min_level',             'TINYINT UNSIGNED NOT NULL DEFAULT 1');
CALL _qcol('is_unique',             'TINYINT(1) NOT NULL DEFAULT 0');
CALL _qcol('completed_by_user_id',  'INT UNSIGNED DEFAULT NULL');
CALL _qcol('completed_by_username', 'VARCHAR(100) DEFAULT NULL');
CALL _qcol('completed_at',          'TIMESTAMP NULL DEFAULT NULL');

DROP PROCEDURE IF EXISTS _qcol;
