-- Migration 087: Admin alerts / support ticket system
CREATE TABLE IF NOT EXISTS admin_alerts (
  id            INT UNSIGNED    NOT NULL AUTO_INCREMENT PRIMARY KEY,
  type          VARCHAR(50)     NOT NULL DEFAULT 'general',
  character_id  INT UNSIGNED    NULL,
  character_name VARCHAR(100)   NULL,
  message       TEXT            NOT NULL,
  data_json     JSON            NULL,
  is_read       TINYINT(1)      NOT NULL DEFAULT 0,
  created_at    DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_is_read (is_read),
  INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
