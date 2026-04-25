-- Migration 085: Image Library + Asset Image Assignments

CREATE TABLE IF NOT EXISTS image_library (
  id               INT UNSIGNED   NOT NULL AUTO_INCREMENT,
  display_name     VARCHAR(200)   NOT NULL DEFAULT '',
  group_name       VARCHAR(100)   NOT NULL DEFAULT 'Uncategorized',
  original_filename VARCHAR(255)  NOT NULL DEFAULT '',
  filename_base    VARCHAR(200)   NOT NULL DEFAULT '',
  mime_type        VARCHAR(100)   NOT NULL DEFAULT 'image/png',
  orig_width       SMALLINT UNSIGNED NULL,
  orig_height      SMALLINT UNSIGNED NULL,
  file_size        INT UNSIGNED   NULL,
  uploaded_at      TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (id),
  INDEX idx_lib_group (group_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
COMMENT='Uploaded image assets available for assignment to game entities';

-- asset_type examples: loot_crate, item, mob, npc  (global types use asset_id = 0)
CREATE TABLE IF NOT EXISTS asset_images (
  id               INT UNSIGNED   NOT NULL AUTO_INCREMENT,
  asset_type       VARCHAR(50)    NOT NULL,
  asset_id         INT UNSIGNED   NOT NULL DEFAULT 0,
  image_library_id INT UNSIGNED   NOT NULL,
  created_at       TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (id),
  UNIQUE KEY uq_asset (asset_type, asset_id),
  INDEX idx_ai_lib (image_library_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
COMMENT='Maps game entity types/instances to a library image';
