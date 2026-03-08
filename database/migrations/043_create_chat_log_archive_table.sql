-- Migration: 043_create_chat_log_archive_table.sql
-- Description: Create chat_log_archive table for storing old/archived chat messages
--              and a stored event to automatically archive messages older than 30 days.
--              Archive table intentionally omits foreign keys so archived messages are
--              retained even if the referenced character or location is deleted.
-- Created: 2026-03-08

-- Archive table mirrors chat_log structure with an added archived_at column
CREATE TABLE IF NOT EXISTS chat_log_archive (
    id INT UNSIGNED NOT NULL,
    location_id INT UNSIGNED NULL,
    character_id INT UNSIGNED NOT NULL,
    message TEXT NOT NULL,
    message_type VARCHAR(20) NOT NULL DEFAULT 'say',
    timestamp TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    archived_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    -- No foreign keys: archived records must survive deletion of characters/locations
    PRIMARY KEY (id),

    -- Indexes for querying archived history
    INDEX idx_archive_location (location_id),
    INDEX idx_archive_character (character_id),
    INDEX idx_archive_timestamp (timestamp),
    INDEX idx_archive_archived_at (archived_at),
    INDEX idx_archive_message_type (message_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
COMMENT='Archive of old chat messages moved from chat_log for performance';

-- Stored procedure to archive chat messages older than a given number of days
-- Usage: CALL archive_old_chat_logs(30);
DROP PROCEDURE IF EXISTS archive_old_chat_logs;

DELIMITER //
CREATE PROCEDURE archive_old_chat_logs(IN days_to_keep INT)
BEGIN
    DECLARE cutoff_date TIMESTAMP;
    SET cutoff_date = DATE_SUB(NOW(), INTERVAL days_to_keep DAY);

    -- Insert old messages into archive (ignore duplicates if already archived)
    INSERT IGNORE INTO chat_log_archive
        (id, location_id, character_id, message, message_type, timestamp, archived_at)
    SELECT
        id, location_id, character_id, message, message_type, timestamp, NOW()
    FROM chat_log
    WHERE timestamp < cutoff_date;

    -- Remove archived messages from the active table
    DELETE FROM chat_log WHERE timestamp < cutoff_date;
END//
DELIMITER ;
