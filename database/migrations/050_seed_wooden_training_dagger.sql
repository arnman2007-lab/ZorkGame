-- Migration: 050_seed_wooden_training_dagger.sql
-- Description: Insert the first weapon item — Wooden Training Dagger
--   Beginner weapon, practically useless after level 3.
--   Low durability (wears out fast — it's wood), common rarity.

INSERT IGNORE INTO items
  (name, rarity, icon, description, type, weight, value_copper,
   stats_json, max_durability, durability_loss_rate,
   effects_json, requirements_json, max_instances)
VALUES
  (
    'Wooden Training Dagger',
    'common',
    '🗡️',
    'A crude dagger whittled from a dense branch. The edge is barely sharp enough to scratch bark. Beginners use these to practice their grip before earning a real blade.',
    'weapon',
    0.50,
    3,
    '{"damage_min": 1, "damage_max": 1, "attack_speed": 1.0, "crit_chance": 0.0}',
    20,
    1.00,
    '{"onEquip": [{"type": "stat", "stat": "attack", "value": 1}]}',
    '{"level": 1}',
    NULL
  );
