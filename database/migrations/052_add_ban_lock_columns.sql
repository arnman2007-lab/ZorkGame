-- Migration 052: Add persistent ban columns to users, lock columns to characters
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

CALL _add_col('users', 'is_banned',      'TINYINT(1) NOT NULL DEFAULT 0');
CALL _add_col('users', 'ban_reason',     'VARCHAR(500) DEFAULT NULL');
CALL _add_col('users', 'ban_expires_at', 'TIMESTAMP DEFAULT NULL');
CALL _add_col('users', 'banned_at',      'TIMESTAMP DEFAULT NULL');
CALL _add_col('users', 'banned_by',      'VARCHAR(50) DEFAULT NULL');

CALL _add_col('characters', 'is_locked',       'TINYINT(1) NOT NULL DEFAULT 0');
CALL _add_col('characters', 'lock_reason',     'VARCHAR(500) DEFAULT NULL');
CALL _add_col('characters', 'lock_expires_at', 'TIMESTAMP DEFAULT NULL');
CALL _add_col('characters', 'locked_at',       'TIMESTAMP DEFAULT NULL');
CALL _add_col('characters', 'locked_by',       'VARCHAR(50) DEFAULT NULL');

DROP PROCEDURE IF EXISTS _add_col;
