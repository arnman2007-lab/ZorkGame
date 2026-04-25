-- Migration 079: Add movement/wander fields to NPCs
-- Allows NPCs to wander within a bounded area around their home location.
-- current_location_id tracks where they currently are (NULL = at home location_id).

ALTER TABLE npcs
  ADD COLUMN current_location_id INT UNSIGNED NULL DEFAULT NULL AFTER location_id,
  ADD COLUMN wander_w INT NOT NULL DEFAULT 0 AFTER current_location_id,
  ADD COLUMN wander_h INT NOT NULL DEFAULT 0 AFTER wander_w,
  ADD COLUMN move_delay_ms INT NOT NULL DEFAULT 5000 AFTER wander_h,
  ADD CONSTRAINT fk_npcs_current_location
    FOREIGN KEY (current_location_id) REFERENCES locations(id) ON DELETE SET NULL;
