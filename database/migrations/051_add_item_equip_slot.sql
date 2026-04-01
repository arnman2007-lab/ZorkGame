-- Migration: 051_add_item_equip_slot.sql
-- Description: Add equip_slot to items so the system knows where an item goes when equipped.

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

CALL _add_col('items', 'equip_slot', "VARCHAR(20) DEFAULT NULL COMMENT 'Equipment slot name (weapon, off_hand, head, chest, hands, legs, feet, neck, ring). NULL = not equippable' AFTER type");

DROP PROCEDURE IF EXISTS _add_col;

-- Wire up the Wooden Training Dagger
UPDATE items SET equip_slot = 'weapon' WHERE name = 'Wooden Training Dagger';
