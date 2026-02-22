-- Migration: Create guild_bank table
-- Description: Shared item storage for guild members with slot-based inventory

CREATE TABLE IF NOT EXISTS guild_bank (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    guild_id INT UNSIGNED NOT NULL,
    item_id INT UNSIGNED NOT NULL,
    quantity INT UNSIGNED NOT NULL DEFAULT 1,
    slot_position INT UNSIGNED NOT NULL,
    deposited_by_character_id INT UNSIGNED DEFAULT NULL,
    deposited_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_guild_bank_slot UNIQUE (guild_id, slot_position),
    INDEX idx_guild_bank_guild_id (guild_id),
    INDEX idx_guild_bank_item_id (item_id),
    INDEX idx_guild_bank_deposited_by (deposited_by_character_id),

    CONSTRAINT fk_guild_bank_guild FOREIGN KEY (guild_id) REFERENCES guilds(id) ON DELETE CASCADE,
    CONSTRAINT fk_guild_bank_item FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE,
    CONSTRAINT fk_guild_bank_deposited_by FOREIGN KEY (deposited_by_character_id) REFERENCES characters(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
