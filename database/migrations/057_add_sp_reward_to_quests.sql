-- Migration 057: Add sp_reward column to quests table
-- Allows quests to award Skill Points upon completion.

ALTER TABLE quests
  ADD COLUMN sp_reward TINYINT UNSIGNED NOT NULL DEFAULT 0;
