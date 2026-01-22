-- Migration: Add rerolls_used column to characters table
-- Description: Tracks how many stat rerolls a character has used (max 5)

ALTER TABLE characters
    ADD COLUMN rerolls_used TINYINT UNSIGNED NOT NULL DEFAULT 0 AFTER mana,
    ADD COLUMN strength INT UNSIGNED NOT NULL DEFAULT 10 AFTER rerolls_used,
    ADD COLUMN agility INT UNSIGNED NOT NULL DEFAULT 10 AFTER strength,
    ADD COLUMN intelligence INT UNSIGNED NOT NULL DEFAULT 10 AFTER agility,
    ADD COLUMN wisdom INT UNSIGNED NOT NULL DEFAULT 10 AFTER intelligence,
    ADD COLUMN constitution INT UNSIGNED NOT NULL DEFAULT 10 AFTER wisdom,
    ADD COLUMN charisma INT UNSIGNED NOT NULL DEFAULT 10 AFTER constitution;
