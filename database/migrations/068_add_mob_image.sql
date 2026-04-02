-- Migration 068: Add image_filename to mobs table
-- Stores the uploaded portrait/art filename for the mob inspect panel.
-- Files are stored under public/img/mobs/.

ALTER TABLE mobs
  ADD COLUMN image_filename VARCHAR(255) DEFAULT NULL
    COMMENT 'Uploaded mob portrait filename (stored in public/img/mobs/). NULL = use default type icon.'
    AFTER description;
