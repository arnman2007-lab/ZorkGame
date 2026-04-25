-- Migration 081: Add tracked column to character_quests
-- Also fix any rows where 'active' was used (not a valid enum value; should be 'in_progress')

UPDATE character_quests SET status = 'in_progress' WHERE status NOT IN ('not_started','in_progress','completed','failed','abandoned');

DROP PROCEDURE IF EXISTS _cqcol;
CREATE PROCEDURE _cqcol(IN col VARCHAR(64), IN col_def TEXT)
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'character_quests' AND COLUMN_NAME = col
  ) THEN
    SET @_sql = CONCAT('ALTER TABLE `character_quests` ADD COLUMN `', col, '` ', col_def);
    PREPARE _stmt FROM @_sql;
    EXECUTE _stmt;
    DEALLOCATE PREPARE _stmt;
  END IF;
END;

CALL _cqcol('tracked', 'TINYINT(1) NOT NULL DEFAULT 0 AFTER status');

DROP PROCEDURE IF EXISTS _cqcol;
