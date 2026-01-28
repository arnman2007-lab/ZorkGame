-- Migration: Add effects_json and requirements_json columns to items table
-- Description: Extends items with effects (buffs, on-use abilities) and requirements (level, class, race, skill)

ALTER TABLE items
ADD COLUMN effects_json JSON DEFAULT NULL AFTER stats_json,
ADD COLUMN requirements_json JSON DEFAULT NULL AFTER effects_json;

-- Effects JSON structure example:
-- {
--   "onEquip": [
--     { "type": "buff", "stat": "strength", "value": 5, "duration": null }
--   ],
--   "onUse": [
--     { "type": "heal", "value": 50, "cooldown": 300 },
--     { "type": "buff", "stat": "agility", "value": 10, "duration": 60 }
--   ],
--   "passive": [
--     { "type": "regen", "stat": "health", "value": 1, "interval": 5 }
--   ]
-- }

-- Requirements JSON structure example:
-- {
--   "level": 10,
--   "class": ["warrior", "paladin"],
--   "race": ["human", "dwarf"],
--   "skills": [
--     { "name": "swordsmanship", "level": 5 }
--   ],
--   "stats": {
--     "strength": 15
--   },
--   "quest": 42
-- }
