-- Migration 065: Add loot_json column to npcs
-- Stores loot table for when an NPC is defeated: gold range, xp, item drops with % chance

ALTER TABLE npcs
  ADD COLUMN loot_json JSON DEFAULT NULL COMMENT 'Loot table: { gold:{min,max}, xp:n, items:[{itemId,name,chance,quantityMin,quantityMax}] }';
