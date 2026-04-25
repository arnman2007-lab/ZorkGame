-- Migration 070: Add image_filename to items table
-- Stores the uploaded portrait/art filename for item display in admin and in-game inventory.
-- Files are stored under public/img/items/.

ALTER TABLE items
  ADD COLUMN image_filename VARCHAR(255) DEFAULT NULL
    COMMENT 'Uploaded item image filename (stored in public/img/items/). NULL = use icon emoji.'
    AFTER icon;
