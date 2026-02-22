-- Migration: Create guild_invitations table
-- Description: Tracks pending, accepted, and declined guild invitations

CREATE TABLE IF NOT EXISTS guild_invitations (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    guild_id INT UNSIGNED NOT NULL,
    character_id INT UNSIGNED NOT NULL,
    invited_by_character_id INT UNSIGNED NOT NULL,
    invited_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP NOT NULL,
    status ENUM('pending', 'accepted', 'declined', 'expired', 'cancelled') NOT NULL DEFAULT 'pending',

    INDEX idx_guild_invitations_guild_id (guild_id),
    INDEX idx_guild_invitations_character_id (character_id),
    INDEX idx_guild_invitations_status (status),
    INDEX idx_guild_invitations_expires_at (expires_at),

    CONSTRAINT fk_guild_invitations_guild FOREIGN KEY (guild_id) REFERENCES guilds(id) ON DELETE CASCADE,
    CONSTRAINT fk_guild_invitations_character FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE CASCADE,
    CONSTRAINT fk_guild_invitations_invited_by FOREIGN KEY (invited_by_character_id) REFERENCES characters(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
