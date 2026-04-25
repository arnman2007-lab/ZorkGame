-- Contact Admin Categories
-- Configurable issue categories for the player "Contact Admin" modal.
-- follow_up_type determines what secondary input to show:
--   'quest'       → pick from character's active/completed quests
--   'player'      → enter another player's name
--   'description' → text description only
--   'none'        → no extra field

CREATE TABLE IF NOT EXISTS contact_admin_categories (
  id          INT UNSIGNED    NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(100)    NOT NULL,
  slug        VARCHAR(50)     NOT NULL,
  follow_up_type ENUM('quest','player','description','none') NOT NULL DEFAULT 'description',
  sort_order  INT             NOT NULL DEFAULT 0,
  is_active   TINYINT(1)      NOT NULL DEFAULT 1,
  created_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO contact_admin_categories (name, slug, follow_up_type, sort_order) VALUES
('Quest Issue',        'quest',       'quest',       1),
('Inventory / Items',  'inventory',   'description', 2),
('Report a Player',    'player',      'player',      3),
('Achievement Issue',  'achievement', 'description', 4),
('Bug / Glitch',       'bug',         'description', 5),
('Other',              'other',       'description', 6);
