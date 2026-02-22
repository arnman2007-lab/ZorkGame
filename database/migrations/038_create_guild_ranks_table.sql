-- Migration: Create guild_ranks table
-- Description: Defines custom rank/role names and their permissions within a guild

CREATE TABLE IF NOT EXISTS guild_ranks (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    guild_id INT UNSIGNED NOT NULL,
    rank_name VARCHAR(50) NOT NULL,
    rank_order INT UNSIGNED NOT NULL DEFAULT 0,
    permissions_json JSON DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_guild_ranks_name UNIQUE (guild_id, rank_name),
    CONSTRAINT uq_guild_ranks_order UNIQUE (guild_id, rank_order),
    INDEX idx_guild_ranks_guild_id (guild_id),

    CONSTRAINT fk_guild_ranks_guild FOREIGN KEY (guild_id) REFERENCES guilds(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
