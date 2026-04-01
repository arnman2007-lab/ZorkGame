-- Add door exit support to location_exits
-- is_door: marks this exit as a door (shows confirmation prompt, supports cross-map teleport)
-- door_name: the building/door name shown in the confirmation modal
ALTER TABLE location_exits
  ADD COLUMN is_door TINYINT(1) NOT NULL DEFAULT 0 AFTER target_location_id,
  ADD COLUMN door_name VARCHAR(100) DEFAULT NULL AFTER is_door;
