-- Migration: Create guild_chat_log table
-- Description: Stores guild chat history and system event messages

CREATE TABLE IF NOT EXISTS guild_chat_log (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    guild_id INT UNSIGNED NOT NULL,
    character_id INT UNSIGNED DEFAULT NULL,
    message TEXT NOT NULL,
    message_type ENUM('chat', 'system', 'join', 'leave', 'kick', 'promote', 'demote') NOT NULL DEFAULT 'chat',
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    INDEX idx_guild_chat_log_guild_id (guild_id),
    INDEX idx_guild_chat_log_character_id (character_id),
    INDEX idx_guild_chat_log_timestamp (timestamp),
    INDEX idx_guild_chat_log_guild_timestamp (guild_id, timestamp),

    CONSTRAINT fk_guild_chat_log_guild FOREIGN KEY (guild_id) REFERENCES guilds(id) ON DELETE CASCADE,
    CONSTRAINT fk_guild_chat_log_character FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
