-- Item History
-- Audit log of item movements per character (loot, quest rewards, sales, admin actions).
-- Retention controlled by server setting 'item_history_retention_days' (default 30).

CREATE TABLE IF NOT EXISTS item_history (
  id            BIGINT UNSIGNED  NOT NULL AUTO_INCREMENT PRIMARY KEY,
  character_id  INT UNSIGNED     NOT NULL,
  item_id       INT UNSIGNED     NOT NULL,
  item_name     VARCHAR(200)     NOT NULL,
  action        ENUM(
                  'looted',          -- taken from mob loot crate
                  'quest_reward',    -- received as quest reward
                  'quest_start_item',-- given on quest accept
                  'sold',            -- sold to NPC shop
                  'purchased',       -- bought from NPC shop
                  'admin_given',     -- admin gave item
                  'admin_removed',   -- admin removed item
                  'consumed',        -- used/consumed
                  'dropped'          -- dropped on ground
                ) NOT NULL,
  quantity      INT              NOT NULL DEFAULT 1,
  source_type   ENUM('mob','quest','shop','admin','loot_crate') NULL,
  source_id     INT UNSIGNED     NULL,
  source_name   VARCHAR(200)     NULL,
  gold_value    INT              NULL COMMENT 'copper equivalent if monetary transaction',
  notes         VARCHAR(500)     NULL,
  created_at    DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_character_id   (character_id),
  INDEX idx_created_at     (created_at),
  INDEX idx_char_created   (character_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
