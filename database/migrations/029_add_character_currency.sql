-- Migration: Add currency_copper column to characters table
-- Description: Stores player wealth as copper (base currency unit)
-- 1 gold = 100 silver = 10000 copper

ALTER TABLE characters
    ADD COLUMN currency_copper INT UNSIGNED NOT NULL DEFAULT 0 AFTER y_coord;
