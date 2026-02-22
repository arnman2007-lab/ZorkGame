-- Migration: Create guild_members table
-- Description: Tracks guild membership, rank, and join date per character

CREATE TABLE IF NOT EXISTS guild_members (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    guild_id INT UNSIGNED NOT NULL,
    character_id INT UNSIGNED NOT NULL,
    rank_name VARCHAR(50) NOT NULL DEFAULT 'Member',
    joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    notes VARCHAR(255) DEFAULT NULL,

    CONSTRAINT uq_guild_members_character UNIQUE (character_id),
    INDEX idx_guild_members_guild_id (guild_id),
    INDEX idx_guild_members_character_id (character_id),
    INDEX idx_guild_members_rank (rank_name),

    CONSTRAINT fk_guild_members_guild FOREIGN KEY (guild_id) REFERENCES guilds(id) ON DELETE CASCADE,
    CONSTRAINT fk_guild_members_character FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
