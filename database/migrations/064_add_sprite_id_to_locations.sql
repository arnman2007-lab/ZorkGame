ALTER TABLE locations
  ADD COLUMN sprite_id INT DEFAULT NULL,
  ADD CONSTRAINT fk_location_sprite FOREIGN KEY (sprite_id) REFERENCES tile_sprites(id) ON DELETE SET NULL;
