CREATE TABLE IF NOT EXISTS tile_sprites (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL COMMENT 'Display name shown in admin UI',
  filename VARCHAR(255) NOT NULL UNIQUE COMMENT 'Stored filename under public/img/tiles/',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
