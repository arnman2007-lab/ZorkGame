-- Migration: 025_add_equipment_slots.sql
-- Description: Add equipment_slot column to track which slot an equipped item occupies
-- Created: 2026-01-28

-- Add equipment_slot column to inventory table
-- This tracks which slot an item is equipped in (null if not equipped or in backpack)
ALTER TABLE inventory
ADD COLUMN equipment_slot VARCHAR(20) DEFAULT NULL
AFTER equipped;

-- Add index for quick lookups of equipped items by slot
CREATE INDEX idx_equipment_slot ON inventory(character_id, equipment_slot);

-- Note: Valid equipment slots are:
-- main_hand - Primary weapon slot
-- off_hand - Shield or secondary weapon
-- head - Helmet, crown, etc.
-- chest - Armor, robes, etc.
-- hands - Gloves, gauntlets
-- legs - Pants, greaves
-- feet - Boots, shoes
-- neck - Necklace, amulet
-- ring_1 - First ring slot
-- ring_2 - Second ring slot
-- back - Cloak, cape
-- waist - Belt
