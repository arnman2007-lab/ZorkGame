-- Migration 084: Per-character admin changelog
-- Every admin action on a character is logged here with a reason.

CREATE TABLE IF NOT EXISTS character_changelog (
  id            INT UNSIGNED    NOT NULL AUTO_INCREMENT,
  character_id  INT UNSIGNED    NOT NULL,
  admin_id      INT UNSIGNED    NOT NULL,
  admin_username VARCHAR(100)   NOT NULL DEFAULT '',
  action        VARCHAR(100)    NOT NULL,
  details_json  JSON            NULL,
  reason        VARCHAR(1000)   NOT NULL DEFAULT '',
  created_at    TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (id),
  INDEX idx_changelog_character (character_id),
  INDEX idx_changelog_created   (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
COMMENT='Admin audit trail for per-character actions';
