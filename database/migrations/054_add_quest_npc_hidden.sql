-- Migration 054: Add npc_id and is_hidden to quests for NPC-linked and hidden quests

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

-- npc_id: which NPC gives/owns this quest (NULL = world drop / system quest)
CALL _add_col('quests', 'npc_id',    'INT UNSIGNED DEFAULT NULL AFTER id');
-- is_hidden: true = hidden quest, never shown in quest log until triggered
CALL _add_col('quests', 'is_hidden', 'TINYINT(1) NOT NULL DEFAULT 0 AFTER repeatable');
-- steps_json: ordered array of quest steps [{step, description, trigger_type, trigger_value}]
CALL _add_col('quests', 'steps_json', 'JSON DEFAULT NULL AFTER rewards_json');
-- quest_type: main | side | hidden | chain (chain = part of a series)
CALL _add_col('quests', 'quest_type', "VARCHAR(20) NOT NULL DEFAULT 'side' AFTER is_hidden");
-- series_id: links chain quests together (NULL = standalone)
CALL _add_col('quests', 'series_id', 'INT UNSIGNED DEFAULT NULL AFTER quest_type');
-- series_order: position within a chain (1, 2, 3...)
CALL _add_col('quests', 'series_order', 'INT UNSIGNED DEFAULT NULL AFTER series_id');

DROP PROCEDURE IF EXISTS _add_col;
