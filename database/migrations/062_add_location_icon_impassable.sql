ALTER TABLE locations
  ADD COLUMN icon VARCHAR(10) DEFAULT NULL COMMENT 'Emoji icon displayed on minimap tile, e.g. 🌲',
  ADD COLUMN is_impassable TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'If 1, players cannot enter this tile';
