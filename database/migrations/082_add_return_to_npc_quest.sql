-- Migration 082: Add return_to_npc flag to quests

DROP PROCEDURE IF EXISTS _qcol82;
CREATE PROCEDURE _qcol82(IN col VARCHAR(64), IN col_def TEXT)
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

CALL _qcol82('return_to_npc', 'TINYINT(1) NOT NULL DEFAULT 0');

DROP PROCEDURE IF EXISTS _qcol82;
