-- Migration: Add supplier relationship to NPCs
-- Description: Allows a merchant NPC to have a designated supplier NPC.
--              When stock runs low, a courier is dispatched to the supplier to restock.

ALTER TABLE npcs
  ADD COLUMN supplier_npc_id INT UNSIGNED DEFAULT NULL AFTER shop_inventory_json,
  ADD CONSTRAINT fk_npc_supplier FOREIGN KEY (supplier_npc_id) REFERENCES npcs(id) ON DELETE SET NULL;
