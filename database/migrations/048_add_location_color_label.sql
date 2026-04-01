ALTER TABLE locations
  ADD COLUMN color VARCHAR(7) DEFAULT NULL COMMENT 'Hex color for admin map display, e.g. #1e3a5f',
  ADD COLUMN label VARCHAR(50) DEFAULT NULL COMMENT 'Short display label shown on admin map grid cell';
