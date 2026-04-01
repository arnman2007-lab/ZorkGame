-- Migration: Add skill stat bonuses tracking to character_skill_points
-- Description: Stores cumulative stat bonuses applied from all learned skills
--              e.g. {"charisma": 3, "strength": 2}
--              Updated automatically when a character learns a skill that has stat_modifiers.

ALTER TABLE character_skill_points
  ADD COLUMN skill_stat_bonuses_json JSON DEFAULT NULL AFTER sp_spent;
