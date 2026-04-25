-- Support Ticket System
-- Full ticket lifecycle: open → in_progress → resolved → closed
-- Characters can view their tickets and see admin responses in-game.

CREATE TABLE IF NOT EXISTS support_tickets (
  id              INT UNSIGNED    NOT NULL AUTO_INCREMENT PRIMARY KEY,
  character_id    INT UNSIGNED    NOT NULL,
  character_name  VARCHAR(100)    NOT NULL,
  category        VARCHAR(50)     NOT NULL DEFAULT 'other',
  category_name   VARCHAR(100)    NOT NULL DEFAULT 'Other',
  follow_up_type  VARCHAR(20)     NULL,
  quest_id        INT UNSIGNED    NULL,
  quest_name      VARCHAR(200)    NULL,
  player_name     VARCHAR(100)    NULL,
  message         TEXT            NOT NULL,
  status          ENUM('open','in_progress','resolved','closed') NOT NULL DEFAULT 'open',
  priority        ENUM('low','medium','high','urgent') NOT NULL DEFAULT 'medium',
  admin_id        INT UNSIGNED    NULL,
  admin_name      VARCHAR(100)    NULL,
  admin_comment   TEXT            NULL,
  char_notified   TINYINT(1)      NOT NULL DEFAULT 1  COMMENT '0 = admin updated, char has not seen it yet',
  created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_character_id  (character_id),
  INDEX idx_status        (status),
  INDEX idx_char_notified (char_notified),
  INDEX idx_created_at    (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
