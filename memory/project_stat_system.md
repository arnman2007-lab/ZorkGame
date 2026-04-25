---
name: Stat Point System
description: Stat allocation UI, combat wiring for all stats, charisma shop discount, base stats snapshot for respec
type: project
---

Completed 2026-04-05.

## Stat Allocation
- Players spend stat points in the character window (+ buttons per stat)
- `statPointAllocationService.allocateStat()` increments the actual stat column (strength, agility, etc.) AND tracks in `allocated_stats_json` for respec
- Base stats snapshot saved to `character_base_stats` table before first allocation (INSERT IGNORE — one-time snapshot for future respec feature)
- 3 stat points + 1 skill point awarded per level-up
- Admin can give stat/skill points via Players → character detail → Give Stat Points / Give Skill Points buttons

## Combat Stat Wiring (mobDamageService.js)
- STR: +1 attack per 2 STR above 10
- AGI: hit chance, mob's hit chance vs player
- INT: crit damage multiplier (1.5× base + 1% per INT above 10, cap +25%)
- WIS: flat damage reduction vs mob attacks (+0.5 DR per WIS above 10)
- VIT (constitution): armor reduction + 1 HP regen per round per 5 VIT above 10
- LCK (charisma column): +0.5% crit chance per LCK above 10; +0.5% bonus XP per LCK above 10

## Shop Discount (characterStatService.js)
- Charisma affects buy/sell prices from TWO sources, capped at 30% total:
  1. Skill-based charisma bonuses: 5% per point (earned through skill trees)
  2. Base charisma stat column: 1% per point above 10 (stat point investment)

## Key Bug Fixed
- Duplicate `stat_update` case in game.html switch — first one shadowed the second, so statPoints never updated in UI
- `allocateStat` was only writing to `allocated_stats_json`, never the actual stat columns — fixed to do both

## Migrations
- 078_create_character_base_stats.sql — character_base_stats table for respec support
